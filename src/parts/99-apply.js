    class Boundary extends React.Component {
      constructor(props) {
        super(props);
        this.state = { error: null };
      }
      static getDerivedStateFromError(error) {
        return { error };
      }
      componentDidCatch(error, info) {
        console.error('deepread-workbench: panel crashed', error);
        reportClientError(error, 'panel ' + (info && info.componentStack ? String(info.componentStack).slice(0, 240) : ''));
      }
      render() {
        if (this.state.error) {
          return h('div', { className: 'drw-center', role: 'alert' }, [
            h('div', { key: 'm' }, 'Deep read: ' + (this.state.error.message || String(this.state.error))),
            h('button', { key: 'b', type: 'button', className: 'drw-btn', onClick: () => this.setState({ error: null }) }, tr('viewer.retry')),
          ]);
        }
        return this.props.children;
      }
    }
    function guarded(Component) {
      return function Guarded(props) {
        return h(Boundary, null, h(Component, props));
      };
    }

    /** Invisible component mounted in the composer scope: publishes the input actions of the current Session. */
    function ComposerBridge(props) {
      const { sessionId, inputActions } = props;
      useEffect(() => {
        bridge.sessionId = sessionId;
        bridge.actions = inputActions;
        let cancelled = false;
        const adopt = async () => {
          const remote = await fetchHostRoles();
          if (cancelled) return;
          const remoteRole = remote && remote[sessionId];
          let lane = laneForSession(sessionId);
          if (remoteRole && LANES.some((entry) => entry.id === remoteRole)) {
            if (remoteRole !== lane) {
              for (const entry of LANES) {
                if (readLanes()[entry.id] === sessionId) writeLane(entry.id, null);
              }
              writeLane(remoteRole, sessionId);
              const info = LANES.find((entry) => entry.id === remoteRole);
              if (info) await renameLaneSession(sessionId, info.sessionTitle || info.title);
              lane = remoteRole;
            }
          }
          if (lane) {
            hostPost('role', { role: lane }, sessionId);
            const info = LANES.find((entry) => entry.id === lane);
            if (info) ensureLaneTitle(sessionId, info.sessionTitle || info.title);
          }
        };
        adopt();
        return () => {
          cancelled = true;
          if (bridge.actions === inputActions) {
            bridge.sessionId = undefined;
            bridge.actions = undefined;
          }
        };
      }, [sessionId, inputActions]);
      return null;
    }

    function ViewerTab(props) {
      const info = props.useTabInfo ? props.useTabInfo() : undefined;
      const tab = info && info.tab;
      const parsed = parseAddress(tab && tab.contentId);
      const params = (tab && tab.navigation && tab.navigation.params) || {};
      const bookId = params.bookId || (parsed && parsed.id);
      const book = useBook(bookId);
      const revision = tab && tab.navigation ? tab.navigation.revision : 0;

      useEffect(() => {
        if (book) publishState(book);
      }, [book && book.id]);

      useEffect(() => {
        if (!book || !params.highlightId) return undefined;
        let tries = 0;
        let timer = 0;
        const jump = () => {
          const controller = runtime.controllers.get(book.id);
          const target = book.highlights.find((highlight) => highlight.id === params.highlightId);
          if (controller && target) {
            if (book.kind === 'pdf' || book.kind === 'epub') controller.jumpTo(target);
            else if (controller.openEditor) controller.openEditor(target);
            return;
          }
          tries += 1;
          if (tries < 12) timer = setTimeout(jump, 320);
        };
        timer = setTimeout(jump, 320);
        return () => clearTimeout(timer);
      }, [revision, book && book.id]);

      if (!parsed && !bookId) {
        return h('div', { className: 'drw-viewer' }, [h('style', { key: 'css' }, CSS), h('div', { className: 'drw-center' }, tr('history.missing'))]);
      }
      if (!book) {
        return h('div', { className: 'drw-viewer' }, [h('style', { key: 'css' }, CSS), h('div', { className: 'drw-center' }, tr('history.missing'))]);
      }
      if (book.kind === 'pdf') return h(PdfViewer, { book });
      if (book.kind === 'epub') return h(EpubViewer, { book });
      if (book.kind === 'sheet') return h(SheetViewer, { book });
      return h(TextViewer, { book });
    }

    function BrandGlyph(props) {
      return h(Icon, { name: 'bookOpen', size: props && props.size ? props.size : 18 });
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'],
      apply(ctx) {
        runtime.ctx = ctx;
        runtime.require = require;

        ctx.effect(() => {
          const onError = (event) => {
            reportClientError(event.error || new Error(event.message || 'window error'), 'window.error');
          };
          const onRejection = (event) => {
            reportClientError(event.reason || new Error('unhandled rejection'), 'window.unhandledrejection');
          };
          window.addEventListener('error', onError);
          window.addEventListener('unhandledrejection', onRejection);
          return () => {
            window.removeEventListener('error', onError);
            window.removeEventListener('unhandledrejection', onRejection);
          };
        }, 'deepread.error-reporting');

        ctx.effect(() => {
          applyLayoutAttribute();
          const onResize = () => {
            applyLayoutAttribute();
            if (immersiveActive()) {
              const root = document.documentElement;
              const current = parseFloat(root.style.getPropertyValue('--drw-imm-chat-width')) || 460;
              const max = Math.max(320, window.innerWidth - 360);
              if (current > max) root.style.setProperty('--drw-imm-chat-width', max + 'px');
            }
          };
          const onKey = (event) => {
            if (event.key === 'Escape' && immersiveActive()) exitImmersive();
          };
          const onFullscreenChange = () => {
            if (!document.fullscreenElement && immersiveActive()) exitImmersive();
          };
          window.addEventListener('resize', onResize);
          document.addEventListener('keydown', onKey);
          document.addEventListener('fullscreenchange', onFullscreenChange);
          const offSettings = settings.subscribe(() => applyLayoutAttribute());
          return () => {
            window.removeEventListener('resize', onResize);
            document.removeEventListener('keydown', onKey);
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            offSettings();
            if (immersiveActive()) exitImmersive();
            if (document.documentElement) document.documentElement.removeAttribute('data-drw-layout');
          };
        }, 'deepread.layout');

        ctx.effect(() => {
          let collapsedOnce = false;
          let tries = 0;
          const collapseOnStart = () => {
            if (collapsedOnce || typeof document === 'undefined' || typeof document.querySelector !== 'function') return;
            const toggle = document.querySelector('button[data-sidebar-toggle="true"]');
            if (toggle) {
              collapsedOnce = true;
              if (!document.querySelector('[data-sidebar-collapsed="true"]')) {
                toggle.click();
              }
              return;
            }
            tries += 1;
            if (tries < 20) setTimeout(collapseOnStart, 120);
          };
          collapseOnStart();
          const stopComposerBar = mountComposerBelowBar();
          return () => {
            collapsedOnce = true;
            stopComposerBar();
          };
        }, 'deepread.startup-shell');

        ctx.effect(() => {
          const disposeZh = ctx.locale.register(NS, 'zh', zh);
          const disposeEn = ctx.locale.register(NS, 'en', en);
          return () => { disposeZh(); disposeEn(); };
        }, 'deepread.locale');

        library.load().catch((error) => console.error('deepread: cannot load library', error));
        links.load().catch((error) => console.error('deepread: cannot load links', error));

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: PICKER_ID,
          kind: PICKER_KIND,
          title: () => tr('tab.title'),
          guide: [{
            id: 'open',
            order: 40,
            title: () => tr('tab.title'),
            description: () => tr('guide.description'),
            icon: BrandGlyph,
          }],
        }), 'deepread.picker-type');

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: VIEWER_ID,
          kind: VIEWER_KIND,
          canOpen: (address) => parseAddress(address) !== undefined,
          title: (address) => {
            const target = parseAddress(address);
            return target ? target.name : tr('tab.title');
          },
        }), 'deepread.viewer-type');

        ctx.slots.inject('sidebar.right.pane.tab', () => {
          const disposers = [
            ctx.slots.register({ name: 'sidebar.right.pane.tab', key: PICKER_ID, locale: NS }, guarded(WorkbenchTab)),
            ctx.slots.register({ name: 'sidebar.right.pane.tab', key: VIEWER_ID, locale: NS }, guarded(ViewerTab)),
          ];
          return () => disposers.forEach((dispose) => dispose());
        });

        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities', id: 'deepread-lane-chip', order: 20,
        }, guarded(LaneHeaderChip)));

        ctx.slots.inject('sidebar.footer.action', () => {
          const disposers = [
            ctx.slots.register({ name: 'sidebar.footer.action', id: 'deepread-shelf', order: 9 }, guarded(BookshelfFooterAction)),
            ...LANES.map((lane, index) => ctx.slots.register({
              name: 'sidebar.footer.action', id: `deepread-lane-${lane.id}`, order: 10 + index,
            }, guarded(makeLaneFooterAction(lane)))),
          ];
          return () => disposers.forEach((dispose) => dispose());
        });

        ctx.slots.inject('conversation.composer.dock', () => {
          const disposers = [
            ctx.slots.register({ name: 'conversation.composer.dock', id: 'deepread-lane-auto-reader', order: 850 }, LaneAutoReader),
            ctx.slots.register({ name: 'conversation.composer.dock', id: 'deepread-lane-ops', order: 860 }, LaneOpsBridge),
            ctx.slots.register({ name: 'conversation.composer.dock', id: 'deepread-lane-banner', order: 900 }, LaneBanner),
            ctx.slots.register({ name: 'conversation.composer.dock', id: 'deepread-workbench-bridge', order: 1000 }, ComposerBridge),
          ];
          return () => disposers.forEach((dispose) => dispose());
        });
        ctx.slots.inject('shell.overlay', () => {
          const disposers = [
            ctx.slots.register({ name: 'shell.overlay', id: 'deepread-workbench-selection', locale: NS }, WorkbenchOverlay),
            ctx.slots.register({ name: 'shell.overlay', id: 'deepread-workspace-launcher', locale: NS }, WorkspaceLauncherOverlay),
            ctx.slots.register({ name: 'shell.overlay', id: 'deepread-full-shelf', locale: NS }, FullShelfOverlay),
          ];
          return () => disposers.forEach((dispose) => dispose());
        });
      },
    };
  },
});
