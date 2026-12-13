    const ensuredLaneTitles = new Set();
    /** Pin a lane Session's title once it exists, without overwriting a user rename. */
    async function ensureLaneTitle(sessionId, title) {
      if (!sessionId || ensuredLaneTitles.has(sessionId)) return;
      const sessionsApi = lookup('sessions');
      if (!sessionsApi) return;
      const snapshot = sessionsApi.list && sessionsApi.list.getSnapshot ? sessionsApi.list.getSnapshot() : undefined;
      const current = snapshot && snapshot.byId && snapshot.byId[sessionId] ? snapshot.byId[sessionId].title : undefined;
      const knownTitles = [...LANES.flatMap((lane) => [lane.title, lane.sessionTitle]), '开卷'];
      if (current && current !== 'New session' && current !== 'Untitled' && !knownTitles.includes(current)) return;
      if (current === title) return;
      ensuredLaneTitles.add(sessionId);
      try {
        await sessionsApi.using(sessionId, { source: 'controllerOperation' }, (reference) => reference.session.rename(title));
      } catch (error) {
        ensuredLaneTitles.delete(sessionId);
      }
    }

    /** A compact identity strip above the composer for a dedicated lane Session. */
    function LaneBanner(props) {
      const [, bump] = useState(0);
      useEffect(() => laneEvents.subscribe(() => bump((value) => value + 1)), []);
      const role = laneForSession(props.sessionId);
      const lane = role ? LANES.find((entry) => entry.id === role) : undefined;
      if (!lane) return null;
      return h(React.Fragment, null, [
        h('style', { key: 'css' }, CSS),
        h('div', { key: 'b', className: 'drw-lane-banner', 'data-role': lane.id }, [
          h('span', { key: 'i', className: 'drw-lane-banner-icon' }, h(Icon, { name: lane.icon, size: 14 })),
          h('span', { key: 't', className: 'drw-lane-banner-text' }, [
            h('strong', { key: 'n' }, lane.sessionTitle || lane.title),
            h('span', { key: 'd' }, tr(lane.descKey)),
          ]),
          h('span', { key: 'c', className: 'drw-lane-banner-chip' }, tr('workspace.independent')),
          h('button', { key: 's', type: 'button', onClick: () => launcher.show() }, tr('workspace.switch')),
        ]),
      ]);
    }

    /** A small lane identity chip in the conversation header. */
    function LaneHeaderChip(props) {
      const [, bump] = useState(0);
      useEffect(() => laneEvents.subscribe(() => bump((value) => value + 1)), []);
      const role = laneForSession(props.sessionId);
      const lane = role ? LANES.find((entry) => entry.id === role) : undefined;
      if (!lane) return null;
      return h(React.Fragment, null, [
        h('style', { key: 'css' }, CSS),
        h('button', {
          key: 'b', type: 'button', className: 'drw-lane-chip', title: tr(lane.descKey),
          onClick: () => launcher.show(),
        }, h(Icon, { key: 'i', name: lane.icon, size: 12 }), h('span', { key: 't' }, lane.sessionTitle || lane.title), h('span', { key: 'c' }, tr('workspace.independent'))),
      ]);
    }

    const renamedWorkspaces = new Set();
    /** Give the shipped default Workspace a reading-workbench name once. */
    function renameWorkspaceIfDefault(workspaceId, view) {
      if (!workspaceId || !view || renamedWorkspaces.has(workspaceId)) return;
      const title = String(view.title || '').trim();
      if (!/^(默认工作区|default workspace|default-workspace|default)$/i.test(title)) return;
      const api = lookup('workspaces');
      if (!api || typeof api.rename !== 'function') return;
      renamedWorkspaces.add(workspaceId);
      api.rename(workspaceId, '深度阅读工作台').catch((error) => {
        renamedWorkspaces.delete(workspaceId);
        console.warn('deepread: cannot rename workspace', error);
      });
    }

    async function activateLaneAction(lane, workspaceId) {
      if (lane.id === 'marks') {
        const prev = activeBook();
        if (immersiveActive()) exitImmersive();
        setSoloReader(false);
        fullShelf.show('marks', prev ? prev.id : fullShelf.returnBookId);
        await syncLaneRoles();
        await openLane(lane, workspaceId);
        return;
      }
      if (lane.id === 'note') {
        const prev = activeBook();
        if (immersiveActive()) exitImmersive();
        setSoloReader(false);
        fullShelf.show('note', prev ? prev.id : fullShelf.returnBookId);
        await syncLaneRoles();
        await openLane(lane, workspaceId);
        return;
      }
      fullShelf.hide();
      if (lane.id === 'tech') {
        if (immersiveActive()) exitImmersive();
        setSoloReader(false);
        const sr = lookup('sidebarRight');
        if (sr && sr.isExpanded && sr.isExpanded()) sr.toggleExpanded();
      }
      await syncLaneRoles();
      await openLane(lane, workspaceId);
      if (lane.id === 'reader') {
        setSoloReader(true);
        await library.load();
        const topBook = library.sorted()[0];
        if (topBook) {
          openBook(topBook.id);
          requestAnimationFrame(() => { if (!immersiveActive()) enterImmersive(); });
        } else {
          fullShelf.show('library');
        }
      }
    }

    /** Four-lane segmented switch for the reader's top bar. */
    function LaneSwitcher(props) {
      const compact = !!(props && props.compact);
      const [, bump] = useState(0);
      useEffect(() => laneEvents.subscribe(() => bump((value) => value + 1)), []);
      const current = laneForSession(bridge.sessionId);
      const [busy, setBusy] = useState(false);
      const switchTo = async (lane) => {
        if (busy) return;
        setBusy(true);
        try {
          await activateLaneAction(lane);
        } catch (error) {
          if (runtime.overlay) runtime.overlay.toast(`${tr('workspace.failed')}: ${describe(error, '')}`, 'error');
        } finally {
          setBusy(false);
        }
      };
      return h('div', { className: 'drw-lanes', role: 'tablist', 'aria-label': tr('workspace.title'), 'data-compact': compact || undefined }, [
        h('button', {
          key: 'shelf', type: 'button', role: 'tab', 'aria-selected': false, 'data-lane': 'shelf',
          title: tr('shelf.entry'), onClick: () => fullShelf.show(),
        }, h(Icon, { key: 'i', name: 'library', size: 12 }), h('span', { key: 't' }, tr('shelf.entry'))),
        ...LANES.map((lane) => h('button', {
          key: lane.id, type: 'button', role: 'tab', disabled: busy,
          'aria-selected': current === lane.id, 'data-lane': lane.id, title: `${lane.title} · ${tr(lane.descKey)}`,
          onClick: () => switchTo(lane),
        }, h(Icon, { key: 'i', name: lane.icon, size: 12 }), h('span', { key: 't' }, lane.title))),
      ]);
    }

    const autoOpenedReaders = new Set();
    /** Reading lanes open the currently active book beside the chat; the tech lane collapses the reader. */
    function LaneAutoReader(props) {
      const role = laneForSession(props.sessionId);
      useEffect(() => {
        if (!role) return;
        if (role === 'tech') {
          const api = lookup('sidebarRight');
          if (api && api.isExpanded && api.isExpanded()) api.toggleExpanded();
          return;
        }
        if (skipAutoOpen) return;
        if (autoOpenedReaders.has(props.sessionId)) return;
        autoOpenedReaders.add(props.sessionId);
        (async () => {
          try {
            await library.load();
            const book = library.sorted()[0];
            if (!book || runtime.controllers.size > 0) return;
            openBook(book.id);
          } catch (error) {
            console.warn('deepread: cannot auto-open lane reader', error);
          }
        })();
      }, [role, props.sessionId]);
      return null;
    }

    /** Marks/Note lanes poll the host for annotations the model saved through `book_annotate`. */
    function LaneOpsBridge(props) {
      const role = laneForSession(props.sessionId);
      useEffect(() => {
        if (!role || (role !== 'marks' && role !== 'note')) return undefined;
        let stopped = false;
        let timer = 0;
        const tick = async () => {
          if (stopped) return;
          const ops = await fetchLaneOps(props.sessionId);
          for (const op of ops) applyLaneOp(op);
          if (!stopped) timer = setTimeout(tick, 1500);
        };
        tick();
        return () => {
          stopped = true;
          if (timer) clearTimeout(timer);
        };
      }, [role, props.sessionId]);
      return null;
    }

    /** A full-workspace shelf; no conversation, no reader chrome, just the books. */
    function FullShelfOverlay() {
      const [state, setState] = useState(() => ({ open: fullShelf.open, mode: fullShelf.mode }));
      useEffect(() => fullShelf.subscribe(() => setState({ open: fullShelf.open, mode: fullShelf.mode })), []);
      useEffect(() => {
        if (!state.open) return undefined;
        const onKey = (event) => { if (event.key === 'Escape') fullShelf.hide(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [state.open]);
      if (!state.open) return null;
      return h('div', { className: 'drw-full-shelf' }, [
        h('style', { key: 'css' }, CSS),
        h(WorkbenchTab, {
          key: 'tab',
          full: true,
          mode: state.mode,
          onClose: () => fullShelf.hide(),
          onBookOpen: (bookId, highlightId) => { fullShelf.returnBookId = null; openBookInReaderLane(bookId, highlightId); },
        }),
      ]);
    }

    /** The bookshelf is not a chat: its key opens the full-workspace room. */
    function BookshelfFooterAction(props) {
      const wide = !!props.wide;
      return h(React.Fragment, null, [
        h('style', { key: 'css' }, CSS),
        h('button', {
          key: 'b', type: 'button', className: 'drw-footer-action', 'data-wide': wide, 'data-lane': 'shelf',
          title: tr('shelf.entry'), 'aria-label': tr('shelf.entry'),
          onClick: () => fullShelf.show(),
        }, h(Icon, { key: 'i', name: 'library', size: 16 }), wide && h('span', { key: 't' }, tr('shelf.entry'))),
      ]);
    }

    /** One permanent sidebar-foot entry per lane, so the four chats are always reachable. */
    function makeLaneFooterAction(lane) {
      return function LaneFooterAction(props) {
        const wide = !!props.wide;
        const workspaces = props.useWorkspaces((value) => value);
        const items = workspaces && workspaces.items ? workspaces.items : [];
        const current = bridge.sessionId;
        const workspaceId = ((items.find((entry) => current && entry.sessionIds.includes(current))) || items[0] || {}).workspaceId;
        const [busy, setBusy] = useState(false);
        useEffect(() => {
          if (workspaceId) {
            const view = items.find((entry) => entry.workspaceId === workspaceId);
            renameWorkspaceIfDefault(workspaceId, view);
            bootstrapLanes(workspaceId);
          }
        }, [workspaceId, items]);
        const open = async () => {
          if (busy) return;
          setBusy(true);
          try {
            await activateLaneAction(lane, workspaceId);
          } catch (error) {
            if (runtime.overlay) runtime.overlay.toast(`${tr('workspace.failed')}: ${describe(error, '')}`, 'error');
          } finally {
            setBusy(false);
          }
        };
        return h(React.Fragment, null, [
          h('style', { key: 'css' }, CSS),
          h('button', {
            key: 'b', type: 'button', className: 'drw-footer-action', 'data-wide': wide, 'data-lane': lane.id,
            title: `${lane.title} · ${tr(lane.descKey)}`, 'aria-label': lane.title, disabled: busy,
            onClick: open,
          }, h(Icon, { key: 'i', name: lane.icon, size: 14 }), wide && h('span', { key: 't' }, lane.id === 'tech' ? '更新' : lane.title)),
        ]);
      };
    }

    /** Sidebar-foot entry that opens the four-lane reading workspace. */
    function WorkspaceLauncherAction(props) {
      const wide = !!props.wide;
      const workspaces = props.useWorkspaces((value) => value);
      useEffect(() => {
        if (!workspaces || !workspaces.items) return;
        const current = bridge.sessionId;
        const workspace = workspaces.items.find((entry) => current && entry.sessionIds.includes(current)) || workspaces.items[0];
        if (workspace) bootstrapLanes(workspace.workspaceId);
      }, [workspaces]);
      return h(React.Fragment, null, [
        h('style', { key: 'css' }, CSS),
        h('button', {
          key: 'b', type: 'button', className: 'drw-footer-action', 'data-wide': wide,
          title: tr('workspace.entry'), 'aria-label': tr('workspace.entry'),
          onClick: () => launcher.show(),
        }, h(Icon, { key: 'i', name: 'columns', size: 16 }), wide && h('span', { key: 't' }, tr('workspace.entry'))),
      ]);
    }

    /** The four dedicated, independent Sessions of the deep reading workspace. */
    function WorkspaceLauncherOverlay(props) {
      const workspaces = props.useWorkspaces((value) => value);
      const items = workspaces && workspaces.items ? workspaces.items : [];
      const current = bridge.sessionId;
      const workspaceId = ((items.find((entry) => current && entry.sessionIds.includes(current))) || items[0] || {}).workspaceId;
      const [open, setOpen] = useState(launcher.open);
      const [busy, setBusy] = useState(null);
      const [error, setError] = useState('');
      const [, bumpLanes] = useState(0);
      const lanes = readLanes();

      useEffect(() => laneEvents.subscribe(() => bumpLanes((value) => value + 1)), []);
      useEffect(() => launcher.subscribe(() => {
        setOpen(launcher.open);
      }), []);
      useEffect(() => {
        if (!open || !workspaceId) return undefined;
        let cancelled = false;
        bootstrapLanes(workspaceId).then(() => { if (!cancelled) bumpLanes((value) => value + 1); });
        return () => { cancelled = true; };
      }, [open, workspaceId]);
      useEffect(() => {
        if (!open) return undefined;
        const onKey = (event) => { if (event.key === 'Escape') launcher.hide(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [open]);

      if (!open) return null;
      const start = async (lane) => {
        setBusy(lane.id);
        setError('');
        try {
          await openLane(lane, workspaceId);
          launcher.hide();
          if (runtime.overlay) runtime.overlay.toast(tr('workspace.opened', { name: lane.title }), 'ok');
        } catch (err) {
          setError(describe(err, tr('workspace.failed')));
        } finally {
          setBusy(null);
        }
      };
      return h('div', {
        className: 'drw-modal', 'data-drw-modal': true,
        onMouseDown: (event) => { if (event.target === event.currentTarget) launcher.hide(); },
      }, h('div', {
        className: 'drw-dialog drw-launcher', role: 'dialog', 'aria-modal': true, 'aria-label': tr('workspace.title'),
        onMouseDown: (event) => event.stopPropagation(),
      }, [
        h('style', { key: 'css' }, CSS),
        h('h3', { key: 'h', className: 'drw-dialog-title' }, [
          h(Icon, { key: 'i', name: 'columns', size: 16 }),
          h('span', { key: 't' }, tr('workspace.title')),
          h(IconButton, { key: 'x', label: tr('action.cancel'), onClick: () => launcher.hide() }, h(Icon, { name: 'x' })),
        ]),
        h('p', { key: 'hint', className: 'drw-launcher-hint' }, tr('workspace.hint')),
        h('div', { key: 'grid', className: 'drw-lane-grid' }, LANES.map((lane) => h('button', {
          key: lane.id, type: 'button', className: 'drw-lane-card', disabled: busy !== null,
          onClick: () => start(lane),
        }, [
          h('span', { key: 'i', className: 'drw-lane-icon' }, h(Icon, { name: lane.icon, size: 18 })),
          h('span', { key: 'm', className: 'drw-lane-main' }, [
            h('strong', { key: 't' }, lane.sessionTitle || lane.title),
            h('span', { key: 'd' }, tr(lane.descKey)),
          ]),
          h('span', { key: 's', className: 'drw-lane-state' }, busy === lane.id ? tr('workspace.opening') : lanes[lane.id] ? tr('workspace.existing') : tr('workspace.create')),
        ]))),
        error && h('div', { key: 'e', className: 'drw-error', role: 'alert' }, error),
      ]));
    }

    /** Mount a compact quick-action bar directly below the chat composer card (书架 | 阅读 | 标记 | Note | 技术更新 | 换皮肤). */
    function mountComposerBelowBar() {
      if (typeof document === 'undefined' || !document.body || typeof document.getElementById !== 'function' || typeof document.querySelector !== 'function' || typeof MutationObserver !== 'function') return () => {};
      const STYLE_ID = 'drw-composer-below-style';
      const existingStyle = document.getElementById(STYLE_ID);
      const cssText = '.drw-composer-below{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;margin:10px auto 0;padding:0 4px;max-width:100%}' +
        '.drw-composer-group{display:inline-flex;align-items:center;padding:2px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 62%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:border-color .18s ease,background .18s ease,box-shadow .18s ease}' +
        '.drw-composer-group:hover,.drw-composer-group:focus-within{border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 24%,transparent);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 82%,transparent);box-shadow:0 6px 20px rgba(0,0,0,.14)}' +
        '.drw-composer-group .drw-composer-pill{height:24px;border:none;background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;overflow:hidden;max-width:0;padding:0;opacity:0;margin:0;transition:max-width .24s cubic-bezier(.22,1,.36,1),opacity .18s ease,padding .24s cubic-bezier(.22,1,.36,1),color .15s ease,background .15s ease}' +
        '.drw-composer-group .drw-composer-pill[data-anchor=true]{max-width:120px;padding:0 10px;opacity:1}' +
        '.drw-composer-group:hover .drw-composer-pill,.drw-composer-group:focus-within .drw-composer-pill{max-width:120px;padding:0 10px;opacity:1}' +
        '.drw-composer-group .drw-composer-pill:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}' +
        '.drw-composer-group .drw-composer-pill[aria-pressed=true]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent);color:var(--dsw-alias-brand-primary)}' +
        '.drw-composer-pill{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 62%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:var(--dsw-alias-label-secondary);font:12px/1 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei UI",sans-serif;cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease,border-color .15s ease,transform .12s ease}' +
        '.drw-composer-pill:hover{color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 26%,transparent);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 82%,transparent)}' +
        '.drw-composer-pill:active{transform:scale(.96)}' +
        '.drw-composer-pill[aria-pressed=true]{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);font-weight:500}';
      if (existingStyle) {
        existingStyle.textContent = cssText;
      } else {
        const st = document.createElement('style');
        st.id = STYLE_ID;
        st.textContent = cssText;
        (document.head || document.documentElement).appendChild(st);
      }

      const ICONS_SVG = {
        shelf: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>',
        reader: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
        marks: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>',
        note: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>',
        tech: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>',
        skin: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
      };

      const makeBtn = (key, label, iconSvg, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'drw-composer-pill';
        btn.setAttribute('data-drw-below', key);
        btn.innerHTML = iconSvg + '<span>' + label + '</span>';
        btn.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          onClick();
        });
        return btn;
      };

      const syncActive = (bar) => {
        const current = laneForSession(bridge.sessionId);
        let hasActiveAnchor = false;
        bar.querySelectorAll('.drw-composer-group .drw-composer-pill').forEach((btn) => {
          const k = btn.getAttribute('data-drw-below');
          const pressed = k === current;
          btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
          if (pressed) {
            btn.setAttribute('data-anchor', 'true');
            hasActiveAnchor = true;
          } else {
            btn.removeAttribute('data-anchor');
          }
        });
        if (!hasActiveAnchor) {
          const fallback = bar.querySelector('.drw-composer-group .drw-composer-pill[data-drw-below="shelf"]');
          if (fallback) fallback.setAttribute('data-anchor', 'true');
        }
      };

      const ensureMounted = () => {
        const card = document.querySelector('[data-composer-card="true"]');
        if (!card || !card.parentElement) return;
        const parent = card.parentElement;
        let bar = parent.querySelector(':scope > .drw-composer-below');
        if (!bar) {
          bar = document.createElement('div');
          bar.className = 'drw-composer-below';
          const group = document.createElement('div');
          group.className = 'drw-composer-group';
          group.appendChild(makeBtn('shelf', '书架', ICONS_SVG.shelf, () => fullShelf.show('library')));
          LANES.forEach((lane) => {
            group.appendChild(makeBtn(lane.id, lane.title, ICONS_SVG[lane.id] || ICONS_SVG.note, () => {
              activateLaneAction(lane).catch((err) => {
                if (runtime.overlay) runtime.overlay.toast(describe(err, tr('workspace.failed')), 'error');
              });
            }));
          });
          bar.appendChild(group);
          bar.appendChild(makeBtn('skin', '换皮肤', ICONS_SVG.skin, () => {
            if (typeof window.__dshWallpaperOpen === 'function') {
              window.__dshWallpaperOpen();
            } else {
              const idx = SKINS.indexOf(settings.getSkin());
              settings.setSkin(SKINS[(idx + 1) % SKINS.length]);
            }
          }));
          card.insertAdjacentElement('afterend', bar);
        }
        syncActive(bar);
      };

      let mountFrame = 0;
      const scheduleMount = () => {
        const existing = document.querySelector('.drw-composer-below');
        if (existing && existing.isConnected) return;
        if (mountFrame) return;
        mountFrame = requestAnimationFrame(() => {
          mountFrame = 0;
          ensureMounted();
        });
      };

      ensureMounted();
      const observer = new MutationObserver(scheduleMount);
      observer.observe(document.body, { childList: true, subtree: true });
      const offLanes = laneEvents.subscribe(() => {
        document.querySelectorAll('.drw-composer-below').forEach(syncActive);
      });
      return () => {
        if (mountFrame) cancelAnimationFrame(mountFrame);
        observer.disconnect();
        offLanes();
        document.querySelectorAll('.drw-composer-below').forEach((node) => node.remove());
      };
    }
