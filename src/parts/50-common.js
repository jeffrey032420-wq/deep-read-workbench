    /** Open the shelf page, optionally on one of its two tabs. */
    function openShelf(tab) {
      const api = lookup('sidebarRight');
      if (!api) return;
      try {
        api.openTab(PICKER_KIND, { params: { tab: tab || 'read' } });
      } catch (error) {
        console.error('deepread: cannot open shelf', error);
      }
    }

    function openBook(bookId, highlightId) {
      const book = library.get(bookId);
      const api = lookup('sidebarRight');
      if (!book || !api) return;
      const ensureExpanded = () => {
        try {
          const collapsed = typeof document !== 'undefined' && document.querySelector('[data-rightbar-collapsed]');
          const sr = lookup('sidebarRight') || api;
          if (collapsed && sr && sr.toggleExpanded) sr.toggleExpanded();
          else if (sr && sr.isExpanded && !sr.isExpanded() && sr.toggleExpanded) sr.toggleExpanded();
        } catch (error) { /* ignore */ }
      };
      try {
        ensureExpanded();
        api.openResource(storedAddress(book.id, book.name), {
          kind: VIEWER_KIND,
          params: highlightId ? { bookId, highlightId } : { bookId },
        });
        ensureExpanded();
        setTimeout(ensureExpanded, 200);
      } catch (error) {
        console.error('deepread: cannot open book', error);
      }
    }

    function useNearObserver(root) {
      const [observer, setObserver] = useState(null);
      useEffect(() => {
        if (!root) {
          setObserver(null);
          return undefined;
        }
        const callbacks = new Map();
        const io = new IntersectionObserver((entries) => {
          for (const entry of entries) {
            const callback = callbacks.get(entry.target);
            if (callback) callback(entry.isIntersecting);
          }
        }, { root, rootMargin: '900px 0px' });
        setObserver({
          watch(node, callback) { callbacks.set(node, callback); io.observe(node); },
          unwatch(node) { callbacks.delete(node); io.unobserve(node); },
        });
        return () => io.disconnect();
      }, [root]);
      return observer;
    }

    function useStoredFile(book, reloadKey, parse, t) {
      const [state, setState] = useState({ phase: 'loading', message: '' });
      const [data, setData] = useState(null);
      useEffect(() => {
        if (!book) {
          setState({ phase: 'error', message: tr('viewer.failedText') });
          return undefined;
        }
        let cancelled = false;
        setState({ phase: 'loading', message: '' });
        setData(null);
        (async () => {
          const stored = await library.bytes(book.id);
          if (cancelled) return;
          if (!stored) throw new Error(tr('history.missing'));
          const parsed = await parse(stored, book);
          if (cancelled) return;
          setData(parsed);
          setState({ phase: 'ready', message: '' });
        })().catch((error) => {
          if (!cancelled) setState({ phase: 'error', message: describe(error, tr('viewer.failedText')) });
        });
        return () => { cancelled = true; };
      }, [book && book.id, reloadKey]);
      return [state, data];
    }

    function DataTable(props) {
      const { rows } = props;
      return h('table', { className: 'drw-table' }, [
        rows.length > 0 && h('thead', { key: 'h' }, h('tr', null, rows[0].map((cell, index) => h('th', { key: index }, cell)))),
        h('tbody', { key: 'b' }, rows.slice(1).map((row, r) => h('tr', { key: r }, row.map((cell, index) => h('td', { key: index }, cell))))),
      ]);
    }

    /** Shared viewer chrome: shelf button, title, progress, actions, reload and a status/error body. */
    function ImmersiveSplitter() {
      const onPointerDown = (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const move = (next) => setImmersiveChatWidth(window.innerWidth - next.clientX);
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      };
      return h('div', {
        className: 'drw-immersive-splitter', role: 'separator', 'aria-orientation': 'vertical',
        'aria-label': tr('immersive.resize'), title: tr('immersive.resize'),
        onPointerDown, onDoubleClick: () => setImmersiveChatWidth(460),
      });
    }

    function ImmersiveEdge() {
      const onPointerDown = (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        toggleImmersiveChat(true);
        const startX = event.clientX;
        const startWidth = 460;
        setImmersiveChatWidth(startWidth);
        const move = (next) => setImmersiveChatWidth(startWidth + (startX - next.clientX));
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      };
      return h('div', {
        className: 'drw-immersive-edge', role: 'separator', 'aria-orientation': 'vertical',
        'aria-label': tr('immersive.pull'), title: tr('immersive.pull'), onPointerDown,
      });
    }

    function ImmersiveTopDock() {
      const go = (mode) => {
        exitImmersive();
        fullShelf.show(mode);
      };
      return h('div', { className: 'drw-imm-top-zone' },
        h('div', { className: 'drw-imm-top-pill' }, [
          h('button', { key: 'shelf', type: 'button', onClick: () => go('library') }, h(Icon, { key: 'i', name: 'library', size: 13 }), '书架'),
          h('button', { key: 'marks', type: 'button', onClick: () => go('marks') }, h(Icon, { key: 'i', name: 'highlighter', size: 13 }), '标记'),
          h('button', { key: 'note', type: 'button', onClick: () => go('note') }, h(Icon, { key: 'i', name: 'fileText', size: 13 }), 'Note'),
          h('button', { key: 'chat', type: 'button', onClick: () => toggleImmersiveChat() }, h(Icon, { key: 'i', name: 'message', size: 13 }), '聊天'),
          h('span', { key: 'msep', style: { width: '1px', height: '14px', background: 'var(--dsw-alias-border-l2)', margin: '0 2px' } }),
          h(MusicPill, { key: 'music', compact: true }),
          h('button', { key: 'exit', type: 'button', 'data-tone': 'danger', onClick: exitImmersive }, h(Icon, { key: 'i', name: 'x', size: 13 }), '退出'),
        ])
      );
    }

    function ImmersiveChatButton() {
      const [open, setOpen] = useState(() => typeof document !== 'undefined' && document.documentElement && document.documentElement.getAttribute('data-drw-imm-chat') === 'open');
      useEffect(() => {
        const sync = () => setOpen(!!(document.documentElement && document.documentElement.getAttribute('data-drw-imm-chat') === 'open'));
        window.addEventListener('drw-immersive-chat', sync);
        return () => window.removeEventListener('drw-immersive-chat', sync);
      }, []);
      return h('button', {
        type: 'button', className: 'drw-immersive-chat', 'data-open': open,
        title: tr(open ? 'immersive.chatOpen' : 'immersive.chatHint'),
        onClick: () => toggleImmersiveChat(),
      }, h(Icon, { key: 'i', name: 'message', size: 13 }), tr(open ? 'immersive.chatOpen' : 'immersive.chat'));
    }

    /** The reader's margin rail: this chapter's highlights and notes, one click away. */
    function NotesRail(props) {
      const { book, onClose } = props;
      const [scope, setScope] = useState('chapter');
      const [hidden, setHidden] = useState({});
      const [, bumpAi] = useState(0);
      useEffect(() => {
        aiInsights.loadBook(book.id);
        return aiInsights.subscribe(() => bumpAi((v) => v + 1));
      }, [book.id]);
      const current = Math.max(0, book.currentChapterIndex || 0);
      const all = (book.highlights || []).slice().sort((left, right) => (right.createdAt || 0) - (left.createdAt || 0));
      const list = all
        .filter((highlight) => scope === 'all' || (highlight.chapterIndex || 0) === current)
        .filter((highlight) => !hidden[highlight.color]);
      const jumpTo = (highlight) => {
        const controller = runtime.controllers.get(book.id);
        if (controller && controller.jumpTo) controller.jumpTo(highlight);
        else if (controller && controller.openEditor) controller.openEditor(highlight);
        else if (runtime.overlay) runtime.overlay.openEditor(book, highlight);
      };
      const edit = (highlight) => {
        if (runtime.overlay) runtime.overlay.openEditor(book, highlight);
      };
      const pendingCount = all.filter((item) => aiInsights.needsBackfill(item, aiInsights.get(book.id, item.id))).length;
      return h('aside', { className: 'drw-rail', 'aria-label': tr('rail.title') }, [
        h('div', { key: 'head', className: 'drw-rail-head' }, [
          h('span', { key: 't', className: 'drw-rail-title' }, [h(Icon, { key: 'i', name: 'highlighter', size: 14 }), tr('rail.title')]),
          pendingCount > 0 && h('button', {
            key: 'aiall',
            type: 'button',
            className: 'drw-chip',
            style: { marginLeft: 'auto', fontSize: 10.5, padding: '2px 7px' },
            title: '为本书尚未分析的划线补全 AI 解答、关联并同步至 Obsidian',
            onClick: () => aiInsights.processPending(book),
          }, '✨ 补全 (' + pendingCount + ')'),
          h('span', { key: 'n', className: 'drw-rail-count', style: pendingCount > 0 ? { marginLeft: 4 } : undefined }, tr('rail.count', { count: list.length })),
          h(IconButton, { key: 'x', label: tr('rail.close'), onClick: onClose }, h(Icon, { name: 'x' })),
        ]),
        h('div', { key: 'tabs', className: 'drw-rail-tabs', role: 'tablist' }, [
          h('button', { key: 'c', type: 'button', role: 'tab', 'aria-selected': scope === 'chapter', onClick: () => setScope('chapter') }, tr('rail.chapter')),
          h('button', { key: 'a', type: 'button', role: 'tab', 'aria-selected': scope === 'all', onClick: () => setScope('all') }, tr('rail.all')),
        ]),
        h('div', { key: 'colors', className: 'drw-rail-colors', role: 'group', 'aria-label': tr('rail.filter') }, COLOR_ORDER.map((color) => h('button', {
          key: color, type: 'button', className: 'drw-rail-color', 'data-color': color,
          'aria-pressed': !hidden[color], title: tr(COLOR_LABEL_KEY[color] || 'color.amber'),
          style: { '--drw-tone': highlightTone({ color }).fill },
          onClick: () => setHidden((value) => ({ ...value, [color]: !value[color] })),
        }))),
        h('div', { key: 'list', className: 'drw-rail-list' }, list.length === 0
          ? h('div', { key: 'empty', className: 'drw-rail-empty' }, tr(scope === 'chapter' ? 'rail.empty' : 'rail.allEmpty'))
          : list.map((highlight) => {
            const allowAi = aiInsights.shouldHaveAi(highlight);
            const ai = allowAi ? aiInsights.get(book.id, highlight.id) : undefined;
            return h('div', {
              key: highlight.id, className: 'drw-rail-card', role: 'button', tabIndex: 0,
              'data-color': highlight.color, style: { '--drw-tone': highlightTone(highlight).fill },
              title: highlight.note || highlight.text || tr('chapter.untitled'),
              onClick: () => jumpTo(highlight),
              onKeyDown: (event) => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); jumpTo(highlight); }
              },
            }, [
              h('span', { key: 'q', className: 'drw-rail-quote' }, highlight.text || highlight.note || tr('chapter.untitled')),
              highlight.note && h('span', { key: 'n', className: 'drw-rail-note' }, highlight.note),
              ai && ai.status === 'processing' && h('span', { key: 'aip', className: 'drw-ai-badge' }, '✨ AI 后台分析与同步中…'),
              ai && ai.answer && h('div', { key: 'aia', className: 'drw-ai-box' }, [
                h('strong', { key: 't' }, '✨ AI 解答：'),
                h('span', { key: 'c' }, ai.answer),
              ]),
              ai && Array.isArray(ai.links) && ai.links.length > 0 && h('div', { key: 'ail', className: 'drw-ai-links' }, ai.links.map((lk, idx) => h('div', { key: idx }, '🔗 ' + lk.target + '（' + lk.relation + '）：' + lk.reason))),
              h('span', { key: 'm', className: 'drw-rail-meta' }, [
                h('span', { key: 'c', className: 'drw-rail-where' }, chapterLabel(highlight)),
                highlight.note && h(Icon, { key: 'n', name: 'note', size: 10 }),
                h('span', { key: 'k', className: 'drw-rail-color-label' }, tr(COLOR_LABEL_KEY[highlight.color] || 'color.amber')),
                ai && ai.obsidianSynced && h('span', { key: 'ob', className: 'drw-ai-ob', title: '已增量同步至 Obsidian Vault' }, 'OB ✓'),
                h('button', {
                  key: 'e', type: 'button', className: 'drw-rail-edit', title: tr('rail.edit'), 'aria-label': tr('rail.edit'),
                  onClick: (event) => { event.stopPropagation(); edit(highlight); },
                }, h(Icon, { name: 'edit', size: 12 })),
              ]),
            ]);
          })),
      ]);
    }

    function SoloChatButton() {
      const [solo, setSolo] = useState(() => soloReaderActive());
      useEffect(() => {
        const sync = () => setSolo(soloReaderActive());
        window.addEventListener('drw-solo-reader', sync);
        return () => window.removeEventListener('drw-solo-reader', sync);
      }, []);
      return h(IconButton, {
        key: 'solo-chat',
        label: tr(solo ? 'immersive.chat' : 'immersive.chatOpen'),
        active: !solo,
        onClick: () => setSoloReader(!solo),
      }, h(Icon, { name: 'message' }));
    }

    function ReaderSettingsPopover(props) {
      const { book, settings, onReload, onClose } = props;
      useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [onClose]);
      const zoom = settings && settings.zoom;
      const notesToggle = settings && settings.notesToggle;
      return h('div', {
        className: 'drw-settings-pop',
        role: 'dialog',
        'aria-label': '阅读设置',
        onClick: (event) => event.stopPropagation(),
      }, [
        settings && settings.onMode && h('div', { key: 'mode', className: 'drw-settings-row' }, [
          h('span', { key: 'l', className: 'drw-settings-label' }, '翻页模式'),
          h('div', { key: 'c', className: 'drw-mode', role: 'group', 'aria-label': tr('viewer.mode') }, [
            h('button', { key: 's', type: 'button', 'aria-pressed': settings.mode === 'scroll', onClick: () => settings.onMode('scroll') },
              h(Icon, { name: 'scroll', size: 13 }), tr('mode.scroll')),
            h('button', { key: 'p', type: 'button', 'aria-pressed': settings.mode === 'paged', onClick: () => settings.onMode('paged') },
              h(Icon, { name: 'columns', size: 13 }), tr('mode.paged')),
          ]),
        ]),
        book && (!settings || settings.font !== false) && h('div', { key: 'font', className: 'drw-settings-row' }, [
          h('span', { key: 'l', className: 'drw-settings-label' }, '阅读字体'),
          h(FontSelect, { key: 'f', book }),
        ]),
        zoom && h('div', { key: 'zoom', className: 'drw-settings-row' }, [
          h('span', { key: 'l', className: 'drw-settings-label' }, '字号缩放'),
          h('div', { key: 'c', className: 'drw-settings-ctrl' }, [
            h(IconButton, { key: 'o', disabled: zoom.outDisabled, label: tr('viewer.zoomOut'), onClick: zoom.onOut }, h(Icon, { name: 'minus' })),
            h('span', { key: 'v', className: 'drw-status', style: { minWidth: 38, justifyContent: 'center' } }, zoom.value),
            h(IconButton, { key: 'i', disabled: zoom.inDisabled, label: tr('viewer.zoomIn'), onClick: zoom.onIn }, h(Icon, { name: 'plus' })),
            zoom.onFit && h(IconButton, { key: 'f', disabled: zoom.fitDisabled, label: tr('viewer.fit'), onClick: zoom.onFit }, h(Icon, { name: 'fit' })),
          ]),
        ]),
        h('div', { key: 'skin', className: 'drw-settings-row' }, [
          h('span', { key: 'l', className: 'drw-settings-label' }, '阅读主题'),
          h(SkinCycleButton, { key: 'sk' }),
        ]),
        notesToggle && h('button', {
          key: 'notes',
          type: 'button',
          className: 'drw-settings-act' + (notesToggle.active ? ' is-active' : ''),
          onClick: notesToggle.onClick,
        }, [h(Icon, { key: 'i', name: 'note', size: 13 }), notesToggle.label]),
        onReload && h('button', {
          key: 'reload',
          type: 'button',
          className: 'drw-settings-act',
          onClick: () => { onClose(); onReload(); },
        }, [h(Icon, { key: 'i', name: 'refresh', size: 13 }), tr('viewer.reload')]),
      ]);
    }

    function ReadingProgressBar(props) {
      const { book } = props;
      const trackRef = useRef(null);
      const [dragRatio, setDragRatio] = useState(null);
      if (!book || book.kind === 'sheet' || book.kind === 'table') return null;

      const total = Math.max(1, book.totalChapters || 1);
      const currentRatio = book.kind === 'pdf'
        ? clamp(((book.page || 1) - 1) / Math.max(1, total - 1), 0, 1)
        : book.kind === 'epub'
          ? (total > 1 ? clamp((book.currentChapterIndex || 0) / (total - 1), 0, 1) : clamp((book.percent || 0) / 100, 0, 1))
          : clamp((book.percent || 0) / 100, 0, 1);
      const displayRatio = dragRatio !== null ? dragRatio : (book.percent !== undefined ? clamp(book.percent / 100, 0, 1) : currentRatio);
      const pct = Math.round(displayRatio * 100);

      const whereText = (() => {
        if (book.kind === 'pdf') return `第 ${book.page || 1} / ${total} 页`;
        if (book.kind === 'epub') {
          const cur = Math.min(total, (book.currentChapterIndex || 0) + 1);
          const title = book.chapterTitle ? ` · ${book.chapterTitle}` : '';
          return `第 ${cur} / ${total} 章${title}`;
        }
        return book.title || book.name || '阅读进度';
      })();

      const previewLabel = (ratio) => {
        if (book.kind === 'pdf') {
          const p = clamp(Math.round(1 + ratio * Math.max(0, total - 1)), 1, total);
          return `跳至 第 ${p} / ${total} 页`;
        }
        if (book.kind === 'epub') {
          const c = clamp(Math.round(1 + ratio * Math.max(0, total - 1)), 1, total);
          return `跳至 第 ${c} / ${total} 章`;
        }
        return `跳至 ${Math.round(ratio * 100)}%`;
      };

      const ratioFromClientX = (clientX) => {
        const el = trackRef.current;
        if (!el) return 0;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0) return 0;
        return clamp((clientX - rect.left) / rect.width, 0, 1);
      };

      const onPointerDown = (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        const initial = ratioFromClientX(event.clientX);
        setDragRatio(initial);
        const onMove = (moveEvent) => setDragRatio(ratioFromClientX(moveEvent.clientX));
        const onUp = (upEvent) => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          const finalRatio = ratioFromClientX(upEvent.clientX);
          setDragRatio(null);
          const ctrl = runtime.controllers.get(book.id);
          if (ctrl && typeof ctrl.seek === 'function') ctrl.seek(finalRatio);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      };

      return h('div', { className: 'drw-reader-progress', role: 'group', 'aria-label': '阅读进度条' }, [
        h('span', { key: 'w', className: 'drw-rprog-where', title: whereText }, whereText),
        h('div', {
          key: 't',
          ref: trackRef,
          className: 'drw-rprog-track-wrap' + (dragRatio !== null ? ' is-dragging' : ''),
          role: 'slider',
          tabIndex: 0,
          'aria-label': '拖动调整阅读进度',
          'aria-valuemin': 0,
          'aria-valuemax': 100,
          'aria-valuenow': pct,
          onPointerDown,
          onKeyDown: (event) => {
            const step = book.kind === 'text' ? 0.05 : (1 / Math.max(1, total - 1));
            const ctrl = runtime.controllers.get(book.id);
            if (!ctrl || typeof ctrl.seek !== 'function') return;
            if (event.key === 'ArrowRight') { event.preventDefault(); ctrl.seek(clamp(currentRatio + step, 0, 1)); }
            else if (event.key === 'ArrowLeft') { event.preventDefault(); ctrl.seek(clamp(currentRatio - step, 0, 1)); }
          },
        }, [
          dragRatio !== null && h('span', { key: 'tip', className: 'drw-rprog-tip', style: { left: pct + '%' } }, previewLabel(dragRatio)),
          h('div', { key: 'bar', className: 'drw-rprog-track' }, [
            h('div', { key: 'fill', className: 'drw-rprog-fill', style: { width: pct + '%' } }),
          ]),
          h('span', { key: 'thumb', className: 'drw-rprog-thumb', style: { left: pct + '%' } }),
        ]),
        h('span', { key: 'p', className: 'drw-rprog-pct' }, pct + '%'),
      ]);
    }

    function ViewerFrame(props) {
      const { book, state, ready, actions, settings, children, below, overlay, notePanel, loadingKey, scrollClass, scrollProps, status } = props;
      const skin = useSkin();
      const [railOpen, setRailOpen] = useState(false);
      const [settingsOpen, setSettingsOpen] = useState(false);
      const hasNotes = !!(book && (book.highlights || []).some((highlight) => highlight.note && highlight.note.trim()));
      useEffect(() => () => {
        if (immersiveActive()) exitImmersive();
        setSoloReader(false);
      }, []);
      let body;
      if (state.phase === 'error') {
        body = h('div', { key: 'body', className: 'drw-center', role: 'alert' }, [
          h('div', { key: 'm' }, state.message),
          h('button', { key: 'b', type: 'button', className: 'drw-btn', onClick: props.onReload }, tr('viewer.retry')),
        ]);
      } else if (state.phase === 'loading' || !ready) {
        body = h('div', { key: 'body', className: 'drw-center' }, h('span', { className: 'drw-spinner' }, tr(loadingKey || 'viewer.loadingText')));
      } else {
        body = h('div', { key: 'body', className: scrollClass || 'drw-pdf-scroll', ...(scrollProps || {}) }, children);
      }
      return h('div', { className: 'drw-viewer', 'data-drw-reader': true, 'data-drw-book': book ? book.id : undefined, 'data-drw-skin': skin === 'auto' ? undefined : skin, 'data-drw-note-panel': notePanel ? 'open' : undefined }, [
        h('style', { key: 'css' }, CSS),
        h('div', { key: 'bar', className: 'drw-toolbar' }, [
          h(IconButton, { key: 'back', label: tr('viewer.backToShelf'), onClick: () => openShelf('read') }, h(Icon, { name: 'arrowLeft' })),
          h('span', { key: 'n', className: 'drw-toolbar-name', title: book ? book.name : '' }, book ? book.title || book.name : ''),
          (status || (book && book.percent !== undefined)) && h('span', { key: 'st', className: 'drw-status' }, status || (book.percent + '%')),
          h('span', { key: 'grow', style: { flex: '1 1 0' } }),
          h(LaneSwitcher, { key: 'lanes', compact: true }),
          h('span', { key: 'sep1', className: 'drw-toolbar-sep' }),
          h(MusicPill, { key: 'music' }),
          actions,
          h(IconButton, { key: 'rail', className: hasNotes ? 'drw-has-note' : undefined, label: tr('rail.open'), active: railOpen, onClick: () => setRailOpen((value) => !value) }, h(Icon, { name: 'highlighter' })),
          h('button', {
            key: 'aa',
            type: 'button',
            className: 'drw-settings-btn' + (settingsOpen ? ' is-active' : ''),
            title: '排版与阅读设置',
            'aria-label': '排版与阅读设置',
            'aria-expanded': settingsOpen,
            onClick: () => setSettingsOpen((v) => !v),
          }, 'Aa'),
          h(SpoilerSwitch, { key: 'sp', compact: true }),
          h(SoloChatButton, { key: 'solo-chat' }),
          h(IconButton, { key: 'imm', label: tr('immersive.hint'), onClick: enterImmersive }, h(Icon, { name: 'maximize' })),
        ]),
        state.phase === 'ready' && ready ? below : null,
        h('div', { key: 'stage-wrap', className: 'drw-stage-wrap' }, [
          body,
          overlay || null,
          settingsOpen && h(ReaderSettingsPopover, {
            key: 'settings-pop',
            book,
            settings,
            onReload: props.onReload,
            onClose: () => setSettingsOpen(false),
          }),
          book && railOpen ? h(NotesRail, { key: 'rail', book, onClose: () => setRailOpen(false) }) : null,
        ]),
        state.phase === 'ready' && ready && book ? h(ReadingProgressBar, { key: 'rprog', book }) : null,
        h('button', {
          key: 'exit-immersive', type: 'button', className: 'drw-immersive-exit',
          title: tr('immersive.exit'), onClick: exitImmersive,
        }, h(Icon, { key: 'i', name: 'x', size: 13 }), tr('immersive.exit')),
        h(ImmersiveTopDock, { key: 'immersive-top-dock' }),
        h(MusicPopover, { key: 'music-popover' }),
        h(ImmersiveChatButton, { key: 'immersive-chat' }),
        h(ImmersiveSplitter, { key: 'immersive-splitter' }),
        h(ImmersiveEdge, { key: 'immersive-edge' }),
      ]);
    }

    function FontSelect(props) {
      const { book } = props;
      const current = normalizeFontFamily(book.fontFamily);
      return h('label', { className: 'drw-font-select', title: tr('font.title') }, [
        h('span', { key: 'g', className: 'drw-font-glyph' }, '字'),
        h('select', {
          key: 's', value: current, 'aria-label': tr('font.title'),
          onChange: (event) => library.patch(book.id, { fontFamily: normalizeFontFamily(event.target.value) }),
        }, FONT_OPTIONS.map((option) => h('option', { key: option.id, value: option.id, style: { fontFamily: option.css } }, tr(option.labelKey)))),
      ]);
    }

    function ReadingToolbar(props) {
      const { book, mode, onMode, percent, extra, onNotes } = props;
      return [
        props.font !== false && h(FontSelect, { key: 'font', book }),
        h('span', { key: 'zip', className: 'drw-status' }, (book && book.percent !== undefined ? book.percent : percent) + '%'),
        h('div', { key: 'mode', className: 'drw-mode', role: 'group', 'aria-label': tr('viewer.mode') }, [
          h('button', { key: 's', type: 'button', 'aria-pressed': mode === 'scroll', title: tr('viewer.mode.scrollHint'), onClick: () => onMode('scroll') },
            h(Icon, { name: 'scroll', size: 13 }), h('span', { key: 'l', className: 'drw-mode-label' }, tr('mode.scroll'))),
          h('button', { key: 'p', type: 'button', 'aria-pressed': mode === 'paged', title: tr('viewer.mode.pagedHint'), onClick: () => onMode('paged') },
            h(Icon, { name: 'columns', size: 13 }), h('span', { key: 'l', className: 'drw-mode-label' }, tr('mode.paged'))),
        ]),
        extra,
        onNotes && h(IconButton, { key: 'notes', label: tr('viewer.notes'), onClick: onNotes }, h(Icon, { name: 'highlighter' })),
      ];
    }

    function TextProgress(props) {
      const { book, onProgress } = props;
      const ref = useRef(null);
      const frame = useRef(0);
      useEffect(() => {
        const node = ref.current;
        if (!node) return undefined;
        const update = () => {
          const max = node.scrollHeight - node.clientHeight;
          const ratio = max > 0 ? clamp(node.scrollTop / max, 0, 1) : 0;
          const percent = Math.round(ratio * 100);
          if (percent !== book.percent) onProgress({ percent, scrollRatio: ratio });
        };
        const onScroll = () => {
          cancelAnimationFrame(frame.current);
          frame.current = requestAnimationFrame(update);
        };
        node.addEventListener('scroll', onScroll, { passive: true });
        update();
        return () => { node.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame.current); };
      }, [book.id, book.percent]);
      return ref;
    }

    /** Plain text, Markdown and CSV; the text stays natively selectable. */
    function TextViewer(props) {
      const { book, onUnlock } = props;
      const [rendered, setRendered] = useState(true);
      const [reloadKey, setReloadKey] = useState(0);
      const isMarkdown = extensionOf(book.name) === 'md';
      const showRendered = isMarkdown && rendered;
      const [state, content] = useStoredFile(book, reloadKey, async (stored) => {
        const full = decodeText(stored).replace(/^\uFEFF/, '');
        if (book.kind === 'table') {
          return { rows: parseDelimited(full, TABLE_EXTENSIONS[extensionOf(book.name)] || ',', MAX_TABLE_ROWS) };
        }
        const truncated = full.length > MAX_TEXT_CHARS;
        const text = truncated ? full.slice(0, MAX_TEXT_CHARS) : full;
        if (!isMarkdown) return { text, truncated };
        const { renderMarkdown } = await loadChunk('./client.markdown.js');
        return { text, truncated, html: renderMarkdown(text) };
      }, tr);
      const scrollRef = TextProgress({ book, onProgress: (patch) => commitProgress(book, patch) });
      const lastSent = useRef(0);

      useEffect(() => {
        if (!content) return;
        if (book.kind === 'table') return;
        library.patch(book.id, { totalChapters: 1, currentChapterIndex: 0, chapterTitle: book.title });
        const percent = clamp(book.percent || 0, 0, 100);
        const cut = Math.floor((content.text || '').length * percent / 100);
        if (cut <= lastSent.current + 1200 && percent < 100) return;
        lastSent.current = cut;
        if (cut > 0) {
          const prefix = content.text.slice(0, cut);
          publishUnlocked(book, [{ index: 0, title: book.title, text: prefix }]);
          if (onUnlock) onUnlock([{ index: 0, title: book.title, text: prefix }]);
        }
      }, [content, book.percent]);

      useEffect(() => {
        const controller = {
          bookId: book.id,
          isVisible: () => true,
          getSelection() {
            const sel = window.getSelection();
            if (!sel || sel.isCollapsed) return null;
            const node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
            if (!node || !node.closest || !node.closest('[data-drw-reader]')) return null;
            const text = sel.toString().trim();
            if (!text) return null;
            return { text, chapterIndex: 0, chapterTitle: book.title, page: 1, kind: 'text' };
          },
          async createHighlight(color, note, selection) {
            const highlight = makeHighlight({
              bookId: book.id, color, note: note || '', text: selection.text, kind: 'text',
              chapterIndex: 0, chapterTitle: book.title, page: 1,
            });
            addHighlight(book.id, highlight);
            return highlight;
          },
          jumpTo() {},
          seek(ratio) {
            const node = scrollRef.current;
            if (!node) return;
            const max = Math.max(0, node.scrollHeight - node.clientHeight);
            node.scrollTop = clamp(ratio, 0, 1) * max;
          },
          openEditor(highlight) { if (runtime.overlay) runtime.overlay.openEditor(book, highlight); },
        };
        runtime.controllers.set(book.id, controller);
        return () => { runtime.controllers.delete(book.id); };
      }, [book.id]);

      const rows = content && content.rows ? content.rows.rows : [];
      const truncated = content && content.rows ? content.rows.truncated : content && content.truncated;
      const fontStyle = { fontFamily: fontFamilyCss(book.fontFamily) };
      return h(ViewerFrame, {
        book, state, ready: !!content,
        status: content ? (book.kind === 'table' ? tr('viewer.rows', { count: rows.length }) : tr('viewer.chars', { count: (content.text || '').length })) : '',
        onReload: () => setReloadKey((n) => n + 1),
        settings: { font: book.kind !== 'table' },
        actions: [
          isMarkdown && h(IconButton, {
            key: 'v', disabled: !content, label: tr(rendered ? 'viewer.showSource' : 'viewer.showRendered'),
            active: rendered, onClick: () => setRendered((value) => !value),
          }, h(Icon, { name: rendered ? 'eye' : 'eyeOff' })),
        ],
        scrollClass: 'drw-pdf-scroll',
        scrollProps: { ref: scrollRef },
      }, content && [
        book.kind === 'table'
          ? h(DataTable, { key: 'tbl', rows })
          : showRendered
            ? h('div', { key: 'md', className: 'drw-md', style: fontStyle, dangerouslySetInnerHTML: { __html: content.html } })
            : h('pre', { key: 'pre', className: 'drw-text', style: fontStyle }, content.text),
        truncated && h('div', { key: 'note', className: 'drw-state' }, tr(book.kind === 'table' ? 'viewer.truncatedRows' : 'viewer.truncatedText')),
      ]);
    }

    /** Excel workbooks (xlsx, xls): one table per sheet, switched with tabs. */
    function SheetViewer(props) {
      const { book } = props;
      const [reloadKey, setReloadKey] = useState(0);
      const [active, setActive] = useState(0);
      const [state, workbook] = useStoredFile(book, reloadKey, async (stored) => {
        const XLSX = await loadChunk('./client.xlsx.js');
        const parsed = XLSX.read(new Uint8Array(stored), { type: 'array', sheetRows: MAX_TABLE_ROWS + 1 });
        return { XLSX, book: parsed };
      }, tr);
      useEffect(() => setActive(0), [book.id]);

      const sheet = useMemo(() => {
        if (!workbook) return null;
        const { XLSX, book: parsed } = workbook;
        const name = parsed.SheetNames[active];
        const ws = name === undefined ? undefined : parsed.Sheets[name];
        if (!ws) return { rows: [], truncated: false };
        const all = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '', blankrows: true });
        const full = ws['!fullref'] ? XLSX.utils.decode_range(ws['!fullref']) : undefined;
        const rows = all.slice(0, MAX_TABLE_ROWS).map((row) => row.slice(0, MAX_TABLE_COLS));
        const wide = all.some((row) => row.length > MAX_TABLE_COLS);
        return { rows, truncated: all.length > MAX_TABLE_ROWS || (full ? full.e.r + 1 > MAX_TABLE_ROWS : false) || wide };
      }, [workbook, active]);

      const names = workbook ? workbook.book.SheetNames : [];
      const tabs = names.length > 1
        ? h('div', { key: 'tabs', className: 'drw-tabs', role: 'tablist' }, names.map((sheetName, index) => h('button', {
          key: index, type: 'button', role: 'tab', className: 'drw-tab', 'aria-selected': index === active, title: sheetName,
          onClick: () => setActive(index),
        }, sheetName)))
        : null;
      return h(ViewerFrame, {
        book, state, ready: !!sheet, below: tabs,
        status: sheet ? tr('viewer.rows', { count: sheet.rows.length }) : '',
        onReload: () => setReloadKey((n) => n + 1),
        actions: null,
      }, sheet && [
        sheet.rows.length === 0
          ? h('div', { key: 'empty', className: 'drw-state' }, tr('viewer.emptySheet'))
          : h(DataTable, { key: 'tbl', rows: sheet.rows }),
        sheet.truncated && h('div', { key: 'note', className: 'drw-state' }, tr('viewer.truncatedRows')),
      ]);
    }
