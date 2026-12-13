    const GRAPH_COLORS = {
      rose: '#f472b6',
      sky: '#38bdf8',
      emerald: '#34d399',
      amber: '#fbbf24',
    };

    const PRESET_THEME_IDS = new Set(['doubts', 'notes', 'quotes']);

    function drawRoundedRect(ctx, x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.arcTo(x + w, y, x + w, y + h, rr);
      ctx.arcTo(x + w, y + h, x, y + h, rr);
      ctx.arcTo(x, y + h, x, y, rr);
      ctx.arcTo(x, y, x + w, y, rr);
      ctx.closePath();
    }

    function dayKeyOf(ts) {
      const n = Number(ts);
      if (!Number.isFinite(n) || n <= 0) return '';
      const d = new Date(n);
      if (Number.isNaN(d.getTime())) return '';
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }

    function shortDateOf(ts) {
      const k = typeof ts === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ts) ? ts : dayKeyOf(ts);
      return k ? k.slice(5).replace('-', '/') : '';
    }

    function cleanBookShortTitle(raw) {
      const base = String(raw || '未命名').replace(/\.[^.]+$/, '').trim();
      return base.split(/[（(]/)[0].trim() || base;
    }

    function ThemeGraph(props) {
      const { themes = [], books = [], resolvedLinks = [], onOpenHighlight } = props;
      const hostRef = useRef(null);
      const fgRef = useRef(null);
      const stateRef = useRef({ hoverId: '', selectedId: '', neighborMap: new Map(), zoom: 1 });

      const [showPlain, setShowPlain] = useState(false); // hide plain un-noted quotes by default
      const [doubtsOnly, setDoubtsOnly] = useState(false);
      const [localOnly, setLocalOnly] = useState(false);
      const [fullscreen, setFullscreen] = useState(false);
      const [search, setSearch] = useState('');
      const [selectedNode, setSelectedNode] = useState(null);
      const [hoveredNode, setHoveredNode] = useState(null);
      const [loadErr, setLoadErr] = useState('');
      const [engineReady, setEngineReady] = useState(false);
      const [timeIdx, setTimeIdx] = useState(-1); // -1 = all dates (latest)
      const [playing, setPlaying] = useState(false);

      // Collect sorted unique dates across all highlights for time-scrubber playback
      const timeSteps = useMemo(() => {
        const set = new Set();
        (Array.isArray(books) ? books : []).forEach((b) => {
          (Array.isArray(b && b.highlights) ? b.highlights : []).forEach((h) => {
            const k = dayKeyOf(h && h.createdAt);
            if (k) set.add(k);
          });
        });
        return [...set].sort();
      }, [books]);

      const activeCutoff = (timeIdx >= 0 && timeIdx < timeSteps.length) ? timeSteps[timeIdx] : '';

      useEffect(() => {
        if (!playing || timeSteps.length <= 1) return undefined;
        const timer = setInterval(() => {
          setTimeIdx((prev) => {
            const next = prev < 0 ? 0 : prev + 1;
            if (next >= timeSteps.length - 1) {
              setPlaying(false);
              return timeSteps.length - 1;
            }
            return next;
          });
        }, 1500);
        return () => clearInterval(timer);
      }, [playing, timeSteps.length]);

      // Build clean, high-signal graph: Books + Meaningful Highlights (notes/doubts/links) + real AI Themes
      const fullTopology = useMemo(() => {
        const nodes = [];
        const links = [];
        const nodeMap = new Map();
        const neighborMap = new Map();

        const addNeighbor = (a, b) => {
          if (!neighborMap.has(a)) neighborMap.set(a, new Set());
          if (!neighborMap.has(b)) neighborMap.set(b, new Set());
          neighborMap.get(a).add(b);
          neighborMap.get(b).add(a);
        };
        const addNode = (node) => {
          if (nodeMap.has(node.id)) return nodeMap.get(node.id);
          nodeMap.set(node.id, node);
          nodes.push(node);
          return node;
        };

        // Collect linked highlight IDs so explicit cross-book links always appear
        const linkedHlIds = new Set();
        (Array.isArray(resolvedLinks) ? resolvedLinks : []).forEach((row) => {
          linkedHlIds.add(`${row.fromBook.id}::${row.fromHighlight.id}`);
          linkedHlIds.add(`${row.toBook.id}::${row.toHighlight.id}`);
        });

        // Index AI insights/answers from themes payload if present
        const answerMap = new Map();
        (Array.isArray(themes) ? themes : []).forEach((th) => {
          (th.items || []).forEach((it) => {
            if (it && it.bookId && it.highlightId && it.answer) {
              answerMap.set(`${it.bookId}::${it.highlightId}`, it.answer);
            }
          });
        });

        // 1. Add Books & Meaningful Highlights directly from library books
        (Array.isArray(books) ? books : []).forEach((b) => {
          if (!b || !b.id) return;
          const bookTitle = cleanBookShortTitle(b.title || b.name);
          const rawHighlights = Array.isArray(b.highlights) ? b.highlights : [];
          const bookHighlights = activeCutoff
            ? rawHighlights.filter((h) => {
              const dk = dayKeyOf(h && h.createdAt);
              return !dk || dk <= activeCutoff;
            })
            : rawHighlights;
          if (bookHighlights.length === 0) return;
          const kept = bookHighlights.filter((h) => {
            if (!h || !h.id) return false;
            const hasNote = Boolean(h.note && String(h.note).trim());
            const isDoubt = h.color === 'sky' || /[？?]/.test(h.note || '');
            const isLinked = linkedHlIds.has(`${b.id}::${h.id}`);
            if (doubtsOnly) return isDoubt;
            if (showPlain) return true;
            return hasNote || isDoubt || isLinked;
          });

          const bookNodeId = 'book:' + b.id;
          const shortTitle = bookTitle.length > 12 ? bookTitle.slice(0, 12) + '…' : bookTitle;
          const bookIsNew = Boolean(activeCutoff && bookHighlights.every((h) => dayKeyOf(h && h.createdAt) === activeCutoff));
          addNode({
            id: bookNodeId,
            kind: 'book',
            label: shortTitle,
            fullTitle: bookTitle,
            r: Math.min(13, 8 + Math.sqrt(Math.max(1, kept.length || bookHighlights.length)) * 0.8),
            bookId: b.id,
            isNewOnDay: bookIsNew,
            items: [],
          });
          const bookNode = nodeMap.get(bookNodeId);

          kept.forEach((h) => {
            const hlKey = `${b.id}::${h.id}`;
            const hlNodeId = 'hl:' + hlKey;
            const hasNote = Boolean(h.note && String(h.note).trim());
            const answer = answerMap.get(hlKey) || '';
            const dayKey = dayKeyOf(h.createdAt);
            const itemData = {
              bookId: b.id,
              bookTitle,
              highlightId: h.id,
              color: h.color || 'amber',
              text: h.text || '',
              note: h.note || '',
              answer,
              chapterTitle: h.chapterTitle || '',
              createdAt: h.createdAt || 0,
              dayKey,
            };
            bookNode.items.push(itemData);

            addNode({
              id: hlNodeId,
              kind: 'highlight',
              label: String(h.note || h.text || '').replace(/\s+/g, ' ').slice(0, 20),
              r: hasNote ? 5.5 : 4.2,
              color: GRAPH_COLORS[h.color] || GRAPH_COLORS.amber,
              hasNote,
              hasAi: Boolean(answer),
              isNewOnDay: Boolean(activeCutoff && dayKey === activeCutoff),
              data: itemData,
            });

            links.push({
              source: bookNodeId,
              target: hlNodeId,
              kind: 'book',
              curvature: 0.08,
            });
            addNeighbor(bookNodeId, hlNodeId);
          });
        });

        // 2. Attach viewpoint clusters (connect to kept highlights, and directly to books whose highlights participate)
        const realThemes = (Array.isArray(themes) ? themes : []).filter((th) => th && !PRESET_THEME_IDS.has(th.id));
        realThemes.forEach((th) => {
          const matchedNodes = [];
          const matchedBookIds = new Set();
          (th.items || []).forEach((it) => {
            if (!it || !it.bookId || !it.highlightId) return;
            const hlId = `hl:${it.bookId}::${it.highlightId}`;
            const existing = nodeMap.get(hlId);
            if (existing) matchedNodes.push(existing);
            else if (nodeMap.has('book:' + it.bookId)) matchedBookIds.add('book:' + it.bookId);
          });
          if (matchedNodes.length === 0 && matchedBookIds.size === 0) return;
          const themeNodeId = 'theme:' + (th.id || th.title);
          const rawTitle = th.title || '观点';
          const visibleThemeItems = activeCutoff
            ? (th.items || []).filter((it) => { const dk = dayKeyOf(it && it.createdAt); return !dk || dk <= activeCutoff; })
            : (th.items || []);
          const themeIsNew = Boolean(activeCutoff && visibleThemeItems.length > 0 && visibleThemeItems.every((it) => dayKeyOf(it && it.createdAt) === activeCutoff));
          addNode({
            id: themeNodeId,
            kind: 'theme',
            label: rawTitle.length > 11 ? rawTitle.slice(0, 11) + '…' : rawTitle,
            fullTitle: rawTitle,
            r: Math.min(14, 9 + Math.sqrt(Math.max(1, matchedNodes.length)) * 0.9),
            data: th,
            isNewOnDay: themeIsNew,
            count: visibleThemeItems.length || (th.items || []).length,
          });
          matchedNodes.forEach((hn) => {
            links.push({
              source: themeNodeId,
              target: hn.id,
              kind: 'theme',
              curvature: 0.14,
            });
            addNeighbor(themeNodeId, hn.id);
          });
          matchedBookIds.forEach((bNodeId) => {
            links.push({
              source: themeNodeId,
              target: bNodeId,
              kind: 'theme',
              curvature: 0.12,
            });
            addNeighbor(themeNodeId, bNodeId);
          });
        });

        // 3. Explicit cross-book / thought links
        (Array.isArray(resolvedLinks) ? resolvedLinks : []).forEach((row) => {
          const aId = 'hl:' + row.fromBook.id + '::' + row.fromHighlight.id;
          const bId = 'hl:' + row.toBook.id + '::' + row.toHighlight.id;
          if (nodeMap.has(aId) && nodeMap.has(bId)) {
            links.push({
              source: aId,
              target: bId,
              kind: 'link',
              relation: (row.link && row.link.relation) || '思想关联',
              curvature: 0.22,
            });
            addNeighbor(aId, bId);
          }
        });

        return { nodes, links, nodeMap, neighborMap };
      }, [themes, books, resolvedLinks, showPlain, doubtsOnly, activeCutoff]);

      // Apply local 1-hop subgraph filter when enabled
      const graphData = useMemo(() => {
        if (!localOnly || !selectedNode) {
          return { nodes: fullTopology.nodes, links: fullTopology.links };
        }
        const centerId = selectedNode.id;
        const keep = new Set([centerId]);
        const neigh = fullTopology.neighborMap.get(centerId);
        if (neigh) neigh.forEach((id) => keep.add(id));
        const nodes = fullTopology.nodes.filter((n) => keep.has(n.id));
        const links = fullTopology.links.filter((l) => {
          const s = typeof l.source === 'object' ? l.source.id : l.source;
          const t = typeof l.target === 'object' ? l.target.id : l.target;
          return keep.has(s) && keep.has(t);
        });
        return { nodes, links };
      }, [fullTopology, localOnly, selectedNode]);

      stateRef.current.neighborMap = fullTopology.neighborMap;
      stateRef.current.selectedId = selectedNode ? selectedNode.id : '';

      const searchMatches = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return [];
        return fullTopology.nodes.filter((n) => {
          if (n.kind === 'theme') return (n.label || '').toLowerCase().includes(q);
          if (n.kind === 'book') return (n.fullTitle || n.label || '').toLowerCase().includes(q);
          const d = n.data || {};
          return `${d.text || ''} ${d.note || ''} ${d.bookTitle || ''} ${d.chapterTitle || ''}`.toLowerCase().includes(q);
        }).slice(0, 7);
      }, [search, fullTopology]);

      const flyToNode = (node) => {
        if (!node || !fgRef.current) return;
        setSelectedNode(node);
        stateRef.current.selectedId = node.id;
        setSearch('');
        if (typeof node.x === 'number' && typeof node.y === 'number') {
          fgRef.current.centerAt(node.x, node.y, 550);
          fgRef.current.zoom(node.kind === 'highlight' ? 2.1 : 1.5, 550);
        }
      };

      // Initialize ForceGraph engine once from chunk
      useEffect(() => {
        let dead = false;
        let ro = null;
        (async () => {
          try {
            const ForceGraph = await loadChunk('./client.forcegraph.js');
            if (dead || !hostRef.current) return;
            let fg;
            try { fg = new ForceGraph(hostRef.current); } catch { fg = ForceGraph()(hostRef.current); }
            fgRef.current = fg;

            fg
              .backgroundColor('rgba(0,0,0,0)')
              .nodeId('id')
              .nodeRelSize(4)
              .linkCurvature('curvature')
              .d3AlphaDecay(0.028)
              .d3VelocityDecay(0.34)
              .cooldownTicks(120)
              .onEngineStop(() => {
                if (!stateRef.current.didInitialFit && fgRef.current) {
                  stateRef.current.didInitialFit = true;
                  try { fgRef.current.zoomToFit(380, 96); } catch {}
                }
              })
              .onZoom((tr) => { stateRef.current.zoom = tr.k || 1; })
              .onNodeHover((node) => {
                stateRef.current.hoverId = node ? node.id : '';
                setHoveredNode(node || null);
                if (hostRef.current) hostRef.current.style.cursor = node ? 'pointer' : 'grab';
              })
              .onNodeClick((node) => {
                if (!node) return;
                setSelectedNode((prev) => (prev && prev.id === node.id ? null : node));
                if (typeof node.x === 'number' && typeof node.y === 'number') {
                  fg.centerAt(node.x, node.y, 420);
                }
              })
              .onBackgroundClick(() => {
                setSelectedNode(null);
              })
              .linkColor((link) => {
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const s = typeof link.source === 'object' ? link.source.id : link.source;
                const t = typeof link.target === 'object' ? link.target.id : link.target;
                const lit = focusId && (s === focusId || t === focusId);
                if (focusId && !lit) return 'rgba(148, 163, 184, 0.08)';
                if (link.kind === 'link') return 'rgba(244, 114, 182, 0.85)';
                if (link.kind === 'theme') return lit ? 'rgba(167, 139, 250, 0.78)' : 'rgba(167, 139, 250, 0.30)';
                return lit ? 'rgba(125, 211, 252, 0.72)' : 'rgba(148, 163, 184, 0.24)';
              })
              .linkWidth((link) => {
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const s = typeof link.source === 'object' ? link.source.id : link.source;
                const t = typeof link.target === 'object' ? link.target.id : link.target;
                if (focusId && (s === focusId || t === focusId)) return 1.8;
                return link.kind === 'link' ? 1.6 : 0.9;
              })
              .linkDirectionalParticles((link) => (link.kind === 'link' ? 2 : 0))
              .linkDirectionalParticleWidth(2.2)
              .linkDirectionalParticleSpeed(0.005)
              .linkCanvasObjectMode(() => 'after')
              .linkCanvasObject((link, ctx, globalScale) => {
                // Only draw edge labels on explicit semantic thought links (not book/theme edges)
                if (link.kind !== 'link' || !link.relation) return;
                const sObj = typeof link.source === 'object' ? link.source : null;
                const tObj = typeof link.target === 'object' ? link.target : null;
                if (!sObj || !tObj || !Number.isFinite(sObj.x) || !Number.isFinite(sObj.y) || !Number.isFinite(tObj.x) || !Number.isFinite(tObj.y)) return;
                const mx = (sObj.x + tObj.x) / 2;
                const my = (sObj.y + tObj.y) / 2;
                const fontSize = Math.max(8, 10 / Math.sqrt(globalScale));
                ctx.save();
                ctx.font = `500 ${fontSize}px system-ui, sans-serif`;
                const tw = ctx.measureText(link.relation).width;
                const pw = tw + 8 / globalScale;
                const ph = fontSize + 4 / globalScale;
                drawRoundedRect(ctx, mx - pw / 2, my - ph / 2, pw, ph, 4 / globalScale);
                ctx.fillStyle = 'rgba(13, 17, 23, 0.88)';
                ctx.fill();
                ctx.fillStyle = '#f9a8d4';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(link.relation, mx, my);
                ctx.restore();
              })
              .nodeCanvasObject((node, ctx, globalScale) => {
                if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const neigh = focusId ? stateRef.current.neighborMap.get(focusId) : null;
                const isFocus = focusId === node.id;
                const isNeighbor = neigh && neigh.has(node.id);
                const dimmed = focusId && !isFocus && !isNeighbor;
                ctx.save();
                if (dimmed) ctx.globalAlpha = 0.16;

                // Zoom-in micro-card ONLY for the focused/selected highlight node when zoomed in
                if (node.kind === 'highlight' && isFocus && globalScale >= 1.75) {
                  const w = 78;
                  const h = node.hasNote ? 36 : 28;
                  const x = node.x - w / 2;
                  const y = node.y - h / 2;
                  drawRoundedRect(ctx, x, y, w, h, 5);
                  ctx.fillStyle = 'rgba(17, 24, 39, 0.94)';
                  ctx.fill();
                  ctx.lineWidth = 1.1;
                  ctx.strokeStyle = node.color || '#38bdf8';
                  ctx.stroke();
                  ctx.fillStyle = node.color || '#38bdf8';
                  ctx.fillRect(x + 2.5, y + 4, 2, h - 8);

                  ctx.fillStyle = '#94a3b8';
                  ctx.font = '600 4.4px system-ui, sans-serif';
                  ctx.textAlign = 'left';
                  ctx.textBaseline = 'top';
                  ctx.fillText(String((node.data && node.data.bookTitle) || '').slice(0, 12), x + 7.5, y + 4);

                  ctx.fillStyle = '#f1f5f9';
                  ctx.font = '500 5px system-ui, sans-serif';
                  const txt = String((node.data && (node.data.note || node.data.text)) || '').replace(/\s+/g, ' ').slice(0, 15);
                  ctx.fillText(txt, x + 7.5, y + 12.5);
                  if (node.hasNote) {
                    ctx.fillStyle = '#fde68a';
                    ctx.font = '500 4px system-ui, sans-serif';
                    ctx.fillText('📝 笔记' + (node.hasAi ? ' · ✨AI' : ''), x + 7.5, y + 23.5);
                  }
                  ctx.restore();
                  return;
                }

                // Clean Obsidian-style circle nodes
                const r = node.r || 5;
                if (node.isNewOnDay) {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r + 5.5, 0, Math.PI * 2);
                  ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
                  ctx.fill();
                  ctx.lineWidth = 1.4 / Math.sqrt(globalScale);
                  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
                  ctx.stroke();
                }
                if (node.kind === 'book' || node.kind === 'theme') {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r + 3, 0, Math.PI * 2);
                  ctx.fillStyle = node.kind === 'book' ? 'rgba(20, 184, 166, 0.16)' : 'rgba(167, 139, 250, 0.18)';
                  ctx.fill();
                }

                if (node.kind === 'highlight' && node.hasNote) {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r + 2.2, 0, Math.PI * 2);
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
                  ctx.lineWidth = 1 / Math.sqrt(globalScale);
                  ctx.stroke();
                }

                ctx.beginPath();
                ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
                ctx.fillStyle = node.kind === 'book'
                  ? '#2dd4bf'
                  : node.kind === 'theme'
                    ? '#a78bfa'
                    : (node.color || '#38bdf8');
                ctx.fill();
                if (isFocus) {
                  ctx.lineWidth = 2 / Math.sqrt(globalScale);
                  ctx.strokeStyle = '#ffffff';
                  ctx.stroke();
                }

                // Clean label policy: Books & Themes always, Highlights ONLY when hovered/selected/neighbor
                const showLabel = node.kind === 'book' || node.kind === 'theme' || isFocus || isNeighbor;
                if (showLabel && node.label) {
                  const text = node.kind === 'theme' ? `${node.label} (${node.count})` : node.label;
                  const fontSize = (node.kind === 'book' ? 11.5 : node.kind === 'theme' ? 12 : 9.5) / Math.pow(globalScale, 0.72);
                  ctx.font = `${node.kind === 'highlight' ? '400' : '600'} ${fontSize}px system-ui, sans-serif`;
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'top';
                  const ly = node.y + r + 4 / Math.sqrt(globalScale);
                  ctx.lineWidth = 3 / Math.sqrt(globalScale);
                  ctx.strokeStyle = 'rgba(13, 17, 23, 0.9)';
                  ctx.strokeText(text, node.x, ly);
                  ctx.fillStyle = isFocus ? '#ffffff' : (node.kind === 'highlight' ? '#cbd5e1' : '#f1f5f9');
                  ctx.fillText(text, node.x, ly);
                }
                ctx.restore();
              })
              .nodePointerAreaPaint((node, color, ctx, globalScale) => {
                if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
                ctx.fillStyle = color;
                const isFocus = (stateRef.current.hoverId || stateRef.current.selectedId) === node.id;
                if (node.kind === 'highlight' && isFocus && globalScale >= 1.75) {
                  ctx.fillRect(node.x - 39, node.y - 18, 78, 36);
                } else {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, (node.r || 5) + 5, 0, Math.PI * 2);
                  ctx.fill();
                }
              });

            const resize = () => {
              if (!hostRef.current || !fgRef.current) return;
              const rect = hostRef.current.getBoundingClientRect();
              if (rect.width > 40 && rect.height > 40) {
                fgRef.current.width(rect.width).height(rect.height);
              }
            };
            resize();
            if (typeof ResizeObserver !== 'undefined') {
              ro = new ResizeObserver(resize);
              ro.observe(hostRef.current);
            }
            setEngineReady(true);
          } catch (err) {
            if (!dead) setLoadErr(String((err && err.message) || err));
          }
        })();
        return () => {
          dead = true;
          if (ro) ro.disconnect();
          if (fgRef.current && typeof fgRef.current._destructor === 'function') {
            try { fgRef.current._destructor(); } catch {}
          }
          fgRef.current = null;
        };
      }, []);

      // Push topology updates into ForceGraph
      useEffect(() => {
        const fg = fgRef.current;
        if (!fg || !engineReady) return;
        stateRef.current.didInitialFit = false;
        fg.graphData(graphData);
        try {
          const charge = fg.d3Force('charge');
          if (charge && typeof charge.strength === 'function') charge.strength(-300);
          const linkForce = fg.d3Force('link');
          if (linkForce && typeof linkForce.distance === 'function') {
            linkForce.distance((l) => (l.kind === 'book' ? 88 : l.kind === 'link' ? 105 : 130));
          }
          fg.d3ReheatSimulation();
        } catch {}
        const fitTimer = setTimeout(() => {
          if (fgRef.current && !selectedNode) {
            try { fgRef.current.zoomToFit(360, 96); } catch {}
          }
        }, 480);
        return () => clearTimeout(fitTimer);
      }, [graphData, engineReady]);

      // Resize canvas cleanly whenever fullscreen or inspector pane opens/closes
      useEffect(() => {
        const timer = setTimeout(() => {
          if (!hostRef.current || !fgRef.current) return;
          const rect = hostRef.current.getBoundingClientRect();
          if (rect.width > 40 && rect.height > 40) {
            fgRef.current.width(rect.width).height(rect.height);
            if (!selectedNode) {
              try { fgRef.current.zoomToFit(320, 96); } catch {}
            }
          }
        }, 50);
        return () => clearTimeout(timer);
      }, [fullscreen, Boolean(selectedNode)]);

      return h('div', { className: 'drw-graph-shell' + (fullscreen ? ' is-fullscreen' : '') }, [
        h('div', { key: 'bar', className: 'drw-graph-bar' }, [
          h('div', { key: 'search', className: 'drw-graph-search' }, [
            h('input', {
              key: 'in',
              type: 'search',
              value: search,
              placeholder: '🔍 搜索书名、疑惑或笔记定位…',
              onChange: (e) => setSearch(e.target.value),
              onKeyDown: (e) => { if (e.key === 'Enter' && searchMatches[0]) flyToNode(searchMatches[0]); },
            }),
            searchMatches.length > 0 && h('div', { key: 'drop', className: 'drw-graph-drop' }, searchMatches.map((m) => h('button', {
              key: m.id, type: 'button', onClick: () => flyToNode(m),
            }, [
              h('span', { key: 'k', className: 'drw-graph-drop-kind' }, m.kind === 'theme' ? '主题' : m.kind === 'book' ? '书籍' : '笔记'),
              h('span', { key: 'l' }, m.label || (m.data && m.data.text) || ''),
            ]))),
          ]),
          h('div', { key: 'zoom', className: 'drw-graph-zoom' }, [
            h('button', {
              key: 'db', type: 'button',
              className: doubtsOnly ? 'is-active' : '',
              onClick: () => { setDoubtsOnly((v) => !v); setSelectedNode(null); },
            }, '仅看疑惑'),
            h('button', {
              key: 'pl', type: 'button',
              className: showPlain ? 'is-active' : '',
              onClick: () => { setShowPlain((v) => !v); setSelectedNode(null); },
            }, '含纯划线'),
            selectedNode && h('button', {
              key: 'loc', type: 'button',
              className: localOnly ? 'is-active' : '',
              onClick: () => setLocalOnly((v) => !v),
            }, localOnly ? '全局' : '局部 1-hop'),
            h('button', {
              key: 'fit', type: 'button',
              onClick: () => fgRef.current && fgRef.current.zoomToFit(380, 96),
            }, '适应'),
            h('button', {
              key: 'fs', type: 'button',
              className: fullscreen ? 'is-active' : '',
              onClick: () => setFullscreen((v) => !v),
            }, fullscreen ? '退出全屏' : '全屏'),
          ]),
        ]),
        h('div', { key: 'body', className: 'drw-graph-body' }, [
          h('div', { key: 'stage', className: 'drw-graph-stage' }, [
            h('div', { key: 'canvas', ref: hostRef, className: 'drw-graph-canvas' }),
            loadErr && h('div', { key: 'err', className: 'drw-error' }, `图谱引擎加载失败: ${loadErr}`),
            !engineReady && !loadErr && h('div', { key: 'ld', className: 'drw-graph-loading' }, '正在初始化星图…'),
            fullTopology.nodes.length === 0 && engineReady && h('div', { key: 'empty', className: 'drw-graph-loading' }, '暂无带笔记或疑惑的标注，可点右上角「含纯划线」或去书中写下想法。'),
            h('div', { key: 'legend', className: 'drw-graph-legend-min' }, [
              h('span', { key: 'b' }, [h('i', { className: 'drw-gdot is-book' }), '书籍']),
              h('span', { key: 't' }, [h('i', { className: 'drw-gdot is-theme' }), '观点主题']),
              h('span', { key: 's' }, [h('i', { style: { background: GRAPH_COLORS.sky } }), '疑惑']),
              h('span', { key: 'r' }, [h('i', { style: { background: GRAPH_COLORS.rose } }), '金句笔记']),
              h('span', { key: 'l' }, [h('i', { className: 'drw-gline' }), '思想关联']),
            ]),
            hoveredNode && hoveredNode.kind === 'highlight' && !selectedNode && h('div', { key: 'tip', className: 'drw-graph-tip' }, [
              h('strong', { key: 'b' }, `${hoveredNode.data.bookTitle || '未命名'}${hoveredNode.data.chapterTitle ? ` · ${hoveredNode.data.chapterTitle}` : ''}`),
              h('p', { key: 'q' }, `“${String(hoveredNode.data.text || '').slice(0, 100)}”`),
              hoveredNode.data.note && h('p', { key: 'n', className: 'drw-graph-tip-note' }, `笔记：${String(hoveredNode.data.note).slice(0, 80)}`),
            ]),
          ]),
          selectedNode && h('div', { key: 'insp', className: 'drw-graph-side' }, [
            h('div', { key: 'ih', className: 'drw-graph-insp-head' }, [
              h('span', { key: 'tag', className: 'drw-graph-insp-tag' },
                selectedNode.kind === 'theme' ? '主题线索' : selectedNode.kind === 'book' ? '书目节点' : '划线批注'),
              h('button', { key: 'x', type: 'button', className: 'drw-graph-insp-close', onClick: () => { setSelectedNode(null); setLocalOnly(false); } }, '✕'),
            ]),
            selectedNode.kind === 'highlight' && h(React.Fragment, { key: 'hl' }, [
              h('strong', { key: 'bk', className: 'drw-graph-insp-title' }, selectedNode.data.bookTitle || '未命名'),
              (selectedNode.data.chapterTitle || selectedNode.data.dayKey) && h('span', { key: 'cp', className: 'drw-graph-insp-sub' }, [selectedNode.data.chapterTitle, selectedNode.data.dayKey].filter(Boolean).join(' · ')),
              h('blockquote', { key: 'qt', className: 'drw-graph-insp-quote' }, selectedNode.data.text || '（无摘录正文）'),
              selectedNode.data.note && h('div', { key: 'nt', className: 'drw-graph-insp-block' }, [
                h('strong', { key: 'l' }, '我的笔记'),
                h('p', { key: 'v' }, selectedNode.data.note),
              ]),
              selectedNode.data.answer && h('div', { key: 'ai', className: 'drw-graph-insp-block is-ai' }, [
                h('strong', { key: 'l' }, '✨ AI 解答'),
                h('p', { key: 'v' }, selectedNode.data.answer),
              ]),
              h('button', {
                key: 'go', type: 'button', className: 'drw-theme-btn',
                onClick: () => onOpenHighlight && onOpenHighlight(selectedNode.data.bookId, selectedNode.data.highlightId),
              }, '📖 跳转阅读原文'),
            ]),
            selectedNode.kind === 'theme' && h(React.Fragment, { key: 'th' }, [
              h('strong', { key: 'tt', className: 'drw-graph-insp-title' }, selectedNode.data.title),
              selectedNode.data.summary && h('p', { key: 'sm', className: 'drw-graph-insp-sub' }, selectedNode.data.summary),
              selectedNode.data.evolution && h('p', { key: 'ev', className: 'drw-theme-evo' }, `演变脉络：${selectedNode.data.evolution}`),
              h('div', { key: 'ls', className: 'drw-graph-insp-list' }, (selectedNode.data.items || []).slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).slice(0, 12).map((it) => h('button', {
                key: it.key || it.highlightId, type: 'button', className: 'drw-theme-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                h('span', { key: 'm', className: 'drw-theme-item-meta' }, [
                  h('span', { key: 'd', className: 'drw-dot', 'data-color': it.color || 'amber' }),
                  h('span', { key: 'b' }, cleanBookShortTitle(it.bookTitle || '未命名')),
                  it.createdAt && h('span', { key: 'dt', style: { marginLeft: 'auto', opacity: 0.78 } }, shortDateOf(it.createdAt)),
                ]),
                h('span', { key: 't', className: 'drw-theme-item-quote' }, `“${String(it.text || it.note || '').slice(0, 65)}”`),
              ]))),
            ]),
            selectedNode.kind === 'book' && h(React.Fragment, { key: 'bk' }, [
              h('strong', { key: 'bt', className: 'drw-graph-insp-title' }, selectedNode.fullTitle || selectedNode.label),
              h('span', { key: 'bc', className: 'drw-graph-insp-sub' }, `共 ${selectedNode.items.length} 条关联想法`),
              h('div', { key: 'ls', className: 'drw-graph-insp-list' }, selectedNode.items.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).slice(0, 12).map((it) => h('button', {
                key: it.highlightId, type: 'button', className: 'drw-theme-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                it.dayKey && h('span', { key: 'dt', className: 'drw-theme-item-meta' }, shortDateOf(it.dayKey)),
                h('span', { key: 't', className: 'drw-theme-item-quote' }, `“${String(it.text || it.note || '').slice(0, 75)}”`),
                it.note && h('span', { key: 'n', className: 'drw-theme-item-note' }, `笔记：${it.note.slice(0, 50)}`),
              ]))),
            ]),
          ]),
        ]),
        timeSteps.length > 1 && h('div', { key: 'tlbar', className: 'drw-graph-timeline' }, [
          h('button', {
            key: 'play', type: 'button', className: 'drw-graph-tl-btn',
            onClick: () => {
              if (playing) { setPlaying(false); return; }
              if (timeIdx < 0 || timeIdx >= timeSteps.length - 1) setTimeIdx(0);
              setPlaying(true);
            },
          }, playing ? '⏸ 暂停回放' : '▶ 回放演变'),
          h('input', {
            key: 'rng', type: 'range', className: 'drw-graph-tl-range',
            min: 0, max: timeSteps.length - 1,
            value: timeIdx < 0 ? timeSteps.length - 1 : timeIdx,
            'aria-label': '按日期回放思维图谱演变',
            onChange: (e) => { setPlaying(false); setTimeIdx(Number(e.target.value)); },
          }),
          h('span', { key: 'meta', className: 'drw-graph-tl-meta' }, [
            h('span', { key: 'd', className: 'drw-graph-tl-date' }, activeCutoff || '全部时间'),
            h('span', { key: 'c' }, `· ${fullTopology.nodes.filter((n) => n.kind === 'highlight').length} 想法 / ${fullTopology.nodes.filter((n) => n.kind === 'theme').length} 主题`),
          ]),
          activeCutoff && h('button', {
            key: 'all', type: 'button', className: 'drw-graph-pill',
            onClick: () => { setPlaying(false); setTimeIdx(-1); },
          }, '回到全部'),
        ]),
      ]);
    }

    /** Chronological stage-evolution view: see how reading questions and focus shift over time. */
    function TimelineView(props) {
      const { themes = [], books = [], onOpenHighlight } = props;
      const [onlyDeep, setOnlyDeep] = useState(false);
      const [asc, setAsc] = useState(false);
      const [selectedDay, setSelectedDay] = useState('');

      const timelineData = useMemo(() => {
        const themeByKey = new Map();
        (Array.isArray(themes) ? themes : []).forEach((th) => {
          if (!th || PRESET_THEME_IDS.has(th.id)) return;
          (th.items || []).forEach((it) => {
            if (!it || !it.bookId || !it.highlightId) return;
            const k = `${it.bookId}::${it.highlightId}`;
            if (!themeByKey.has(k)) themeByKey.set(k, []);
            themeByKey.get(k).push({ id: th.id || th.title, title: th.title || '主题' });
          });
        });

        const byDay = new Map();
        (Array.isArray(books) ? books : []).forEach((b) => {
          if (!b || !b.id) return;
          const bookTitle = cleanBookShortTitle(b.title || b.name);
          (Array.isArray(b.highlights) ? b.highlights : []).forEach((hl) => {
            if (!hl || !hl.id) return;
            const dk = dayKeyOf(hl.createdAt) || '未记录日期';
            if (!byDay.has(dk)) byDay.set(dk, { day: dk, books: new Set(), items: [], doubts: 0, notes: 0, themeCounts: new Map() });
            const bucket = byDay.get(dk);
            bucket.books.add(bookTitle);
            const hasNote = Boolean(hl.note && String(hl.note).trim());
            const isDoubt = hl.color === 'sky' || /[？?]/.test(hl.note || '');
            if (isDoubt) bucket.doubts += 1;
            if (hasNote) bucket.notes += 1;
            const matchedThemes = themeByKey.get(`${b.id}::${hl.id}`) || [];
            matchedThemes.forEach((th) => {
              bucket.themeCounts.set(th.title, (bucket.themeCounts.get(th.title) || 0) + 1);
            });
            bucket.items.push({
              bookId: b.id,
              bookTitle,
              highlightId: hl.id,
              color: hl.color || 'amber',
              text: hl.text || '',
              note: hl.note || '',
              chapterTitle: chapterLabel(hl),
              createdAt: hl.createdAt || 0,
              hasNote,
              isDoubt,
              themes: matchedThemes,
            });
          });
        });

        // Sort chronologically ascending first to compute "newly emerged" vs "continued" themes per stage
        const orderedAsc = [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
        const seenThemes = new Set();
        const stages = orderedAsc.map((st) => {
          const themeList = [...st.themeCounts.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([title, count]) => ({ title, count, isNew: !seenThemes.has(title) }));
          themeList.forEach((t) => seenThemes.add(t.title));
          st.items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
          return {
            day: st.day,
            books: [...st.books],
            total: st.items.length,
            doubts: st.doubts,
            notes: st.notes,
            themes: themeList,
            items: st.items,
          };
        });
        return stages;
      }, [books, themes]);

      if (timelineData.length === 0) {
        return h('div', { className: 'drw-state' }, '还没有带时间戳的划线记录，去书里划几句或写条想法后这里会自动长出时间轨迹。');
      }

      const displayStages = asc ? timelineData : timelineData.slice().reverse();
      const visibleStages = selectedDay ? displayStages.filter((st) => st.day === selectedDay) : displayStages;

      return h('div', { className: 'drw-tl-wrap' }, [
        h('div', { key: 'bar', className: 'drw-tl-bar' }, [
          h('div', { key: 'l', className: 'drw-tl-pills' }, [
            h('button', {
              key: 'deep', type: 'button',
              className: 'drw-graph-pill' + (onlyDeep ? ' is-active' : ''),
              onClick: () => setOnlyDeep((v) => !v),
            }, onlyDeep ? '仅看疑惑与笔记 ✓' : '仅看疑惑与笔记'),
            h('button', {
              key: 'ord', type: 'button',
              className: 'drw-graph-pill',
              onClick: () => setAsc((v) => !v),
            }, asc ? '↑ 正序（看演变）' : '↓ 倒序（最新在前）'),
            selectedDay && h('button', {
              key: 'clr', type: 'button', className: 'drw-graph-pill is-active',
              onClick: () => setSelectedDay(''),
            }, `已筛选：${selectedDay} ✕`),
          ]),
          h('span', { key: 'r', className: 'drw-graph-tl-meta' }, `共 ${timelineData.length} 个阅读日 · 金色标签表示当日新出现的关注点`),
        ]),
        h('div', { key: 'stages', className: 'drw-tl-stages' }, timelineData.map((st) => h('button', {
          key: st.day, type: 'button',
          className: 'drw-tl-stage' + (selectedDay === st.day ? ' is-active' : ''),
          onClick: () => setSelectedDay((prev) => (prev === st.day ? '' : st.day)),
        }, [
          h('div', { key: 'h', className: 'drw-tl-stage-head' }, [
            h('span', { key: 'd', className: 'drw-tl-stage-date' }, st.day),
            h('span', { key: 's', className: 'drw-tl-stage-stat' }, `${st.total} 划${st.doubts ? ` · ${st.doubts} 疑` : ''}${st.notes ? ` · ${st.notes} 记` : ''}`),
          ]),
          h('div', { key: 'b', className: 'drw-tl-stage-books' }, st.books.join('、')),
          st.themes.length > 0 && h('div', { key: 't', className: 'drw-tl-tags' }, st.themes.slice(0, 3).map((th) => h('span', {
            key: th.title,
            className: 'drw-tl-tag' + (th.isNew ? ' is-new' : ''),
            title: th.title,
          }, (th.isNew ? '✨ 新 · ' : '') + (th.title.length > 12 ? th.title.slice(0, 12) + '…' : th.title)))),
        ]))),
        h('div', { key: 'stream', className: 'drw-tl-stream' }, visibleStages.map((st) => {
          const rows = onlyDeep ? st.items.filter((it) => it.isDoubt || it.hasNote) : st.items;
          return h('section', { key: st.day, className: 'drw-tl-day' }, [
            h('span', { key: 'dot', className: 'drw-tl-day-dot' }),
            h('div', { key: 'hd', className: 'drw-tl-day-head' }, [
              h('span', { key: 't', className: 'drw-tl-day-title' }, st.day),
              h('span', { key: 's', className: 'drw-tl-day-sub' }, `${st.books.join(' / ')} · ${rows.length} 条记录`),
            ]),
            rows.length === 0
              ? h('div', { key: 'emp', className: 'drw-tl-day-sub' }, '当日暂无疑惑或笔记（可关闭「仅看疑惑与笔记」查看全部摘录）')
              : h('div', { key: 'its', className: 'drw-tl-items' }, rows.slice(0, 20).map((it) => h('button', {
                key: `${it.bookId}::${it.highlightId}`, type: 'button', className: 'drw-tl-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                h('div', { key: 'm', className: 'drw-tl-item-meta' }, [
                  h('span', { key: 'd', className: 'drw-dot', 'data-color': it.color }),
                  h('span', { key: 'b' }, it.bookTitle),
                  it.chapterTitle && h('span', { key: 'c' }, `· ${it.chapterTitle}`),
                  it.themes.length > 0 && h('span', { key: 'th', className: 'drw-tl-tag', style: { marginLeft: 'auto' } },
                    it.themes[0].title.length > 14 ? it.themes[0].title.slice(0, 14) + '…' : it.themes[0].title),
                ]),
                it.text && h('div', { key: 'q', className: 'drw-tl-item-quote' }, `“${it.text.slice(0, 110)}${it.text.length > 110 ? '…' : ''}”`),
                it.note && h('div', { key: 'n', className: 'drw-tl-item-note' }, `📝 ${it.note}`),
              ]))),
          ]);
        })),
      ]);
    }

    const Q_STATUSES = [
      { id: 'open', label: '未解决', tone: 'open' },
      { id: 'clues', label: '有线索', tone: 'clues' },
      { id: 'resolved', label: '想通了', tone: 'resolved' },
      { id: 'shifted', label: '改变了看法', tone: 'shifted' },
    ];

    /** Open Questions notebook: blue highlights & question notes as evolving inquiries with directional cross-book clues. */
    function QuestionsView(props) {
      const { data, books = [], onScan, onUpdate, onOpenHighlight } = props;
      const questions = Array.isArray(data && data.questions) ? data.questions : [];
      const [statusFilter, setStatusFilter] = useState('all');
      const [editingId, setEditingId] = useState('');
      const [draftReflect, setDraftReflect] = useState('');

      const counts = useMemo(() => {
        const map = { all: questions.length, open: 0, clues: 0, resolved: 0, shifted: 0 };
        questions.forEach((q) => {
          const st = q && q.status ? q.status : 'open';
          if (map[st] !== undefined) map[st] += 1;
        });
        return map;
      }, [questions]);

      const visible = statusFilter === 'all'
        ? questions
        : questions.filter((q) => (q.status || 'open') === statusFilter);

      return h('div', { className: 'drw-q-wrap' }, [
        h('div', { key: 'bar', className: 'drw-q-bar' }, [
          h('div', { key: 'st', className: 'drw-tl-pills' }, [
            h('button', {
              key: 'all', type: 'button',
              className: 'drw-graph-pill' + (statusFilter === 'all' ? ' is-active' : ''),
              onClick: () => setStatusFilter('all'),
            }, `全部 (${counts.all})`),
            ...Q_STATUSES.map((s) => h('button', {
              key: s.id, type: 'button',
              className: 'drw-graph-pill' + (statusFilter === s.id ? ' is-active' : ''),
              onClick: () => setStatusFilter(s.id),
            }, `${s.label} (${counts[s.id]})`)),
          ]),
          h('button', {
            key: 'scan', type: 'button', className: 'drw-theme-btn',
            disabled: !!(data && data.loading),
            onClick: () => onScan && onScan(books, ''),
          }, (data && data.loading) ? 'AI 跨书检索线索中…' : '✨ AI 跨书找线索'),
        ]),
        data && data.error && h('div', { key: 'err', className: 'drw-error', role: 'alert' }, data.error),
        visible.length === 0
          ? h('div', { key: 'emp', className: 'drw-state' }, questions.length === 0
            ? '问题本还是空的。阅读时用蓝色高亮标记疑惑，或在笔记里写下带问号的问题，它们会自动收录到这里。'
            : '当前状态下还没有问题。')
          : h('div', { key: 'list', className: 'drw-q-list' }, visible.map((q) => {
            const st = q.status || 'open';
            const clues = Array.isArray(q.clues) ? q.clues : [];
            const isEditing = editingId === q.id;
            const isScanning = data && data.scanningId === q.id;
            return h('article', { key: q.id, className: 'drw-q-card', 'data-status': st }, [
              h('div', { key: 'top', className: 'drw-q-top' }, [
                h('div', { key: 'title', className: 'drw-q-title' }, q.prompt || q.note || q.quote),
                h('div', { key: 'strow', className: 'drw-q-status-row', role: 'group', 'aria-label': '问题状态' }, Q_STATUSES.map((opt) => h('button', {
                  key: opt.id, type: 'button',
                  className: 'drw-q-status-btn' + (st === opt.id ? ' is-active' : ''),
                  'data-tone': opt.tone,
                  onClick: () => onUpdate && onUpdate(q.id, { status: opt.id }),
                }, opt.label))),
              ]),
              h('div', { key: 'orig', className: 'drw-q-orig' }, [
                h('div', { key: 'm', className: 'drw-q-meta' }, [
                  h('span', { key: 'b', className: 'drw-q-book' }, `《${cleanBookShortTitle(q.bookTitle)}》`),
                  q.chapterTitle && h('span', { key: 'c' }, `· ${q.chapterTitle}`),
                  q.createdAt && h('span', { key: 'd' }, `· ${dayKeyOf(q.createdAt)}`),
                  h('button', {
                    key: 'go', type: 'button', className: 'drw-q-link',
                    onClick: () => onOpenHighlight && onOpenHighlight(q.bookId, q.highlightId),
                  }, '📖 原文'),
                  h('button', {
                    key: 'find', type: 'button', className: 'drw-q-link',
                    disabled: Boolean(isScanning || (data && data.loading)),
                    onClick: () => onScan && onScan(books, q.id),
                  }, isScanning ? '检索中…' : '🔍 找线索'),
                ]),
                q.quote && q.quote !== q.prompt && h('blockquote', { key: 'qt', className: 'drw-q-quote' }, `“${q.quote.slice(0, 160)}${q.quote.length > 160 ? '…' : ''}”`),
              ]),
              clues.length > 0 && h('div', { key: 'clues', className: 'drw-q-clues' }, [
                h('div', { key: 'ch', className: 'drw-q-clues-head' }, `跨书 / 后续线索（${clues.length}）`),
                ...clues.map((cl) => h('div', { key: cl.id, className: 'drw-q-clue' }, [
                  h('div', { key: 'cm', className: 'drw-q-clue-meta' }, [
                    h('span', { key: 'st', className: 'drw-q-stance', 'data-stance': cl.stance || '呼应' }, cl.stance || '呼应'),
                    h('span', { key: 'bk' }, `《${cleanBookShortTitle(cl.bookTitle)}》${cl.chapterTitle ? ` · ${cl.chapterTitle}` : ''}`),
                    cl.createdAt && h('span', { key: 'dt' }, shortDateOf(cl.createdAt)),
                    h('button', {
                      key: 'rm', type: 'button', className: 'drw-q-clue-rm', title: '移除这条线索',
                      onClick: () => onUpdate && onUpdate(q.id, { removeClueId: cl.id }),
                    }, '×'),
                  ]),
                  cl.relation && h('div', { key: 'rel', className: 'drw-q-clue-rel' }, cl.relation),
                  h('button', {
                    key: 'qbtn', type: 'button', className: 'drw-q-clue-quote',
                    onClick: () => onOpenHighlight && onOpenHighlight(cl.bookId, cl.highlightId),
                  }, `“${String(cl.quote || cl.note || '').slice(0, 130)}${String(cl.quote || cl.note || '').length > 130 ? '…' : ''}”`),
                ])),
              ]),
              h('div', { key: 'ref', className: 'drw-q-reflect' }, isEditing
                ? [
                  h('textarea', {
                    key: 'ta', className: 'drw-q-textarea', rows: 2,
                    value: draftReflect,
                    placeholder: '写下你现在的理解、想通的点，或看法发生了什么变化…',
                    onChange: (e) => setDraftReflect(e.target.value),
                  }),
                  h('div', { key: 'acts', className: 'drw-q-reflect-acts' }, [
                    h('button', {
                      key: 'sv', type: 'button', className: 'drw-theme-btn',
                      onClick: () => { onUpdate && onUpdate(q.id, { reflection: draftReflect }); setEditingId(''); },
                    }, '保存思考'),
                    h('button', {
                      key: 'cc', type: 'button', className: 'drw-graph-pill',
                      onClick: () => setEditingId(''),
                    }, '取消'),
                  ]),
                ]
                : [
                  q.reflection
                    ? h('div', { key: 'rv', className: 'drw-q-reflect-text' }, [
                      h('strong', { key: 'l' }, '我的思考进展：'),
                      h('span', { key: 'v' }, q.reflection),
                      h('button', {
                        key: 'ed', type: 'button', className: 'drw-q-link',
                        onClick: () => { setEditingId(q.id); setDraftReflect(q.reflection || ''); },
                      }, '编辑'),
                    ])
                    : h('button', {
                      key: 'add', type: 'button', className: 'drw-q-add-reflect',
                      onClick: () => { setEditingId(q.id); setDraftReflect(''); },
                    }, '＋ 记录现在的想法 / 结论'),
                ]),
            ]);
          })),
      ]);
    }
