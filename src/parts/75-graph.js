    const GRAPH_COLORS = {
      rose: '#fb7185',
      sky: '#38bdf8',
      emerald: '#34d399',
      amber: '#fbbf24',
    };

    function ThemeGraph(props) {
      const { themes = [], books = [], resolvedLinks = [], onOpenHighlight } = props;
      const svgRef = useRef(null);
      const [filter, setFilter] = useState('all'); // 'all' | 'notes' | 'doubts'
      const [selectedId, setSelectedId] = useState('');
      const [hoveredId, setHoveredId] = useState('');
      const [zoom, setZoom] = useState(1);
      const [pan, setPan] = useState({ x: 0, y: 0 });
      const [, setTick] = useState(0);

      const simRef = useRef({
        nodes: [],
        edges: [],
        nodeMap: new Map(),
        neighborMap: new Map(),
        alpha: 0,
        raf: 0,
        drag: null,
        panning: null,
      });

      // Build graph topology whenever themes, books, resolvedLinks, or filter changes
      const topology = useMemo(() => {
        const nodes = [];
        const edges = [];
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

        const cx = 440;
        const cy = 260;

        // 1. Collect items from themes (or fallback to books if no themes yet)
        const themeList = Array.isArray(themes) && themes.length > 0 ? themes : [];
        const itemKeep = (it) => {
          if (!it) return false;
          if (filter === 'notes') return Boolean((it.note && it.note.trim()) || (it.answer && it.answer.trim()));
          if (filter === 'doubts') return it.color === 'sky' || /[？?]/.test(it.note || '');
          return true;
        };

        const totalThemes = Math.max(1, themeList.length);
        themeList.forEach((th, tIdx) => {
          const filteredItems = (th.items || []).filter(itemKeep);
          if (filteredItems.length === 0) return;
          const angle = (tIdx / totalThemes) * Math.PI * 2 - Math.PI / 2;
          const tx = cx + Math.cos(angle) * 165;
          const ty = cy + Math.sin(angle) * 135;
          const themeNodeId = 'theme:' + (th.id || th.title);
          addNode({
            id: themeNodeId,
            kind: 'theme',
            label: th.title || '主题',
            r: Math.min(30, 20 + Math.sqrt(filteredItems.length) * 2),
            x: tx,
            y: ty,
            vx: 0,
            vy: 0,
            data: th,
            count: filteredItems.length,
          });

          filteredItems.forEach((it, iIdx) => {
            const bookId = it.bookId || 'unknown';
            const bookNodeId = 'book:' + bookId;
            if (!nodeMap.has(bookNodeId)) {
              const bAngle = ((nodes.length % 9) / 9) * Math.PI * 2;
              addNode({
                id: bookNodeId,
                kind: 'book',
                label: String(it.bookTitle || '未命名').replace(/\.[^.]+$/, '').slice(0, 12),
                fullTitle: it.bookTitle || '未命名',
                r: 17,
                x: cx + Math.cos(bAngle) * 85,
                y: cy + Math.sin(bAngle) * 75,
                vx: 0,
                vy: 0,
                bookId,
                items: [],
              });
            }
            const bookNode = nodeMap.get(bookNodeId);
            if (!bookNode.items.some((x) => x.highlightId === it.highlightId)) {
              bookNode.items.push(it);
            }

            const hlNodeId = 'hl:' + bookId + '::' + it.highlightId;
            const jitterA = ((iIdx + 1) * 2.39996) + tIdx;
            const jitterR = 45 + (iIdx % 4) * 16;
            const hasNote = Boolean(it.note && String(it.note).trim());
            const hlNode = addNode({
              id: hlNodeId,
              kind: 'highlight',
              label: String(it.text || it.note || '').slice(0, 18),
              r: hasNote ? 9.5 : 6.8,
              color: GRAPH_COLORS[it.color] || GRAPH_COLORS.amber,
              hasNote,
              x: tx + Math.cos(jitterA) * jitterR,
              y: ty + Math.sin(jitterA) * jitterR,
              vx: 0,
              vy: 0,
              data: it,
              themes: [],
            });
            if (!hlNode.themes.includes(th.title)) hlNode.themes.push(th.title);

            edges.push({ id: `${themeNodeId}->${hlNodeId}`, source: themeNodeId, target: hlNodeId, kind: 'theme', len: 88 });
            addNeighbor(themeNodeId, hlNodeId);

            const bookEdgeId = `${bookNodeId}->${hlNodeId}`;
            if (!edges.some((e) => e.id === bookEdgeId)) {
              edges.push({ id: bookEdgeId, source: bookNodeId, target: hlNodeId, kind: 'book', len: 68 });
              addNeighbor(bookNodeId, hlNodeId);
            }
          });
        });

        // 2. Add explicit thought-links between highlights if both nodes exist
        (Array.isArray(resolvedLinks) ? resolvedLinks : []).forEach((row) => {
          const aId = 'hl:' + row.fromBook.id + '::' + row.fromHighlight.id;
          const bId = 'hl:' + row.toBook.id + '::' + row.toHighlight.id;
          if (nodeMap.has(aId) && nodeMap.has(bId)) {
            edges.push({ id: `link:${aId}->${bId}`, source: aId, target: bId, kind: 'link', len: 75, relation: row.link && row.link.relation });
            addNeighbor(aId, bId);
          }
        });

        return { nodes, edges, nodeMap, neighborMap };
      }, [themes, books, resolvedLinks, filter]);

      // Run lightweight force-directed simulation
      useEffect(() => {
        const sim = simRef.current;
        if (sim.raf) cancelAnimationFrame(sim.raf);

        // Preserve positions for existing nodes when filtering/updating
        const prevMap = sim.nodeMap;
        topology.nodes.forEach((n) => {
          const old = prevMap && prevMap.get(n.id);
          if (old) {
            n.x = old.x;
            n.y = old.y;
          }
        });

        sim.nodes = topology.nodes;
        sim.edges = topology.edges;
        sim.nodeMap = topology.nodeMap;
        sim.neighborMap = topology.neighborMap;
        sim.alpha = 1;

        const step = () => {
          const ns = sim.nodes;
          const es = sim.edges;
          const dragId = sim.drag && sim.drag.nodeId;

          if (sim.alpha > 0.015 || dragId) {
            const a = Math.max(sim.alpha, dragId ? 0.25 : 0);
            // Center gravity
            for (let i = 0; i < ns.length; i++) {
              const n = ns[i];
              if (n.id === dragId) continue;
              n.vx += (440 - n.x) * 0.012 * a;
              n.vy += (260 - n.y) * 0.012 * a;
            }
            // Pairwise repulsion & collision
            for (let i = 0; i < ns.length; i++) {
              const n1 = ns[i];
              for (let j = i + 1; j < ns.length; j++) {
                const n2 = ns[j];
                let dx = n2.x - n1.x;
                let dy = n2.y - n1.y;
                let distSq = dx * dx + dy * dy;
                if (distSq < 1) { dx = 0.7; dy = 0.7; distSq = 1; }
                const dist = Math.sqrt(distSq);
                const minDist = n1.r + n2.r + (n1.kind === 'highlight' && n2.kind === 'highlight' ? 10 : 22);
                const repulse = ((n1.kind !== 'highlight' || n2.kind !== 'highlight') ? 2200 : 850) / Math.max(distSq, 60);
                let fx = (dx / dist) * repulse * a;
                let fy = (dy / dist) * repulse * a;
                if (dist < minDist) {
                  const push = (minDist - dist) * 0.35;
                  fx += (dx / dist) * push;
                  fy += (dy / dist) * push;
                }
                if (n1.id !== dragId) { n1.vx -= fx; n1.vy -= fy; }
                if (n2.id !== dragId) { n2.vx += fx; n2.vy += fy; }
              }
            }
            // Spring attraction on edges
            for (let i = 0; i < es.length; i++) {
              const e = es[i];
              const s = sim.nodeMap.get(e.source);
              const t = sim.nodeMap.get(e.target);
              if (!s || !t) continue;
              const dx = t.x - s.x;
              const dy = t.y - s.y;
              const dist = Math.sqrt(dx * dx + dy * dy) || 1;
              const strength = e.kind === 'link' ? 0.08 : e.kind === 'theme' ? 0.055 : 0.035;
              const force = (dist - (e.len || 80)) * strength * a;
              const fx = (dx / dist) * force;
              const fy = (dy / dist) * force;
              if (s.id !== dragId) { s.vx += fx; s.vy += fy; }
              if (t.id !== dragId) { t.vx -= fx; t.vy -= fy; }
            }
            // Integrate & damp
            for (let i = 0; i < ns.length; i++) {
              const n = ns[i];
              if (n.id === dragId) { n.vx = 0; n.vy = 0; continue; }
              n.vx *= 0.80;
              n.vy *= 0.80;
              n.x = Math.max(30, Math.min(850, n.x + n.vx));
              n.y = Math.max(30, Math.min(490, n.y + n.vy));
            }
            sim.alpha *= 0.965;
            setTick((t) => (t + 1) % 1000000);
          }
          sim.raf = requestAnimationFrame(step);
        };

        sim.raf = requestAnimationFrame(step);
        return () => { if (sim.raf) cancelAnimationFrame(sim.raf); };
      }, [topology]);

      const toGraphCoords = (clientX, clientY) => {
        const el = svgRef.current;
        if (!el) return { x: 440, y: 260 };
        const rect = el.getBoundingClientRect();
        const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * 880;
        const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * 520;
        return {
          x: (sx - pan.x) / zoom,
          y: (sy - pan.y) / zoom,
        };
      };

      const onPointerDownSvg = (event) => {
        if (event.target.closest && event.target.closest('.drw-gnode')) return;
        simRef.current.panning = { startX: event.clientX, startY: event.clientY, origPanX: pan.x, origPanY: pan.y };
      };

      const onPointerMoveSvg = (event) => {
        const sim = simRef.current;
        if (sim.drag) {
          const pt = toGraphCoords(event.clientX, event.clientY);
          const node = sim.nodeMap.get(sim.drag.nodeId);
          if (node) {
            node.x = pt.x;
            node.y = pt.y;
            const moved = Math.hypot(event.clientX - sim.drag.startX, event.clientY - sim.drag.startY);
            if (moved > 4) sim.drag.moved = true;
            sim.alpha = Math.max(sim.alpha, 0.35);
            setTick((t) => (t + 1) % 1000000);
          }
        } else if (sim.panning) {
          const el = svgRef.current;
          const rect = el ? el.getBoundingClientRect() : { width: 880, height: 520 };
          const dx = ((event.clientX - sim.panning.startX) / Math.max(1, rect.width)) * 880;
          const dy = ((event.clientY - sim.panning.startY) / Math.max(1, rect.height)) * 520;
          setPan({ x: sim.panning.origPanX + dx, y: sim.panning.origPanY + dy });
        }
      };

      const onPointerUpSvg = () => {
        const sim = simRef.current;
        const clickedNodeId = (sim.drag && !sim.drag.moved) ? sim.drag.nodeId : '';
        sim.drag = null;
        sim.panning = null;
        if (clickedNodeId) {
          setSelectedId((prev) => (prev === clickedNodeId ? '' : clickedNodeId));
        }
      };

      const onWheelSvg = (event) => {
        event.preventDefault();
        const factor = event.deltaY < 0 ? 1.12 : 0.89;
        setZoom((z) => Math.max(0.45, Math.min(2.6, Number((z * factor).toFixed(2)))));
      };

      const resetView = () => {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        simRef.current.alpha = 0.85;
      };

      const activeFocusId = hoveredId || selectedId;
      const focusNeighbors = activeFocusId ? simRef.current.neighborMap.get(activeFocusId) : null;
      const selectedNode = selectedId ? simRef.current.nodeMap.get(selectedId) : null;
      const hoveredNode = hoveredId ? simRef.current.nodeMap.get(hoveredId) : null;

      return h('div', { className: 'drw-graph-shell' }, [
        h('div', { key: 'bar', className: 'drw-graph-bar' }, [
          h('div', { key: 'filters', className: 'drw-graph-filters' }, [
            ['all', '全部节点'],
            ['notes', '仅看有笔记'],
            ['doubts', '仅看疑惑'],
          ].map(([key, label]) => h('button', {
            key, type: 'button',
            className: 'drw-graph-pill' + (filter === key ? ' is-active' : ''),
            onClick: () => { setFilter(key); setSelectedId(''); },
          }, label))),
          h('div', { key: 'legend', className: 'drw-graph-legend' }, [
            h('span', { key: 't' }, [h('i', { className: 'drw-gdot is-theme' }), '主题']),
            h('span', { key: 'b' }, [h('i', { className: 'drw-gdot is-book' }), '书籍']),
            h('span', { key: 'r' }, [h('i', { style: { background: GRAPH_COLORS.rose } }), '金句']),
            h('span', { key: 's' }, [h('i', { style: { background: GRAPH_COLORS.sky } }), '疑惑']),
            h('span', { key: 'e' }, [h('i', { style: { background: GRAPH_COLORS.emerald } }), '灵感']),
            h('span', { key: 'a' }, [h('i', { style: { background: GRAPH_COLORS.amber } }), '重点']),
          ]),
          h('div', { key: 'zoom', className: 'drw-graph-zoom' }, [
            h('button', { key: '-', type: 'button', title: '缩小', onClick: () => setZoom((z) => Math.max(0.45, Number((z - 0.15).toFixed(2)))) }, '－'),
            h('button', { key: '+', type: 'button', title: '放大', onClick: () => setZoom((z) => Math.min(2.6, Number((z + 0.15).toFixed(2)))) }, '＋'),
            h('button', { key: 'rst', type: 'button', title: '重置视角与布局', onClick: resetView }, '重置'),
          ]),
        ]),
        h('div', { key: 'stage', className: 'drw-graph-stage' }, [
          h('svg', {
            key: 'svg',
            ref: svgRef,
            className: 'drw-graph-svg',
            viewBox: '0 0 880 520',
            onPointerDown: onPointerDownSvg,
            onPointerMove: onPointerMoveSvg,
            onPointerUp: onPointerUpSvg,
            onPointerLeave: onPointerUpSvg,
            onWheel: onWheelSvg,
          }, [
            h('g', { key: 'vp', transform: `translate(${pan.x} ${pan.y}) scale(${zoom})` }, [
              h('g', { key: 'edges' }, simRef.current.edges.map((e) => {
                const s = simRef.current.nodeMap.get(e.source);
                const t = simRef.current.nodeMap.get(e.target);
                if (!s || !t) return null;
                const isConnected = activeFocusId && (e.source === activeFocusId || e.target === activeFocusId);
                const dimmed = activeFocusId && !isConnected;
                return h('line', {
                  key: e.id,
                  x1: s.x,
                  y1: s.y,
                  x2: t.x,
                  y2: t.y,
                  className: `drw-gedge is-${e.kind}${isConnected ? ' is-lit' : ''}${dimmed ? ' is-dim' : ''}`,
                });
              })),
              h('g', { key: 'nodes' }, simRef.current.nodes.map((n) => {
                const isFocus = n.id === activeFocusId;
                const isNeighbor = focusNeighbors && focusNeighbors.has(n.id);
                const dimmed = activeFocusId && !isFocus && !isNeighbor;
                const showLabel = n.kind !== 'highlight' || isFocus || isNeighbor;
                return h('g', {
                  key: n.id,
                  className: `drw-gnode is-${n.kind}${isFocus ? ' is-focus' : ''}${dimmed ? ' is-dim' : ''}`,
                  transform: `translate(${n.x} ${n.y})`,
                  onPointerDown: (event) => {
                    event.stopPropagation();
                    simRef.current.drag = { nodeId: n.id, startX: event.clientX, startY: event.clientY, moved: false };
                  },
                  onMouseEnter: () => setHoveredId(n.id),
                  onMouseLeave: () => setHoveredId((prev) => (prev === n.id ? '' : prev)),
                }, [
                  n.kind === 'highlight' && n.hasNote && h('circle', { key: 'ring', r: n.r + 3.2, className: 'drw-gnote-ring' }),
                  h('circle', {
                    key: 'c',
                    r: n.r,
                    className: 'drw-gcircle',
                    fill: n.kind === 'highlight' ? n.color : undefined,
                  }),
                  showLabel && h('text', {
                    key: 'lbl',
                    y: n.kind === 'highlight' ? -(n.r + 6) : n.r + 13,
                    textAnchor: 'middle',
                    className: 'drw-glabel',
                  }, n.kind === 'theme' ? `${n.label} (${n.count})` : n.label),
                ]);
              })),
            ]),
          ]),
          hoveredNode && hoveredNode.kind === 'highlight' && !selectedNode && h('div', { key: 'tip', className: 'drw-graph-tip' }, [
            h('strong', { key: 'b' }, `${hoveredNode.data.bookTitle || '未命名'}${hoveredNode.data.chapterTitle ? ` · ${hoveredNode.data.chapterTitle}` : ''}`),
            h('p', { key: 'q' }, `“${String(hoveredNode.data.text || '').slice(0, 110)}”`),
            hoveredNode.data.note && h('p', { key: 'n', className: 'drw-graph-tip-note' }, `笔记：${String(hoveredNode.data.note).slice(0, 90)}`),
          ]),
          selectedNode && h('div', { key: 'insp', className: 'drw-graph-inspector' }, [
            h('div', { key: 'ih', className: 'drw-graph-insp-head' }, [
              h('span', { key: 'tag', className: 'drw-graph-insp-tag' },
                selectedNode.kind === 'theme' ? '主题线索' : selectedNode.kind === 'book' ? '书目节点' : '划线批注'),
              h('button', { key: 'x', type: 'button', className: 'drw-graph-insp-close', onClick: () => setSelectedId('') }, '✕'),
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
              h('div', { key: 'ls', className: 'drw-graph-insp-list' }, (selectedNode.data.items || []).slice(0, 8).map((it) => h('button', {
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
              h('div', { key: 'ls', className: 'drw-graph-insp-list' }, selectedNode.items.slice(0, 8).map((it) => h('button', {
                key: it.highlightId, type: 'button', className: 'drw-theme-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                h('span', { key: 't', className: 'drw-theme-item-quote' }, `“${String(it.text || it.note || '').slice(0, 75)}”`),
                it.note && h('span', { key: 'n', className: 'drw-theme-item-note' }, `笔记：${it.note.slice(0, 50)}`),
              ]))),
            ]),
          ]),
        ]),
        h('div', { key: 'hint', className: 'drw-graph-hint' }, '提示：可拖拽任意节点拉动连线、滚轮缩放、拖拽空白处平移，点击节点查看详情并跳转原文。'),
      ]);
    }
