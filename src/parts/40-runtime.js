    const SPOILER_KEY = 'deepread.spoiler.v1';
    const SKIN_KEY = 'deepread.skin.v1';
    const LAYOUT_KEY = 'deepread.layout.v1';
    const LAYOUT_MIN_WIDTH = 1280;
    const SKINS = ['auto', 'paper', 'sepia', 'ink'];
    const SKIN_PALETTES = {
      auto: { bg: '#ffffff', text: '#1f2937', link: '#0369a1' },
      paper: { bg: '#faf6ee', text: '#2f2a22', link: '#b45309' },
      sepia: { bg: '#f3e8d3', text: '#3a2f22', link: '#92400e' },
      ink: { bg: '#141416', text: '#ece7df', link: '#f59e0b' },
    };
    function skinPalette(skin) {
      return SKIN_PALETTES[SKINS.includes(skin) ? skin : 'auto'];
    }
    const LANE_KEY = 'deepread.lanes.v3';
    const LANES = [
      { id: 'reader', icon: 'bookOpen', title: '阅读', sessionTitle: '阅读', descKey: 'lane.reader.desc' },
      { id: 'marks', icon: 'highlighter', title: '标记', sessionTitle: '标记', descKey: 'lane.marks.desc' },
      { id: 'note', icon: 'note', title: 'Note', sessionTitle: 'Note', descKey: 'lane.note.desc' },
      { id: 'tech', icon: 'settings', title: '技术更新', sessionTitle: '技术更新', descKey: 'lane.tech.desc' },
    ];
    function readLanes() {
      try {
        const value = JSON.parse(localStorage.getItem(LANE_KEY) || '{}');
        return value && typeof value === 'object' ? value : {};
      } catch (error) {
        return {};
      }
    }
    const laneEvents = createEmitter();
    function writeLane(role, sessionId) {
      try {
        const map = readLanes();
        if (sessionId) map[role] = sessionId;
        else delete map[role];
        localStorage.setItem(LANE_KEY, JSON.stringify(map));
      } catch (error) { /* in-memory sessions still work until reload */ }
      laneEvents.emit();
    }
    function laneForSession(sessionId) {
      if (!sessionId) return undefined;
      const map = readLanes();
      return Object.keys(map).find((role) => map[role] === sessionId);
    }
    async function fetchHostRoles() {
      try {
        const response = await fetch(`${HOST_ROUTE}?roles=1`, { cache: 'no-store' });
        if (!response.ok) return undefined;
        const data = await response.json();
        return data && data.roles && typeof data.roles === 'object' ? data.roles : undefined;
      } catch (error) {
        return undefined;
      }
    }
    /** Host role bindings are authoritative for sessions that already have one. */
    async function syncLaneRoles() {
      const remote = await fetchHostRoles();
      if (!remote) return;
      for (const [sessionId, role] of Object.entries(remote)) {
        if (!LANES.some((lane) => lane.id === role)) continue;
        for (const lane of LANES) {
          if (readLanes()[lane.id] === sessionId) writeLane(lane.id, null);
        }
        writeLane(role, sessionId);
      }
    }
    async function fetchLaneOps(sessionId) {
      if (!sessionId) return [];
      try {
        const response = await fetch(`${HOST_ROUTE}?ops=1&session=${encodeURIComponent(sessionId)}`, { cache: 'no-store' });
        if (!response.ok) return [];
        const data = await response.json();
        return data && Array.isArray(data.ops) ? data.ops : [];
      } catch (error) {
        return [];
      }
    }
    /** Apply one annotation queued by the marks/Note lane's model. */
    function applyLaneOp(op) {
      if (!op || !op.bookId) return false;
      const book = library.get(op.bookId);
      if (!book) return false;
      if (op.action === 'update' && op.highlightId) {
        const patch = {};
        if (typeof op.note === 'string') patch.note = op.note;
        if (typeof op.text === 'string' && op.text) patch.text = op.text;
        if (typeof op.color === 'string') patch.color = op.color;
        const updated = updateHighlight(book.id, op.highlightId, patch);
        if (updated && runtime.overlay) runtime.overlay.toast(tr('lane.synced'), 'ok');
        return !!updated;
      }
      if (op.action === 'add') {
        const highlight = makeHighlight({
          id: op.id,
          kind: book.kind,
          text: op.text || '',
          note: op.note || '',
          color: op.color || 'amber',
          chapterIndex: op.chapterIndex,
          chapterTitle: op.chapterTitle || '',
          page: (op.chapterIndex || 0) + 1,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        addHighlight(book.id, highlight);
        if (runtime.overlay) runtime.overlay.toast(tr('lane.synced'), 'ok');
        return true;
      }
      return false;
    }
    const launcher = {
      ...createEmitter(),
      open: false,
      show() { this.open = true; this.emit(); },
      hide() { this.open = false; this.emit(); },
    };
    const fullShelf = {
      ...createEmitter(),
      open: false,
      mode: 'library',
      returnBookId: null,
      show(mode = 'library', returnBookId) {
        if (returnBookId !== undefined) this.returnBookId = returnBookId || null;
        else if (!this.open) {
          const cur = activeBook();
          this.returnBookId = cur ? cur.id : null;
        }
        this.mode = mode;
        this.open = true;
        this.emit();
      },
      hide() {
        const backBookId = this.returnBookId;
        this.open = false;
        this.returnBookId = null;
        this.emit();
        if (backBookId && !activeBook()) {
          openBookInReaderLane(backBookId);
        }
      },
    };
    let skipAutoOpen = false;
    /** A book picked in the full shelf goes to the reading lane, not the current chat. */
    async function openBookInReaderLane(bookId, highlightId) {
      const readerLane = LANES.find((lane) => lane.id === 'reader');
      const api = lookup('uiWorkspace');
      if (!api) {
        openBook(bookId, highlightId);
        return;
      }
      skipAutoOpen = true;
      try {
        const existing = readLanes().reader;
        let target = existing;
        if (existing) {
          await hostPost('role', { role: 'reader' }, existing);
          api.openSession(existing);
        } else {
          target = await openLane(readerLane);
        }
        for (let attempt = 0; attempt < 24 && target && bridge.sessionId !== target; attempt += 1) {
          await delay(50);
        }
        await delay(120);
        setSoloReader(true);
        openBook(bookId, highlightId);
      } catch (error) {
        if (runtime.overlay) runtime.overlay.toast(describe(error, tr('workspace.failed')), 'error');
        openBook(bookId, highlightId);
      } finally {
        setTimeout(() => { skipAutoOpen = false; }, 1200);
      }
    }
    function delay(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    /** Convert a blob/image URL into a compact JPEG data URL for persistent cover thumbnails. */
    function imageUrlToCompactDataUrl(url, maxWidth) {
      return new Promise((resolve) => {
        if (!url || typeof document === 'undefined' || typeof Image === 'undefined') { resolve(''); return; }
        const img = new Image();
        img.onload = () => {
          try {
            const w = img.naturalWidth || img.width || 240;
            const h = img.naturalHeight || img.height || 340;
            const scale = w > maxWidth ? maxWidth / w : 1;
            const cw = Math.max(1, Math.round(w * scale));
            const ch = Math.max(1, Math.round(h * scale));
            const canvas = document.createElement('canvas');
            canvas.width = cw;
            canvas.height = ch;
            const ctx = canvas.getContext('2d');
            if (!ctx) { resolve(''); return; }
            ctx.drawImage(img, 0, 0, cw, ch);
            resolve(canvas.toDataURL('image/jpeg', 0.84));
          } catch (error) {
            resolve('');
          } finally {
            if (url.startsWith('blob:')) { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }
          }
        };
        img.onerror = () => {
          if (url.startsWith('blob:')) { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }
          resolve('');
        };
        img.src = url;
      });
    }

    /** Extract an embedded cover image from a loaded epub.js Book instance. */
    async function extractEpubCover(epubBook) {
      if (!epubBook) return '';
      try {
        let url = '';
        try { url = await epubBook.coverUrl(); } catch (error) { url = ''; }
        if (!url && epubBook.packaging && epubBook.packaging.manifest) {
          const items = Object.values(epubBook.packaging.manifest);
          const match = items.find((item) => item && /^image\//i.test(item.type || '') && (
            (Array.isArray(item.properties) && item.properties.includes('cover-image')) ||
            /cover/i.test((item.id || '') + ' ' + (item.href || ''))
          )) || items.find((item) => item && /^image\//i.test(item.type || ''));
          if (match && match.href) {
            const resolved = typeof epubBook.resolve === 'function' ? epubBook.resolve(match.href) : match.href;
            if (epubBook.archive && typeof epubBook.archive.createUrl === 'function') {
              url = await epubBook.archive.createUrl(resolved);
            }
          }
        }
        if (!url) return '';
        return await imageUrlToCompactDataUrl(url, 280);
      } catch (error) {
        return '';
      }
    }

    const coverBackfillAttempted = new Set();
    /** Extract and persist the real cover image for an EPUB book that lacks one yet. */
    async function backfillEpubCover(book) {
      if (!book || book.kind !== 'epub' || book.cover || coverBackfillAttempted.has(book.id)) return;
      coverBackfillAttempted.add(book.id);
      try {
        const stored = await files.load(book.id);
        if (!stored) return;
        const { ePub } = await loadChunk('./client.epub.js');
        const epubBook = ePub(stored);
        [epubBook.opened, epubBook.ready, ...Object.values(epubBook.loaded || {})].forEach((p) => {
          if (p && typeof p.catch === 'function') p.catch(() => {});
        });
        await withTimeout(epubBook.ready, 10000, 'cover ready timeout');
        const cover = await extractEpubCover(epubBook);
        try { epubBook.destroy(); } catch (e) { /* ignore */ }
        if (cover) library.patch(book.id, { cover });
      } catch (error) { /* fallback to typographic cover */ }
    }
    /** Wait for the new-session navigation to publish its Session id. */
    async function waitForLaneSession(previous) {
      for (let attempt = 0; attempt < 60; attempt += 1) {
        await delay(100);
        if (bridge.sessionId && bridge.sessionId !== previous) return bridge.sessionId;
      }
      const list = lookup('sessions') && lookup('sessions').list;
      const ids = list && list.getSnapshot ? list.getSnapshot().ids : [];
      const known = new Set(Object.values(readLanes()));
      return ids.find((id) => id !== previous && !known.has(id));
    }
    async function renameLaneSession(sessionId, title) {
      if (!sessionId || !title) return;
      const hostResult = await hostPost('rename', { title }, sessionId);
      if (hostResult && hostResult.ok) return;
      const sessionsApi = lookup('sessions');
      if (!sessionsApi || !sessionsApi.using) return;
      try {
        await sessionsApi.using(sessionId, { source: 'controllerOperation' }, (reference) => reference.session.rename(title));
      } catch (error) { /* the lane still works without a pinned title */ }
    }
    /** Create a fresh Session in a Workspace; falls back to the reusable blank only on old APIs. */
    async function createLaneSession(workspaceId) {
      const sessionsApi = lookup('sessions');
      if (workspaceId && sessionsApi && typeof sessionsApi.create === 'function') {
        return sessionsApi.create({ workspaceId });
      }
      const api = lookup('uiWorkspace');
      if (!api || typeof api.connectWorkspace !== 'function') throw new Error('session create API unavailable');
      return api.connectWorkspace(workspaceId);
    }
    /** Drop duplicate mappings (older builds reused one blank for several lanes). */
    function repairLaneMappings(map, snapshot) {
      const groups = new Map();
      for (const lane of LANES) {
        const id = map[lane.id];
        if (!id) continue;
        const roles = groups.get(id) || [];
        roles.push(lane.id);
        groups.set(id, roles);
      }
      for (const [id, roles] of groups) {
        if (roles.length < 2) continue;
        const title = snapshot && snapshot.byId && snapshot.byId[id] ? snapshot.byId[id].title : undefined;
        let keep = LANES.find((lane) => lane.title === title)?.id;
        if (!keep && id === bridge.sessionId) keep = roles.includes('note') ? 'note' : roles[0];
        if (!keep) keep = roles[0];
        for (const role of roles) {
          if (role === keep) continue;
          delete map[role];
          writeLane(role, null);
        }
      }
    }
    /** Recover lane bindings from the Host list after a reload, a new origin, or a lost localStorage. */
    function adoptLaneSessions(map, snapshot) {
      if (!snapshot || !snapshot.byId) return;
      const used = new Set(Object.values(map));
      const ids = Array.isArray(snapshot.ids) ? snapshot.ids : Object.keys(snapshot.byId);
      for (const lane of LANES) {
        if (map[lane.id]) continue;
        const wanted = new Set([lane.title, lane.sessionTitle].filter(Boolean));
        if (lane.id === 'reader') wanted.add('开卷');
        const candidates = ids
          .map((id) => snapshot.byId[id])
          .filter((session) => session && !used.has(session.id) && wanted.has(session.title));
        if (candidates.length === 0) continue;
        candidates.sort((left, right) => {
          const score = (session) => (session.blank ? 0 : 1000) + (session.lastPromptAt ? 100 : 0) + (session.updatedAt || session.createdAt || 0) / 1e13;
          return score(right) - score(left);
        });
        const chosen = candidates[0];
        map[lane.id] = chosen.id;
        used.add(chosen.id);
        writeLane(lane.id, chosen.id);
        hostPost('role', { role: lane.id }, chosen.id);
      }
    }
    let bootstrapPromise = null;
    /** Create every missing lane Session in the current Workspace without navigating. */
    function bootstrapLanes(workspaceId) {
      if (!workspaceId) return Promise.resolve();
      if (bootstrapPromise) return bootstrapPromise;
      bootstrapPromise = (async () => {
        await syncLaneRoles();
        const map = readLanes();
        const list = lookup('sessions') && lookup('sessions').list;
        const snapshot = list && list.getSnapshot ? list.getSnapshot() : undefined;
        for (const lane of LANES) {
          if (map[lane.id] && snapshot && snapshot.byId && !snapshot.byId[map[lane.id]]) {
            delete map[lane.id];
            writeLane(lane.id, null);
          }
        }
        repairLaneMappings(map, snapshot);
        adoptLaneSessions(map, snapshot);
        for (const lane of LANES) {
          const id = readLanes()[lane.id];
          if (!id) continue;
          const title = snapshot && snapshot.byId && snapshot.byId[id] ? snapshot.byId[id].title : undefined;
          const knownTitles = [...LANES.flatMap((other) => [other.title, other.sessionTitle]), '开卷'];
          if (!title || title === 'New session' || title === 'Untitled' || (knownTitles.includes(title) && title !== lane.sessionTitle)) {
            await renameLaneSession(id, lane.sessionTitle || lane.title);
          }
        }
        const missing = LANES.filter((lane) => !readLanes()[lane.id]);
        if (missing.length === 0) return;
        let createdCount = 0;
        try {
          const known = new Set(Object.values(readLanes()));
          for (const lane of missing) {
            const created = await createLaneSession(workspaceId);
            if (!created || known.has(created)) continue;
            known.add(created);
            createdCount += 1;
            writeLane(lane.id, created);
            await hostPost('role', { role: lane.id }, created);
            await renameLaneSession(created, lane.sessionTitle || lane.title);
            await delay(80);
          }
        } catch (error) {
          reportClientError(error, 'bootstrapLanes');
          if (runtime.overlay) runtime.overlay.toast(`${tr('workspace.failed')}: ${describe(error, '')}`, 'error');
        } finally {
          if (createdCount > 0 && runtime.overlay) runtime.overlay.toast(tr('workspace.created'), 'ok');
        }
      })().finally(() => { bootstrapPromise = null; });
      return bootstrapPromise;
    }
    /** Open one lane's existing Session or create, name and remember a new one. */
    async function openLane(lane, workspaceId) {
      const api = lookup('uiWorkspace');
      if (!api) throw new Error(tr('workspace.failed'));
      const map = readLanes();
      const existing = map[lane.id];
      const list = lookup('sessions') && lookup('sessions').list;
      const snapshot = list && list.getSnapshot ? list.getSnapshot() : undefined;
      if (existing && (!snapshot || !snapshot.byId || snapshot.byId[existing])) {
        await hostPost('role', { role: lane.id }, existing);
        api.openSession(existing);
        return existing;
      }
      const sessionsApi = lookup('sessions');
      if (workspaceId && sessionsApi && typeof sessionsApi.create === 'function') {
        const created = await sessionsApi.create({ workspaceId });
        if (!created) throw new Error(tr('workspace.failed'));
        writeLane(lane.id, created);
        await hostPost('role', { role: lane.id }, created);
        await renameLaneSession(created, lane.sessionTitle || lane.title);
        api.openSession(created);
        return created;
      }
      const before = bridge.sessionId;
      const currentSummary = before && snapshot && snapshot.byId ? snapshot.byId[before] : undefined;
      let created = currentSummary && currentSummary.blank ? before : undefined;
      if (!created) {
        api.startSession();
        created = await waitForLaneSession(before);
      }
      if (!created) throw new Error(tr('workspace.failed'));
      writeLane(lane.id, created);
      await hostPost('role', { role: lane.id }, created);
      await renameLaneSession(created, lane.sessionTitle || lane.title);
      return created;
    }
    const settings = {
      ...createEmitter(),
      spoiler: undefined,
      skin: undefined,
      layout: undefined,
      getSpoiler() {
        if (this.spoiler === undefined) {
          try {
            const raw = localStorage.getItem(SPOILER_KEY);
            this.spoiler = raw === null ? true : raw === '1';
          } catch (error) {
            this.spoiler = true;
          }
        }
        return this.spoiler;
      },
      setSpoiler(value) {
        const next = !!value;
        if (next === this.getSpoiler()) return;
        this.spoiler = next;
        try { localStorage.setItem(SPOILER_KEY, next ? '1' : '0'); } catch (error) { /* in-memory only */ }
        this.emit();
        const active = activeBook();
        if (active) publishState(active);
        if (runtime.overlay) runtime.overlay.toast(tr(next ? 'spoiler.toastOn' : 'spoiler.toastOff'), next ? 'ok' : 'error');
      },
      getSkin() {
        if (this.skin === undefined) {
          try {
            const raw = localStorage.getItem(SKIN_KEY);
            this.skin = SKINS.includes(raw) ? raw : 'auto';
          } catch (error) {
            this.skin = 'auto';
          }
        }
        return this.skin;
      },
      setSkin(value) {
        const next = SKINS.includes(value) ? value : 'auto';
        if (next === this.getSkin()) return;
        this.skin = next;
        try { localStorage.setItem(SKIN_KEY, next); } catch (error) { /* in-memory only */ }
        this.emit();
        if (runtime.overlay) runtime.overlay.toast(tr('skin.toast', { name: tr('skin.' + next) }), 'ok');
      },
      getLayout() {
        if (this.layout === undefined) {
          try {
            this.layout = localStorage.getItem(LAYOUT_KEY) === 'right' ? 'right' : 'left';
          } catch (error) {
            this.layout = 'left';
          }
        }
        return this.layout;
      },
      setLayout(value) {
        const next = value === 'right' ? 'right' : 'left';
        if (next === this.getLayout()) return;
        this.layout = next;
        try { localStorage.setItem(LAYOUT_KEY, next); } catch (error) { /* in-memory only */ }
        applyLayoutAttribute();
        this.emit();
        if (runtime.overlay) runtime.overlay.toast(tr(next === 'left' ? 'layout.leftOn' : 'layout.rightOn'), 'ok');
      },
    };
    /** Mirror the reader-side preference onto <html>; too-narrow windows keep the stock layout. */
    function applyLayoutAttribute() {
      if (typeof document === 'undefined' || !document.documentElement) return;
      const wide = typeof window === 'undefined' || window.innerWidth >= LAYOUT_MIN_WIDTH;
      const on = settings.getLayout() === 'left' && wide;
      if (on) document.documentElement.setAttribute('data-drw-layout', 'left');
      else document.documentElement.removeAttribute('data-drw-layout');
    }

    function immersiveActive() {
      return typeof document !== 'undefined' && document.documentElement && document.documentElement.hasAttribute('data-drw-immersive');
    }

    function soloReaderActive() {
      return typeof document !== 'undefined' && document.documentElement && document.documentElement.hasAttribute('data-drw-solo');
    }

    /** Hide or show the side-by-side chat column while the reader is open outside immersive mode. */
    function setSoloReader(on) {
      if (typeof document === 'undefined' || !document.documentElement) return;
      if (on) document.documentElement.setAttribute('data-drw-solo', '');
      else document.documentElement.removeAttribute('data-drw-solo');
      try { window.dispatchEvent(new Event('drw-solo-reader')); } catch (error) { /* no listeners */ }
    }

    /** Hide every shell column except the reader and take the window fullscreen when allowed. */
    function enterImmersive() {
      if (typeof document === 'undefined' || !document.documentElement) return;
      const right = document.querySelector('[data-rightbar-col]');
      const frame = right && right.parentElement;
      if (!right || !frame) return;
      const center = right.previousElementSibling;
      const sidebar = center && center.previousElementSibling;
      const bottom = frame.querySelector(':scope > [data-shell-bottom]');
      frame.setAttribute('data-drw-imm-frame', '');
      right.setAttribute('data-drw-imm-pane', '');
      if (center) center.setAttribute('data-drw-imm-chat', '');
      if (sidebar) sidebar.setAttribute('data-drw-imm-sidebar', '');
      if (bottom) bottom.setAttribute('data-drw-imm-bottom', '');
      document.documentElement.setAttribute('data-drw-immersive', '');
      document.documentElement.removeAttribute('data-drw-imm-chat');
      setSoloReader(true);
      try {
        const saved = parseFloat(localStorage.getItem('deepread.immChatWidth.v1'));
        const max = Math.max(320, window.innerWidth - 360);
        const width = Number.isFinite(saved) && saved > 0 ? saved : 460;
        document.documentElement.style.setProperty('--drw-imm-chat-width', clamp(width, 320, max) + 'px');
      } catch (error) { /* default width */ }
      try { window.dispatchEvent(new Event('drw-immersive-chat')); } catch (error) { /* no listeners */ }
      const root = document.documentElement;
      if (root.requestFullscreen) {
        try { root.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (error) { /* CSS-only immersive */ }
      }
      if (runtime.overlay) runtime.overlay.toast(tr('immersive.on'), 'ok');
      scheduleLayoutCapture('enter');
    }

    /** Collect the geometry that decides the immersive split; stored on the host for diagnosis. */
    function captureLayout(label) {
      if (typeof document === 'undefined' || !bridge.sessionId) return;
      try {
        const frame = document.querySelector('[data-rightbar-col]')?.parentElement;
        const right = document.querySelector('[data-rightbar-col]');
        const center = right && right.previousElementSibling;
        const sidebar = center && center.previousElementSibling;
        const panel = document.querySelector('[data-rightbar-col] [data-sidebar-right-panel]');
        const viewer = document.querySelector('[data-drw-reader]');
        const rect = (node) => {
          if (!node) return null;
          const box = node.getBoundingClientRect();
          return { x: Math.round(box.left), y: Math.round(box.top), w: Math.round(box.width), h: Math.round(box.height) };
        };
        const style = (node) => {
          if (!node) return null;
          const computed = getComputedStyle(node);
          return {
            display: computed.display, position: computed.position, width: computed.width,
            left: computed.left, right: computed.right, gridColumn: computed.gridColumn,
            gridTemplateColumns: computed.gridTemplateColumns, overflow: computed.overflow,
          };
        };
        const data = {
          inner: [window.innerWidth, window.innerHeight],
          frame: rect(frame), frameStyle: style(frame),
          sidebar: rect(sidebar), center: rect(center), centerStyle: style(center),
          right: rect(right), rightStyle: style(right),
          panel: rect(panel), panelStyle: style(panel),
          viewer: rect(viewer),
          attrs: {
            immersive: document.documentElement.getAttribute('data-drw-immersive'),
            chat: document.documentElement.getAttribute('data-drw-imm-chat'),
            chatWidth: getComputedStyle(document.documentElement).getPropertyValue('--drw-imm-chat-width'),
          },
        };
        hostPost('layoutDebug', { label, clientVersion: CLIENT_VERSION, data });
      } catch (error) {
        reportClientError(error, 'captureLayout');
      }
    }
    function scheduleLayoutCapture(label) {
      if (typeof requestAnimationFrame !== 'function') return;
      requestAnimationFrame(() => requestAnimationFrame(() => captureLayout(label)));
    }
    function setImmersiveChatWidth(width) {
      if (typeof document === 'undefined' || !document.documentElement || typeof window === 'undefined') return;
      const max = Math.max(320, window.innerWidth - 360);
      const next = clamp(Number(width) || 460, 320, max);
      document.documentElement.style.setProperty('--drw-imm-chat-width', next + 'px');
      try { localStorage.setItem('deepread.immChatWidth.v1', String(next)); } catch (error) { /* in-memory only */ }
    }

    /** Float the conversation over the full-page reader, or put it away again. */
    function toggleImmersiveChat(force) {
      if (typeof document === 'undefined' || !document.documentElement) return;
      const root = document.documentElement;
      if (!root.hasAttribute('data-drw-immersive')) return;
      const open = force === true ? true : force === false ? false : root.getAttribute('data-drw-imm-chat') !== 'open';
      if (open) root.setAttribute('data-drw-imm-chat', 'open');
      else root.removeAttribute('data-drw-imm-chat');
      try { window.dispatchEvent(new Event('drw-immersive-chat')); } catch (error) { /* no listeners */ }
      scheduleLayoutCapture(open ? 'chat-open' : 'chat-close');
    }

    function exitImmersive() {
      if (typeof document === 'undefined' || !document.documentElement) return;
      for (const selector of ['[data-drw-imm-frame]', '[data-drw-imm-pane]', '[data-drw-imm-chat]', '[data-drw-imm-sidebar]', '[data-drw-imm-bottom]']) {
        document.querySelectorAll(selector).forEach((node) => {
          node.removeAttribute('data-drw-imm-frame');
          node.removeAttribute('data-drw-imm-pane');
          node.removeAttribute('data-drw-imm-chat');
          node.removeAttribute('data-drw-imm-sidebar');
          node.removeAttribute('data-drw-imm-bottom');
        });
      }
      document.documentElement.removeAttribute('data-drw-immersive');
      document.documentElement.removeAttribute('data-drw-imm-chat');
      setSoloReader(true);
      try { window.dispatchEvent(new Event('drw-immersive-chat')); } catch (error) { /* no listeners */ }
      if (document.fullscreenElement && document.exitFullscreen) {
        try { document.exitFullscreen().catch(() => {}); } catch (error) { /* already out */ }
      }
      scheduleLayoutCapture('exit');
    }
    function activeBook() {
      for (const controller of runtime.controllers.values()) {
        if (controller.isVisible && controller.isVisible()) return library.get(controller.bookId);
      }
      return undefined;
    }

    async function hostPost(op, payload, sessionOverride) {
      const sessionId = sessionOverride || bridge.sessionId;
      if (!sessionId) return { ok: false, error: 'no-session' };
      try {
        const response = await fetch(HOST_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ op, sessionId, ...payload }),
        });
        return await response.json();
      } catch (error) {
        return { ok: false, error: 'offline' };
      }
    }

    /** Report a client-side failure to the host so it can be diagnosed from the session. */
    function reportClientError(error, where) {
      try {
        const active = activeBook();
        hostPost('clientError', {
          message: error && error.message ? String(error.message) : String(error),
          stack: error && error.stack ? String(error.stack) : '',
          where: where || '',
          bookId: active ? active.id : '',
        });
      } catch (ignored) { /* diagnostics must never break the panel */ }
    }

    let stateTimer = 0;
    function bookMeta(book) {
      return { id: book.id, name: book.name, title: book.title, kind: book.kind, totalChapters: book.totalChapters };
    }
    function chapterIndexForHost(book) {
      return book.kind === 'pdf' || book.kind === 'sheet' ? Math.max(0, book.page - 1) : book.currentChapterIndex;
    }
    /** Publish the reader's position to the host so the spoiler-free system prompt can follow it. */
    function publishState(book) {
      if (!book) return;
      if (!bridge.sessionId) return;
      const current = chapterIndexForHost(book);
      const notes = (book.highlights || [])
        .filter((highlight) => (highlight.chapterIndex || 0) <= current)
        .slice(-60)
        .map((highlight) => ({
          chapterIndex: highlight.chapterIndex || 0,
          color: highlight.color,
          text: String(highlight.text || '').slice(0, 1200),
          note: String(highlight.note || '').slice(0, 1200),
        }))
        .filter((note) => note.text || note.note);
      clearTimeout(stateTimer);
      stateTimer = setTimeout(() => {
        hostPost('state', {
          book: bookMeta(book),
          chapterIndex: current,
          chapterTitle: book.chapterTitle || '',
          percent: book.percent || 0,
          spoiler: settings.getSpoiler(),
          notes,
          clientVersion: CLIENT_VERSION,
        });
      }, 260);
    }
    function publishUnlocked(book, chapters) {
      if (!book || !chapters || chapters.length === 0 || !bridge.sessionId) return;
      const allowed = chapters
        .filter((chapter) => chapter && chapter.index <= chapterIndexForHost(book))
        .map((chapter) => ({ index: chapter.index, title: chapter.title || '', text: String(chapter.text || '').slice(0, 60000) }))
        .filter((chapter) => chapter.text);
      if (allowed.length === 0) return;
      hostPost('unlock', { bookId: book.id, chapters: allowed });
    }

    function currentWhere(book) {
      if (!book) return '';
      if (book.kind === 'pdf') return tr('common.page', { n: book.page });
      return book.chapterTitle || tr('common.chapter', { n: book.currentChapterIndex + 1 });
    }

    function buildAskMessage(book, text, note) {
      const spoiler = settings.getSpoiler();
      const title = book ? (book.title || book.name) : tr('tab.title');
      const lines = [
        tr('ask.context', { book: title }),
        book ? tr('ask.progress', { where: currentWhere(book), percent: book.percent || 0 }) : '',
        tr(spoiler ? 'ask.spoilerOn' : 'ask.spoilerOff'),
        '',
        tr('ask.quote'),
        String(text || '').slice(0, MAX_SELECTION),
      ];
      if (note && note.trim()) lines.push('', tr('ask.thought'), note.trim());
      lines.push('', tr('note.askPrompt'));
      return lines.filter((line) => line !== undefined).join('\n');
    }

    /** Send a passage + thought to the main chat; returns whether the composer accepted it. */
    function askAI(book, text, note) {
      const actions = bridge.actions;
      if (!actions) {
        if (runtime.overlay) runtime.overlay.toast(tr('note.noSession'), 'error');
        return false;
      }
      const message = buildAskMessage(book, text, note);
      let ok = false;
      try {
        ok = !!actions.insertText(message, actions.captureInsertion());
        if (ok) actions.submit();
      } catch (error) {
        console.error('deepread: ask failed', error);
      }
      if (ok) {
        if (book) {
          const essence = [...(book.essence || []), {
            id: newId(), quote: String(text || '').slice(0, 800), note: String(note || '').slice(0, 800), createdAt: Date.now(),
          }].slice(-40);
          library.patch(book.id, { essence });
        }
        if (immersiveActive()) toggleImmersiveChat(true);
        else setSoloReader(false);
        if (runtime.overlay) runtime.overlay.toast(tr('note.askSent'), 'ok');
      } else if (runtime.overlay) {
        runtime.overlay.toast(tr('note.noSession'), 'error');
      }
      return ok;
    }

    function makeHighlight(partial) {
      return {
        id: newId(),
        color: 'amber',
        note: '',
        text: '',
        kind: 'text',
        chapterIndex: 0,
        chapterTitle: '',
        page: 1,
        rects: [],
        cfi: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        ...partial,
      };
    }
    function shouldHaveAi(highlight) {
      return Boolean(highlight && (highlight.color === 'sky' || (highlight.note && String(highlight.note).trim())));
    }

    const aiInsights = (() => {
      const byBook = new Map();
      const listeners = new Set();
      const autoBackfilled = new Set();
      const emit = () => { for (const fn of listeners) { try { fn(); } catch {} } };

      async function loadBook(bookId, bookObj) {
        if (!bookId || typeof fetch !== 'function') return;
        try {
          const res = await fetch(HOST_ROUTE + '?ai=1&bookId=' + encodeURIComponent(bookId), { credentials: 'same-origin' });
          const data = await res.json();
          if (data && data.ok && data.insights) {
            byBook.set(bookId, data.insights);
            emit();
            const targetBook = bookObj || (typeof library !== 'undefined' && library.get ? library.get(bookId) : null);
            if (targetBook && !autoBackfilled.has(bookId)) {
              autoBackfilled.add(bookId);
              processPending(targetBook);
            }
          }
        } catch {}
      }

      function get(bookId, highlightId) {
        const b = byBook.get(bookId);
        return b && highlightId ? b[highlightId] : undefined;
      }

      function enqueue(book, highlight) {
        if (!book || !highlight || !highlight.id || !shouldHaveAi(highlight) || typeof fetch !== 'function') return;
        const cur = byBook.get(book.id) || {};
        byBook.set(book.id, { ...cur, [highlight.id]: { ...(cur[highlight.id] || {}), status: 'processing', updatedAt: Date.now() } });
        emit();
        fetch(HOST_ROUTE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            op: 'aiProcess',
            sessionId: bridge.sessionId || 'default',
            book: { id: book.id, title: book.title, name: book.name, kind: book.kind, percent: book.percent },
            highlight,
            allHighlights: (book.highlights || []).slice(-30).map((item) => ({
              id: item.id, color: item.color, text: item.text, note: item.note, chapterIndex: item.chapterIndex, chapterTitle: item.chapterTitle,
            })),
          }),
        }).then(() => {
          [1800, 4200, 8500, 16000].forEach((ms) => setTimeout(() => loadBook(book.id), ms));
        }).catch(() => {});
      }

      function needsBackfill(item, r) {
        if (!shouldHaveAi(item)) return false;
        if (!r || !r.answer) return !(r && r.status === 'processing' && Date.now() - (r.updatedAt || 0) < 60000);
        return r.status === 'error';
      }

      function processPending(book) {
        if (!book || !Array.isArray(book.highlights)) return 0;
        const cur = byBook.get(book.id) || {};
        const pending = book.highlights.filter((item) => needsBackfill(item, cur[item.id]));
        if (pending.length === 0) return 0;
        pending.forEach((item, idx) => {
          setTimeout(() => enqueue(book, item), idx * 150);
        });
        return pending.length;
      }

      return {
        get,
        loadBook,
        enqueue,
        processPending,
        shouldHaveAi,
        needsBackfill,
        subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
      };
    })();

    const themeClusters = (() => {
      let state = { updatedAt: 0, totalItems: 0, themes: [], obsidianSynced: false, loading: false, error: '' };
      const listeners = new Set();
      const emit = () => { listeners.forEach((fn) => { try { fn(state); } catch {} }); };

      async function load() {
        try {
          const res = await fetch(`${HOST_ROUTE}?themes=1`);
          const json = await res.json();
          if (json && json.ok) {
            state = {
              ...state,
              updatedAt: json.updatedAt || 0,
              totalItems: json.totalItems || 0,
              themes: Array.isArray(json.themes) ? json.themes : [],
              obsidianSynced: !!json.obsidianSynced,
              error: '',
            };
            emit();
          }
        } catch {}
      }

      async function cluster(allBooks) {
        state = { ...state, loading: true, error: '' };
        emit();
        try {
          const payloadBooks = (Array.isArray(allBooks) ? allBooks : []).map((b) => ({
            id: b.id,
            title: b.title || b.name,
            name: b.name,
            highlights: Array.isArray(b.highlights) ? b.highlights : [],
          }));
          const res = await fetch(HOST_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              op: 'clusterThemes',
              sessionId: bridge.sessionId || 'default',
              books: payloadBooks,
            }),
          });
          const json = await res.json();
          if (json && json.ok) {
            state = {
              updatedAt: json.updatedAt || Date.now(),
              totalItems: json.totalItems || 0,
              themes: Array.isArray(json.themes) ? json.themes : [],
              obsidianSynced: !!json.obsidianSynced,
              loading: false,
              error: '',
            };
          } else {
            state = { ...state, loading: false, error: (json && json.error) || '聚类失败' };
          }
        } catch (err) {
          state = { ...state, loading: false, error: String(err && err.message || err) };
        }
        emit();
        return state;
      }

      return {
        get: () => state,
        load,
        cluster,
        subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
      };
    })();

    const questionBook = (() => {
      let state = { updatedAt: 0, questions: [], loading: false, scanningId: '', error: '' };
      const listeners = new Set();
      const emit = () => { listeners.forEach((fn) => { try { fn(state); } catch {} }); };

      async function load() {
        try {
          const res = await fetch(`${HOST_ROUTE}?questions=1`, { credentials: 'same-origin' });
          const json = await res.json();
          if (json && json.ok) {
            state = {
              ...state,
              updatedAt: json.updatedAt || 0,
              questions: Array.isArray(json.questions) ? json.questions : [],
              error: '',
            };
            emit();
          }
        } catch {}
      }

      async function scanClues(allBooks, questionId) {
        state = { ...state, loading: !questionId, scanningId: questionId || '', error: '' };
        emit();
        try {
          const payloadBooks = (Array.isArray(allBooks) ? allBooks : []).map((b) => ({
            id: b.id,
            title: b.title || b.name,
            name: b.name,
            highlights: Array.isArray(b.highlights) ? b.highlights : [],
          }));
          const res = await fetch(HOST_ROUTE, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              op: 'syncQuestions',
              sessionId: bridge.sessionId || 'default',
              books: payloadBooks,
              questionId: questionId || '',
            }),
          });
          const json = await res.json();
          if (json && json.ok) {
            state = {
              updatedAt: json.updatedAt || Date.now(),
              questions: Array.isArray(json.questions) ? json.questions : [],
              loading: false,
              scanningId: '',
              error: '',
            };
          } else {
            state = { ...state, loading: false, scanningId: '', error: (json && json.error) || '线索扫描失败' };
          }
        } catch (err) {
          state = { ...state, loading: false, scanningId: '', error: String(err && err.message || err) };
        }
        emit();
        return state;
      }

      async function update(questionId, patch) {
        try {
          const res = await fetch(HOST_ROUTE, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              op: 'updateQuestion',
              sessionId: bridge.sessionId || 'default',
              questionId,
              ...(patch || {}),
            }),
          });
          const json = await res.json();
          if (json && json.ok) {
            state = {
              ...state,
              updatedAt: json.updatedAt || Date.now(),
              questions: Array.isArray(json.questions) ? json.questions : state.questions,
              error: '',
            };
            emit();
          }
        } catch {}
      }

      return {
        get: () => state,
        load,
        scanClues,
        update,
        subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
      };
    })();

    function addHighlight(bookId, highlight) {
      const book = library.get(bookId);
      if (!book) return undefined;
      library.patch(bookId, { highlights: [...book.highlights, highlight], lastOpenedAt: Date.now() }, { immediate: true });
      const updated = library.get(bookId);
      publishState(updated);
      aiInsights.enqueue(updated, highlight);
      return highlight;
    }
    function updateHighlight(bookId, highlightId, patch) {
      const book = library.get(bookId);
      if (!book) return undefined;
      const highlights = book.highlights.map((highlight) =>
        highlight.id === highlightId ? { ...highlight, ...patch, updatedAt: Date.now() } : highlight);
      library.patch(bookId, { highlights }, { immediate: true });
      const updated = library.get(bookId);
      publishState(updated);
      const target = highlights.find((highlight) => highlight.id === highlightId);
      if (target) aiInsights.enqueue(updated, target);
      return target;
    }
    async function deleteHighlight(bookId, highlightId) {
      const book = library.get(bookId);
      if (!book) return;
      library.patch(bookId, { highlights: book.highlights.filter((highlight) => highlight.id !== highlightId) }, { immediate: true });
      publishState(library.get(bookId));
      await links.load().catch(() => {});
      const doomed = links.items.filter((link) =>
        (link.fromBookId === bookId && link.fromHighlightId === highlightId)
        || (link.toBookId === bookId && link.toHighlightId === highlightId));
      for (const link of doomed) await links.remove(link.id);
    }

    function commitProgress(book, patch) {
      if (!book) return undefined;
      const next = library.patch(book.id, { ...patch, lastOpenedAt: Date.now() });
      publishState(next);
      return next;
    }

    function useBook(bookId) {
      const [book, setBook] = useState(() => library.get(bookId));
      useEffect(() => {
        let alive = true;
        const sync = () => { if (alive) setBook(library.get(bookId)); };
        sync();
        const off = library.subscribe(sync);
        library.load().then(sync).catch(() => {});
        return () => { alive = false; off(); };
      }, [bookId]);
      return book;
    }

    function useLibraryData() {
      const [, tick] = useState(0);
      useEffect(() => {
        let alive = true;
        const bump = () => { if (alive) tick((value) => value + 1); };
        const offLibrary = library.subscribe(bump);
        const offLinks = links.subscribe(bump);
        Promise.all([library.load(), links.load()]).then(bump).catch((error) => console.error('deepread: load failed', error));
        return () => { alive = false; offLibrary(); offLinks(); };
      }, []);
      return { books: library.books, links: links.items };
    }

    function useSpoiler() {
      const [, tick] = useState(0);
      useEffect(() => settings.subscribe(() => tick((value) => value + 1)), []);
      return settings.getSpoiler();
    }

    function useSkin() {
      const [, tick] = useState(0);
      useEffect(() => settings.subscribe(() => tick((value) => value + 1)), []);
      return settings.getSkin();
    }

    function useLayout() {
      const [, tick] = useState(0);
      useEffect(() => settings.subscribe(() => tick((value) => value + 1)), []);
      return settings.getLayout();
    }
