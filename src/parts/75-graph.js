    const GRAPH_COLORS = {
      rose: '#fb7185',
      sky: '#38bdf8',
      emerald: '#34d399',
      amber: '#fbbf24',
    };

    const THEME_HULL_PALETTE = [
      '167, 139, 250', // violet
      '56, 189, 248',  // sky
      '52, 211, 153',  // emerald
      '251, 113, 133', // rose
      '251, 191, 36',  // amber
      '129, 140, 248', // indigo
    ];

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

    function convexHull(pts) {
      if (pts.length < 3) return pts;
      const sorted = pts.slice().sort((a, b) => (a.x - b.x) || (a.y - b.y));
      const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
      const lower = [];
      for (const p of sorted) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
        lower.push(p);
      }
      const upper = [];
      for (let i = sorted.length - 1; i >= 0; i--) {
        const p = sorted[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
        upper.push(p);
      }
      upper.pop();
      lower.pop();
      return lower.concat(upper);
    }

    function ThemeGraph(props) {
      const { themes = [], books = [], resolvedLinks = [], onOpenHighlight } = props;
      const hostRef = useRef(null);
      const fgRef = useRef(null);
      const stateRef = useRef({ hoverId: '', selectedId: '', neighborMap: new Map(), zoom: 1 });

      const [filter, setFilter] = useState('all'); // 'all' | 'notes' | 'doubts'
      const [localOnly, setLocalOnly] = useState(false);
      const [fullscreen, setFullscreen] = useState(false);
      const [search, setSearch] = useState('');
      const [selectedNode, setSelectedNode] = useState(null);
      const [hoveredNode, setHoveredNode] = useState(null);
      const [loadErr, setLoadErr] = useState('');
      const [engineReady, setEngineReady] = useState(false);

      // Build full topology (nodes + links + neighborMap)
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

        const itemKeep = (it) => {
          if (!it) return false;
          if (filter === 'notes') return Boolean((it.note && it.note.trim()) || (it.answer && it.answer.trim()));
          if (filter === 'doubts') return it.color === 'sky' || /[？?]/.test(it.note || '');
          return true;
        };

        const themeList = Array.isArray(themes) ? themes : [];
        themeList.forEach((th, tIdx) => {
          const filteredItems = (th.items || []).filter(itemKeep);
          if (filteredItems.length === 0) return;
          const themeNodeId = 'theme:' + (th.id || th.title);
          const rgb = THEME_HULL_PALETTE[tIdx % THEME_HULL_PALETTE.length];
          addNode({
            id: themeNodeId,
            kind: 'theme',
            label: th.title || '主题',
            val: Math.min(18, 6 + filteredItems.length * 0.4),
            r: Math.min(20, 11 + Math.sqrt(filteredItems.length) * 1.4),
            rgb,
            themeKey: themeNodeId,
            data: th,
            count: filteredItems.length,
          });

          filteredItems.forEach((it) => {
            const bookId = it.bookId || 'unknown';
            const bookNodeId = 'book:' + bookId;
            if (!nodeMap.has(bookNodeId)) {
              addNode({
                id: bookNodeId,
                kind: 'book',
                label: String(it.bookTitle || '未命名').replace(/\.[^.]+$/, '').slice(0, 14),
                fullTitle: it.bookTitle || '未命名',
                val: 5,
                r: 10,
                bookId,
                items: [],
              });
            }
            const bookNode = nodeMap.get(bookNodeId);
            if (!bookNode.items.some((x) => x.highlightId === it.highlightId)) {
              bookNode.items.push(it);
            }

            const hlNodeId = 'hl:' + bookId + '::' + it.highlightId;
            const hasNote = Boolean(it.note && String(it.note).trim());
            const hasAi = Boolean(it.answer && String(it.answer).trim());
            const hlNode = addNode({
              id: hlNodeId,
              kind: 'highlight',
              label: String(it.note || it.text || '').replace(/\s+/g, ' ').slice(0, 22),
              val: hasNote ? 2.6 : 1.4,
              r: hasNote ? 6.5 : 4.6,
              color: GRAPH_COLORS[it.color] || GRAPH_COLORS.amber,
              hasNote,
              hasAi,
              themeKey: themeNodeId,
              rgb,
              data: it,
            });

            links.push({
              source: themeNodeId,
              target: hlNodeId,
              kind: 'theme',
              relation: it.color === 'sky' ? '追问' : hasNote ? '批注' : '归属',
              curvature: 0.12,
              rgb,
            });
            addNeighbor(themeNodeId, hlNodeId);

            const bookEdgeKey = `${bookNodeId}->${hlNodeId}`;
            if (!links.some((l) => l._key === bookEdgeKey)) {
              links.push({
                _key: bookEdgeKey,
                source: bookNodeId,
                target: hlNodeId,
                kind: 'book',
                relation: '出自',
                curvature: 0.08,
              });
              addNeighbor(bookNodeId, hlNodeId);
            }
          });
        });

        (Array.isArray(resolvedLinks) ? resolvedLinks : []).forEach((row) => {
          const aId = 'hl:' + row.fromBook.id + '::' + row.fromHighlight.id;
          const bId = 'hl:' + row.toBook.id + '::' + row.toHighlight.id;
          if (nodeMap.has(aId) && nodeMap.has(bId)) {
            links.push({
              source: aId,
              target: bId,
              kind: 'link',
              relation: (row.link && row.link.relation) || '思想共鸣',
              curvature: 0.24,
            });
            addNeighbor(aId, bId);
          }
        });

        // Compute degree centrality to subtly scale highlight node radius
        nodes.forEach((n) => {
          if (n.kind === 'highlight') {
            const deg = (neighborMap.get(n.id) && neighborMap.get(n.id).size) || 1;
            n.r = Math.min(9.5, n.r + Math.max(0, deg - 2) * 1.1);
          }
        });

        return { nodes, links, nodeMap, neighborMap };
      }, [themes, books, resolvedLinks, filter]);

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

      // Search matches for Fly-to dropdown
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
          const z = node.kind === 'highlight' ? 2.4 : 1.75;
          fgRef.current.centerAt(node.x + 90 / z, node.y, 650);
          fgRef.current.zoom(z, 650);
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
              .d3AlphaDecay(0.025)
              .d3VelocityDecay(0.32)
              .cooldownTicks(140)
              .onEngineStop(() => {
                if (!stateRef.current.didInitialFit && fgRef.current) {
                  stateRef.current.didInitialFit = true;
                  try { fgRef.current.zoomToFit(420, 64); } catch {}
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
                  const z = Math.max(stateRef.current.zoom || 1, 1.4);
                  fg.centerAt(node.x + 90 / z, node.y, 480);
                }
              })
              .onBackgroundClick(() => {
                setSelectedNode(null);
              })
              .onRenderFramePre((ctx, globalScale) => {
                // Draw Theme Cluster Nebula Hulls (方案 A: 星云轮廓)
                const nodes = fg.graphData().nodes || [];
                const byTheme = new Map();
                for (const n of nodes) {
                  if (!n.themeKey || typeof n.x !== 'number' || typeof n.y !== 'number') continue;
                  if (!byTheme.has(n.themeKey)) byTheme.set(n.themeKey, { rgb: n.rgb || '167,139,250', pts: [] });
                  byTheme.get(n.themeKey).pts.push({ x: n.x, y: n.y });
                }
                byTheme.forEach((grp) => {
                  if (grp.pts.length < 3) return;
                  const hull = convexHull(grp.pts);
                  if (hull.length < 3) return;
                  let cx = 0, cy = 0;
                  for (const p of hull) { cx += p.x; cy += p.y; }
                  cx /= hull.length; cy /= hull.length;
                  const pad = 26 / Math.max(0.6, Math.sqrt(globalScale));
                  ctx.save();
                  ctx.beginPath();
                  hull.forEach((p, idx) => {
                    const dx = p.x - cx, dy = p.y - cy;
                    const len = Math.hypot(dx, dy) || 1;
                    const px = p.x + (dx / len) * pad;
                    const py = p.y + (dy / len) * pad;
                    if (idx === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                  });
                  ctx.closePath();
                  ctx.fillStyle = `rgba(${grp.rgb}, 0.065)`;
                  ctx.fill();
                  ctx.lineWidth = 1.2 / globalScale;
                  ctx.setLineDash([5 / globalScale, 5 / globalScale]);
                  ctx.strokeStyle = `rgba(${grp.rgb}, 0.28)`;
                  ctx.stroke();
                  ctx.restore();
                });
              })
              .linkColor((link) => {
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const s = typeof link.source === 'object' ? link.source.id : link.source;
                const t = typeof link.target === 'object' ? link.target.id : link.target;
                const lit = focusId && (s === focusId || t === focusId);
                if (focusId && !lit) return 'rgba(148, 163, 184, 0.07)';
                if (link.kind === 'link') return 'rgba(244, 114, 182, 0.85)';
                if (link.kind === 'book') return 'rgba(45, 212, 191, 0.25)';
                return lit ? `rgba(${link.rgb || '167,139,250'}, 0.82)` : `rgba(${link.rgb || '167,139,250'}, 0.28)`;
              })
              .linkWidth((link) => {
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const s = typeof link.source === 'object' ? link.source.id : link.source;
                const t = typeof link.target === 'object' ? link.target.id : link.target;
                if (focusId && (s === focusId || t === focusId)) return 2.1;
                return link.kind === 'link' ? 1.8 : 1;
              })
              .linkDirectionalParticles((link) => {
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const s = typeof link.source === 'object' ? link.source.id : link.source;
                const t = typeof link.target === 'object' ? link.target.id : link.target;
                if (link.kind === 'link') return 3;
                return (focusId && (s === focusId || t === focusId)) ? 2 : 0;
              })
              .linkDirectionalParticleWidth(2.4)
              .linkDirectionalParticleSpeed(0.0055)
              .linkCanvasObjectMode(() => 'after')
              .linkCanvasObject((link, ctx, globalScale) => {
                // 方案 B: 连线关系语义标签 (缩放足够近或高亮时显示)
                if (!link.relation) return;
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const sObj = typeof link.source === 'object' ? link.source : null;
                const tObj = typeof link.target === 'object' ? link.target : null;
                if (!sObj || !tObj || !Number.isFinite(sObj.x) || !Number.isFinite(sObj.y) || !Number.isFinite(tObj.x) || !Number.isFinite(tObj.y)) return;
                const lit = focusId && (sObj.id === focusId || tObj.id === focusId);
                if (!lit && globalScale < 1.8) return;
                const mx = (sObj.x + tObj.x) / 2;
                const my = (sObj.y + tObj.y) / 2;
                const fontSize = Math.max(8, 10.5 / Math.sqrt(globalScale));
                ctx.save();
                ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
                const tw = ctx.measureText(link.relation).width;
                const pw = tw + 8 / globalScale;
                const ph = fontSize + 5 / globalScale;
                drawRoundedRect(ctx, mx - pw / 2, my - ph / 2, pw, ph, 4 / globalScale);
                ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
                ctx.fill();
                ctx.fillStyle = lit ? '#e2e8f0' : 'rgba(203, 213, 225, 0.78)';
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

                // 方案 B: 放大后高亮/笔记节点变身为微缩知识卡片
                if (node.kind === 'highlight' && globalScale >= 1.85 && !dimmed && (isFocus || isNeighbor || globalScale >= 2.2)) {
                  const w = 68;
                  const h = node.data && node.data.note ? 34 : 26;
                  const x = node.x - w / 2;
                  const y = node.y - h / 2;
                  drawRoundedRect(ctx, x, y, w, h, 4);
                  ctx.fillStyle = isFocus ? 'rgba(30, 41, 59, 0.96)' : 'rgba(15, 23, 42, 0.9)';
                  ctx.fill();
                  ctx.lineWidth = isFocus ? 1.3 : 0.7;
                  ctx.strokeStyle = isFocus ? '#fff' : node.color;
                  ctx.stroke();
                  ctx.fillStyle = node.color;
                  ctx.fillRect(x + 2, y + 3, 2.2, h - 6);

                  ctx.fillStyle = '#94a3b8';
                  ctx.font = '600 4.2px system-ui, sans-serif';
                  ctx.textAlign = 'left';
                  ctx.textBaseline = 'top';
                  const bk = String((node.data && node.data.bookTitle) || '').slice(0, 11);
                  ctx.fillText(bk, x + 7, y + 3.5);

                  ctx.fillStyle = '#f8fafc';
                  ctx.font = '500 4.8px system-ui, sans-serif';
                  const txt = String((node.data && (node.data.note || node.data.text)) || '').replace(/\s+/g, ' ').slice(0, 14);
                  ctx.fillText(txt, x + 7, y + 11.5);
                  if (node.data && node.data.note) {
                    ctx.fillStyle = '#fde68a';
                    ctx.font = '500 3.8px system-ui, sans-serif';
                    ctx.fillText('📝 笔记' + (node.hasAi ? ' · ✨AI' : ''), x + 7, y + 22);
                  }
                  ctx.restore();
                  return;
                }

                // Standard glowing node rendering
                const r = node.r || 6;
                if (node.kind === 'theme') {
                  const grad = ctx.createRadialGradient(node.x, node.y, r * 0.2, node.x, node.y, r * 1.9);
                  grad.addColorStop(0, `rgba(${node.rgb || '167,139,250'}, 0.95)`);
                  grad.addColorStop(0.55, `rgba(${node.rgb || '167,139,250'}, 0.35)`);
                  grad.addColorStop(1, 'rgba(0,0,0,0)');
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r * 1.9, 0, Math.PI * 2);
                  ctx.fillStyle = grad;
                  ctx.fill();
                }

                if (node.kind === 'highlight' && node.hasNote) {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r + 2.4, 0, Math.PI * 2);
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
                  ctx.lineWidth = 1.1 / Math.sqrt(globalScale);
                  ctx.stroke();
                }

                ctx.beginPath();
                ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
                ctx.fillStyle = node.kind === 'theme'
                  ? `rgb(${node.rgb || '167,139,250'})`
                  : node.kind === 'book'
                    ? '#14b8a6'
                    : (node.color || '#fbbf24');
                ctx.fill();
                ctx.lineWidth = (isFocus ? 2.4 : 1.1) / Math.sqrt(globalScale);
                ctx.strokeStyle = isFocus ? '#ffffff' : 'rgba(255,255,255,0.55)';
                ctx.stroke();

                // Semantic Zoom Labels
                const showLabel = node.kind === 'theme' || node.kind === 'book' || isFocus || isNeighbor || globalScale >= 2.05;
                if (showLabel && node.label) {
                  const text = node.kind === 'theme' ? `${node.label} (${node.count})` : node.label;
                  const fontSize = (node.kind === 'theme' ? 13 : node.kind === 'book' ? 11 : 9.5) / Math.pow(globalScale, 0.72);
                  ctx.font = `${node.kind === 'theme' ? '700' : '500'} ${fontSize}px system-ui, sans-serif`;
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'top';
                  const ly = node.y + r + 4 / Math.sqrt(globalScale);
                  ctx.lineWidth = 3 / Math.sqrt(globalScale);
                  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
                  ctx.strokeText(text, node.x, ly);
                  ctx.fillStyle = node.kind === 'theme' ? '#f5f3ff' : '#e2e8f0';
                  ctx.fillText(text, node.x, ly);
                }
                ctx.restore();
              })
              .nodePointerAreaPaint((node, color, ctx, globalScale) => {
                if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
                ctx.fillStyle = color;
                if (node.kind === 'highlight' && globalScale >= 2.15) {
                  ctx.fillRect(node.x - 34, node.y - 17, 68, 34);
                } else {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, (node.r || 6) + 5, 0, Math.PI * 2);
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
          if (charge && typeof charge.strength === 'function') charge.strength(-175);
          const linkForce = fg.d3Force('link');
          if (linkForce && typeof linkForce.distance === 'function') {
            linkForce.distance((l) => (l.kind === 'book' ? 68 : l.kind === 'link' ? 76 : 105));
          }
          fg.d3ReheatSimulation();
        } catch {}
      }, [graphData, engineReady]);

      // Resize when toggling fullscreen
      useEffect(() => {
        const timer = setTimeout(() => {
          if (!hostRef.current || !fgRef.current) return;
          const rect = hostRef.current.getBoundingClientRect();
          if (rect.width > 40 && rect.height > 40) {
            fgRef.current.width(rect.width).height(rect.height);
            try { fgRef.current.zoomToFit(350, 48); } catch {}
          }
        }, 60);
        return () => clearTimeout(timer);
      }, [fullscreen]);

      return h('div', { className: 'drw-graph-shell' + (fullscreen ? ' is-fullscreen' : '') }, [
        h('div', { key: 'bar', className: 'drw-graph-bar' }, [
          h('div', { key: 'filters', className: 'drw-graph-filters' }, [
            ['all', '全部节点'],
            ['notes', '仅看有笔记'],
            ['doubts', '仅看疑惑'],
          ].map(([key, label]) => h('button', {
            key, type: 'button',
            className: 'drw-graph-pill' + (filter === key ? ' is-active' : ''),
            onClick: () => { setFilter(key); setSelectedNode(null); setLocalOnly(false); },
          }, label))),
          h('div', { key: 'search', className: 'drw-graph-search' }, [
            h('input', {
              key: 'in',
              type: 'search',
              value: search,
              placeholder: '🔍 搜索主题 / 书名 / 句子定位…',
              onChange: (e) => setSearch(e.target.value),
              onKeyDown: (e) => { if (e.key === 'Enter' && searchMatches[0]) flyToNode(searchMatches[0]); },
            }),
            searchMatches.length > 0 && h('div', { key: 'drop', className: 'drw-graph-drop' }, searchMatches.map((m) => h('button', {
              key: m.id, type: 'button', onClick: () => flyToNode(m),
            }, [
              h('span', { key: 'k', className: 'drw-graph-drop-kind' }, m.kind === 'theme' ? '主题' : m.kind === 'book' ? '书籍' : '摘录'),
              h('span', { key: 'l' }, m.label || (m.data && m.data.text) || ''),
            ]))),
          ]),
          h('div', { key: 'zoom', className: 'drw-graph-zoom' }, [
            selectedNode && h('button', {
              key: 'loc', type: 'button',
              className: localOnly ? 'is-active' : '',
              title: '切换局部 1-hop / 全局图谱',
              onClick: () => setLocalOnly((v) => !v),
            }, localOnly ? '🌐 全局' : '🎯 局部'),
            h('button', {
              key: 'fit', type: 'button', title: '适应画布',
              onClick: () => fgRef.current && fgRef.current.zoomToFit(400, 48),
            }, '适应'),
            h('button', {
              key: 'fs', type: 'button',
              className: fullscreen ? 'is-active' : '',
              title: fullscreen ? '退出全屏' : '全屏沉浸图谱',
              onClick: () => setFullscreen((v) => !v),
            }, fullscreen ? '退出全屏' : '⛶ 全屏'),
          ]),
        ]),
        h('div', { key: 'stage', className: 'drw-graph-stage' }, [
          h('div', { key: 'canvas', ref: hostRef, className: 'drw-graph-canvas' }),
          loadErr && h('div', { key: 'err', className: 'drw-error' }, `图谱引擎加载失败: ${loadErr}`),
          !engineReady && !loadErr && h('div', { key: 'ld', className: 'drw-graph-loading' }, '正在初始化 force-graph 星图引擎…'),
          h('div', { key: 'legend', className: 'drw-graph-legend-float' }, [
            h('span', { key: 't' }, [h('i', { className: 'drw-gdot is-theme' }), '主题星云']),
            h('span', { key: 'b' }, [h('i', { className: 'drw-gdot is-book' }), '书籍']),
            h('span', { key: 'r' }, [h('i', { style: { background: GRAPH_COLORS.rose } }), '金句']),
            h('span', { key: 's' }, [h('i', { style: { background: GRAPH_COLORS.sky } }), '疑惑']),
            h('span', { key: 'n' }, [h('i', { className: 'drw-gdot is-noted' }), '含笔记(可放大成卡)']),
          ]),
          hoveredNode && hoveredNode.kind === 'highlight' && !selectedNode && h('div', { key: 'tip', className: 'drw-graph-tip' }, [
            h('strong', { key: 'b' }, `${hoveredNode.data.bookTitle || '未命名'}${hoveredNode.data.chapterTitle ? ` · ${hoveredNode.data.chapterTitle}` : ''}`),
            h('p', { key: 'q' }, `“${String(hoveredNode.data.text || '').slice(0, 110)}”`),
            hoveredNode.data.note && h('p', { key: 'n', className: 'drw-graph-tip-note' }, `笔记：${String(hoveredNode.data.note).slice(0, 90)}`),
          ]),
          selectedNode && h('div', { key: 'insp', className: 'drw-graph-inspector' }, [
            h('div', { key: 'ih', className: 'drw-graph-insp-head' }, [
              h('span', { key: 'tag', className: 'drw-graph-insp-tag' },
                selectedNode.kind === 'theme' ? '主题星云' : selectedNode.kind === 'book' ? '书目节点' : '划线批注'),
              h('div', { key: 'acts', style: { display: 'flex', gap: 6, alignItems: 'center' } }, [
                h('button', {
                  key: 'loc2', type: 'button', className: 'drw-graph-pill' + (localOnly ? ' is-active' : ''),
                  onClick: () => setLocalOnly((v) => !v),
                }, localOnly ? '🌐 全局' : '🎯 局部'),
                h('button', { key: 'x', type: 'button', className: 'drw-graph-insp-close', onClick: () => { setSelectedNode(null); setLocalOnly(false); } }, '✕'),
              ]),
            ]),
            selectedNode.kind === 'highlight' && h(React.Fragment, { key: 'hl' }, [
              h('strong', { key: 'bk', className: 'drw-graph-insp-title' }, selectedNode.data.bookTitle || '未命名'),
              selectedNode.data.chapterTitle && h('span', { key: 'cp', className: 'drw-graph-insp-sub' }, selectedNode.data.chapterTitle),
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
              h('div', { key: 'ls', className: 'drw-graph-insp-list' }, (selectedNode.data.items || []).slice(0, 10).map((it) => h('button', {
                key: it.key || it.highlightId, type: 'button', className: 'drw-theme-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                h('span', { key: 'm', className: 'drw-theme-item-meta' }, [
                  h('span', { key: 'd', className: 'drw-dot', 'data-color': it.color || 'amber' }),
                  h('span', { key: 'b' }, it.bookTitle || '未命名'),
                ]),
                h('span', { key: 't', className: 'drw-theme-item-quote' }, `“${String(it.text || it.note || '').slice(0, 65)}”`),
              ]))),
            ]),
            selectedNode.kind === 'book' && h(React.Fragment, { key: 'bk' }, [
              h('strong', { key: 'bt', className: 'drw-graph-insp-title' }, selectedNode.fullTitle || selectedNode.label),
              h('span', { key: 'bc', className: 'drw-graph-insp-sub' }, `共 ${selectedNode.items.length} 条关联划线`),
              h('div', { key: 'ls', className: 'drw-graph-insp-list' }, selectedNode.items.slice(0, 10).map((it) => h('button', {
                key: it.highlightId, type: 'button', className: 'drw-theme-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                h('span', { key: 't', className: 'drw-theme-item-quote' }, `“${String(it.text || it.note || '').slice(0, 75)}”`),
                it.note && h('span', { key: 'n', className: 'drw-theme-item-note' }, `笔记：${it.note.slice(0, 50)}`),
              ]))),
            ]),
          ]),
        ]),
        h('div', { key: 'hint', className: 'drw-graph-hint' }, '提示：滚轮放大到 2x 以上时划线节点会自动展开为微缩知识卡片；可拖拽节点、搜词飞跃定位、或点击节点切至「🎯 局部图谱」。'),
      ]);
    }
