    /** Load PDF.js once, with its worker served from a Blob URL built from the packaged worker chunk. */
    const loadPdfjs = memoizeAsync(async () => {
      const loader = runtime.require;
      const lib = await loader.async('./client.pdfjs.js');
      const worker = await loader.async('./client.pdfjs-worker.js');
      const url = URL.createObjectURL(new Blob([worker.source], { type: 'text/javascript' }));
      lib.GlobalWorkerOptions.workerSrc = url;
      if (runtime.ctx) runtime.ctx.effect(() => () => URL.revokeObjectURL(url), 'deepread.worker-url');
      return lib;
    });
    const chunkLoaders = {};
    function loadChunk(file) {
      if (!chunkLoaders[file]) chunkLoaders[file] = memoizeAsync(() => Promise.resolve(runtime.require.async(file)));
      return chunkLoaders[file]();
    }

    function PdfPage(props) {
      const { pdf, pageNumber, size, scale, lib, observer, highlights, onHighlightClick, flashId } = props;
      const hostRef = useRef(null);
      const canvasRef = useRef(null);
      const textRef = useRef(null);
      const [near, setNear] = useState(false);
      const width = Math.max(1, Math.floor(size.width * scale));
      const height = Math.max(1, Math.floor(size.height * scale));

      useEffect(() => {
        const node = hostRef.current;
        if (!node || !observer) return undefined;
        observer.watch(node, setNear);
        return () => observer.unwatch(node);
      }, [observer]);

      useEffect(() => {
        const canvas = canvasRef.current;
        const textHost = textRef.current;
        const active = near || !observer;
        if (!active) {
          if (canvas) { canvas.width = 0; canvas.height = 0; }
          if (textHost) textHost.replaceChildren();
          return undefined;
        }
        let cancelled = false;
        let renderTask;
        let textTask;
        (async () => {
          const page = await pdf.getPage(pageNumber);
          if (cancelled) return;
          const viewport = page.getViewport({ scale });
          const ratio = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_CANVAS_PIXELS / (viewport.width * viewport.height)));
          canvas.width = Math.floor(viewport.width * ratio);
          canvas.height = Math.floor(viewport.height * ratio);
          const context = canvas.getContext('2d');
          renderTask = page.render({ canvasContext: context, viewport, transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0] });
          const content = await page.getTextContent();
          if (cancelled) return;
          textHost.replaceChildren();
          textHost.style.setProperty('--scale-factor', String(scale));
          textTask = lib.renderTextLayer({ textContentSource: content, container: textHost, viewport, textDivs: [] });
          const end = document.createElement('div');
          end.className = 'endOfContent';
          textHost.appendChild(end);
          await Promise.all([renderTask.promise, textTask.promise]);
        })().catch((error) => {
          if (error && error.name === 'RenderingCancelledException') return;
          if (!cancelled) console.error('deepread: page render failed', pageNumber, error);
        });
        return () => {
          cancelled = true;
          if (renderTask) renderTask.cancel();
          if (textTask) textTask.cancel();
        };
      }, [near, observer, pdf, pageNumber, scale, lib]);

      const onDown = useCallback((event) => {
        const end = textRef.current && textRef.current.querySelector('.endOfContent');
        if (end && event.target !== textRef.current) end.classList.add('active');
      }, []);
      const onUp = useCallback(() => {
        const end = textRef.current && textRef.current.querySelector('.endOfContent');
        if (end) end.classList.remove('active');
      }, []);

      const marks = [];
      const notePins = [];
      for (const highlight of highlights || []) {
        for (const area of highlight.pages || []) {
          if (area.page !== pageNumber) continue;
          for (const rect of area.rects || []) {
            marks.push({
              key: highlight.id + ':' + marks.length,
              highlight,
              style: {
                left: (rect.x * 100) + '%', top: (rect.y * 100) + '%',
                width: (rect.w * 100) + '%', height: (rect.h * 100) + '%',
              },
            });
          }
          if (highlight.note && area.rects && area.rects.length > 0) {
            const last = area.rects[area.rects.length - 1];
            notePins.push({
              key: 'note:' + highlight.id + ':' + notePins.length,
              highlight,
              style: { left: ((last.x + last.w) * 100) + '%', top: (last.y * 100) + '%' },
            });
          }
        }
      }

      return h('div', {
        ref: hostRef, className: 'drw-page', 'data-drw-page': pageNumber,
        style: { width, height, '--scale-factor': scale },
      }, [
        h('canvas', { key: 'c', ref: canvasRef }),
        h('div', { key: 't', ref: textRef, className: 'textLayer', onMouseDown: onDown, onMouseUp: onUp }),
        h('div', { key: 'h', className: 'drw-hl-layer' }, [
          ...marks.map((mark) => h('div', {
            key: mark.key,
            className: 'drw-hl' + (flashId === mark.highlight.id ? ' drw-hl-flash' : ''),
            'data-color': mark.highlight.color,
            style: mark.style,
            title: mark.highlight.note || mark.highlight.text,
            tabIndex: 0,
            role: 'button',
            'aria-label': mark.highlight.note || mark.highlight.text || tr('viewer.notes'),
            onClick: (event) => { event.stopPropagation(); onHighlightClick(mark.highlight); },
            onKeyDown: (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onHighlightClick(mark.highlight);
              }
            },
          })),
          ...notePins.map((pin) => h('button', {
            key: pin.key, type: 'button', className: 'drw-hl-note-pin', style: pin.style,
            title: pin.highlight.note || tr('rail.title'), 'aria-label': tr('rail.edit'),
            onClick: (event) => { event.stopPropagation(); onHighlightClick(pin.highlight); },
          }, h(Icon, { name: 'note', size: 11 }))),
        ]),
      ]);
    }

    /** Normalized intersects of the live window selection with the PDF page boxes. */
    function pdfSelectionAreas(root) {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;
      const range = selection.getRangeAt(0);
      const pages = Array.from(root.querySelectorAll('[data-drw-page]'));
      let best = null;
      for (const page of pages) {
        const bounds = page.getBoundingClientRect();
        const rects = [];
        for (const rect of range.getClientRects()) {
          const left = Math.max(rect.left, bounds.left);
          const top = Math.max(rect.top, bounds.top);
          const right = Math.min(rect.right, bounds.right);
          const bottom = Math.min(rect.bottom, bounds.bottom);
          if (right - left > 1 && bottom - top > 1) {
            rects.push({
              x: (left - bounds.left) / bounds.width,
              y: (top - bounds.top) / bounds.height,
              w: (right - left) / bounds.width,
              h: (bottom - top) / bounds.height,
            });
          }
        }
        if (rects.length === 0) continue;
        const area = rects.reduce((sum, rect) => sum + rect.w * rect.h, 0);
        if (!best || area > best.area) best = { page: Number(page.dataset.drwPage), rects, area };
      }
      if (!best) return null;
      return { pages: [{ page: best.page, rects: best.rects }], page: best.page };
    }

    /** Distance of an element from the top of a scroll container, independent of the container's own offset. */
    function offsetInScroll(node, element) {
      return element.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop;
    }

    function PdfViewer(props) {
      const { book } = props;
      const [state, setState] = useState({ phase: 'loading', message: '' });
      const [doc, setDoc] = useState(null);
      const [sizes, setSizes] = useState([]);
      const [available, setAvailable] = useState(0);
      const [reloadKey, setReloadKey] = useState(0);
      const [scrollNode, setScrollNode] = useState(null);
      const [lib, setLib] = useState(null);
      const [outline, setOutline] = useState([]);
      const [drawer, setDrawer] = useState(null);
      const [flashId, setFlashId] = useState(null);
      const [currentPage, setCurrentPage] = useState(book.page || 1);
      const observer = useNearObserver(scrollNode);
      const rootRef = useRef(null);
      const restored = useRef(false);
      const sentPages = useRef(new Set());
      const bookRef = useRef(book);
      bookRef.current = book;
      const pageRef = useRef(currentPage);
      pageRef.current = currentPage;

      const zoom = book.zoom === undefined ? 'fit' : book.zoom;
      const first = sizes[0];
      const clampZoom = (value) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
      const scale = zoom === 'fit' ? (first && available > 0 ? clampZoom(available / first.width) : 1) : zoom;
      const mode = book.mode || 'scroll';
      const totalPages = doc ? doc.numPages : Math.max(book.totalChapters || 1, 1);

      useEffect(() => {
        let cancelled = false;
        let task;
        let loaded;
        setState({ phase: 'loading', message: '' });
        setDoc(null);
        setSizes([]);
        setOutline([]);
        restored.current = false;
        sentPages.current = new Set();
        (async () => {
          const [pdfjs, stored] = await Promise.all([loadPdfjs(), library.bytes(book.id)]);
          if (cancelled) return;
          if (!stored) throw new Error(tr('history.missing'));
          const data = new Uint8Array(stored.slice(0));
          task = pdfjs.getDocument({ data, isEvalSupported: false });
          loaded = await task.promise;
          if (cancelled) { loaded.destroy(); return; }
          setLib(pdfjs);
          setDoc(loaded);
          setState({ phase: 'ready', message: '' });
          const measured = [];
          for (let number = 1; number <= loaded.numPages; number += 1) {
            const page = await loaded.getPage(number);
            if (cancelled) return;
            const viewport = page.getViewport({ scale: 1 });
            measured.push({ width: viewport.width, height: viewport.height });
            if (number === 1 || number % 25 === 0 || number === loaded.numPages) setSizes(measured.slice());
          }
          library.patch(book.id, { totalChapters: loaded.numPages, chapterTitle: tr('common.page', { n: pageRef.current }) });
          try {
            const raw = await loaded.getOutline();
            if (raw && !cancelled) {
              const rows = [];
              const walk = (items, depth) => {
                for (const item of items || []) {
                  rows.push({ title: item.title, dest: item.dest, depth });
                  if (item.items && item.items.length) walk(item.items, depth + 1);
                }
              };
              walk(raw, 0);
              const resolved = [];
              for (const row of rows) {
                try {
                  let dest = row.dest;
                  if (typeof dest === 'string') dest = await loaded.getDestination(dest);
                  if (Array.isArray(dest) && dest[0]) {
                    const index = await loaded.getPageIndex(dest[0]);
                    resolved.push({ title: row.title, page: index + 1, depth: row.depth });
                  }
                } catch (error) { /* an unresolvable destination is skipped */ }
              }
              if (!cancelled) setOutline(resolved);
            }
          } catch (error) { /* an outline is optional */ }
        })().catch((error) => {
          if (cancelled) return;
          const password = error && error.name === 'PasswordException';
          setState({ phase: 'error', message: password ? tr('viewer.password') : describe(error, tr('viewer.failed')) });
        });
        return () => {
          cancelled = true;
          if (loaded) loaded.destroy();
          else if (task) task.destroy();
        };
      }, [book.id, reloadKey]);

      useEffect(() => {
        const node = scrollNode;
        if (!node) return undefined;
        const update = () => setAvailable(Math.max(0, node.clientWidth - PAGE_INSET * 2));
        update();
        const resize = new ResizeObserver(update);
        resize.observe(node);
        return () => resize.disconnect();
      }, [scrollNode]);

      /* Restore the saved page once, then leave scrolling to the user. */
      useEffect(() => {
        if (!doc || sizes.length === 0 || mode !== 'scroll' || restored.current) return;
        restored.current = true;
        requestAnimationFrame(() => {
          const node = scrollNode;
          const target = node && node.querySelector('[data-drw-page="' + (book.page || 1) + '"]');
          if (node && target) node.scrollTop = Math.max(0, offsetInScroll(node, target) - 8);
        });
      }, [doc, sizes, mode, scrollNode]);

      useEffect(() => {
        if (mode === 'paged') setCurrentPage(clamp(book.page || 1, 1, totalPages));
      }, [mode, book.id]);

      const goPage = useCallback((page, options) => {
        const next = clamp(Math.trunc(page), 1, totalPages);
        setCurrentPage(next);
        if (!options || options.persist !== false) {
          const percent = Math.round((next / totalPages) * 100);
          commitProgress(bookRef.current, {
            page: next, currentChapterIndex: next - 1, chapterTitle: tr('common.page', { n: next }), percent,
          });
        }
        if (mode === 'scroll' && scrollNode) {
          const target = scrollNode.querySelector('[data-drw-page="' + next + '"]');
          if (target) scrollNode.scrollTop = Math.max(0, offsetInScroll(scrollNode, target) - 8);
        }
      }, [totalPages, mode, scrollNode]);

      const onScroll = useCallback(() => {
        const node = scrollNode;
        if (!node) return;
        const pages = Array.from(node.querySelectorAll('[data-drw-page]'));
        let active = 1;
        for (const page of pages) {
          if (offsetInScroll(node, page) - node.scrollTop <= 90) active = Number(page.dataset.drwPage);
          else break;
        }
        if (active !== pageRef.current) {
          setCurrentPage(active);
          const max = node.scrollHeight - node.clientHeight;
          commitProgress(bookRef.current, {
            page: active, currentChapterIndex: active - 1,
            chapterTitle: tr('common.page', { n: active }),
            percent: Math.round((active / totalPages) * 100),
            scrollRatio: max > 0 ? clamp(node.scrollTop / max, 0, 1) : 0,
          });
        }
      }, [scrollNode, totalPages]);

      /* Publish newly reached pages to the host: the bytes stay here, only the text the reader has reached leaves. */
      useEffect(() => {
        if (!doc || !currentPage) return undefined;
        let cancelled = false;
        (async () => {
          const batch = [];
          let chars = 0;
          const last = Math.min(currentPage, UNLOCK_PAGE_CAP, doc.numPages);
          for (let page = 1; page <= last; page += 1) {
            if (sentPages.current.has(page)) continue;
            try {
              const node = await doc.getPage(page);
              const content = await node.getTextContent();
              const text = content.items.map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join('').trim();
              sentPages.current.add(page);
              if (!text) continue;
              batch.push({ index: page - 1, title: tr('common.page', { n: page }), text: text.slice(0, UNLOCK_PAGE_CHARS) });
              chars += Math.min(text.length, UNLOCK_PAGE_CHARS);
              if (chars >= UNLOCK_TOTAL_CHARS) break;
            } catch (error) { /* a page without a text layer contributes nothing */ }
            if (cancelled) return;
          }
          if (!cancelled && batch.length > 0) publishUnlocked(bookRef.current, batch);
        })();
        return () => { cancelled = true; };
      }, [doc, currentPage]);

      /* Selection controller: the global floating toolbar asks this viewer to turn a selection into a highlight. */
      useEffect(() => {
        const controller = {
          bookId: book.id,
          isVisible: () => {
            const node = rootRef.current;
            const page = node && node.querySelector('[data-drw-page]');
            return !!page && page.isConnected && page.getClientRects().length > 0;
          },
          getSelection() {
            const node = rootRef.current;
            if (!node) return null;
            const areas = pdfSelectionAreas(node);
            if (!areas) return null;
            const text = window.getSelection().toString().replace(/\r\n?/g, '\n').trim();
            if (!text) return null;
            return {
              text: text.slice(0, MAX_SELECTION), kind: 'pdf',
              chapterIndex: areas.page - 1, chapterTitle: tr('common.page', { n: areas.page }),
              page: areas.page, pages: areas.pages,
            };
          },
          async createHighlight(color, note, selection) {
            const highlight = makeHighlight({
              bookId: book.id, color, note: note || '', text: selection.text, kind: 'pdf',
              chapterIndex: selection.chapterIndex, chapterTitle: selection.chapterTitle,
              page: selection.page, pages: selection.pages,
            });
            addHighlight(book.id, highlight);
            return highlight;
          },
          jumpTo(highlight) {
            goPage(highlight.page || 1);
            setFlashId(highlight.id);
            setTimeout(() => setFlashId(null), 1300);
          },
          seek(ratio) {
            const targetPage = clamp(Math.round(1 + clamp(ratio, 0, 1) * Math.max(0, totalPages - 1)), 1, totalPages);
            goPage(targetPage);
          },
          openEditor(highlight) {
            if (runtime.overlay) runtime.overlay.openEditor(bookRef.current, highlight);
          },
          next() { goPage(pageRef.current + 1); },
          previous() { goPage(pageRef.current - 1); },
          isPaged() { return mode === 'paged'; },
        };
        runtime.controllers.set(book.id, controller);
        return () => { runtime.controllers.delete(book.id); };
      }, [book.id, mode, goPage]);

      useEffect(() => {
        if (mode !== 'paged') return undefined;
        const onKey = (event) => {
          const target = event.target;
          if (!target || typeof target.closest !== 'function' || !target.closest('[data-drw-book]')) return;
          if (target.closest('input,textarea,[contenteditable]')) return;
          if (event.key === 'ArrowRight' || event.key === 'PageDown') {
            event.preventDefault();
            goPage(pageRef.current + 1);
          } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
            event.preventDefault();
            goPage(pageRef.current - 1);
          }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [mode, goPage]);

      const stepZoom = (direction) => {
        const base = Math.round(scale * 100) / 100;
        library.patch(book.id, { zoom: clampZoom(direction > 0 ? base * 1.25 : base / 1.25) });
      };
      const highlights = book.highlights || [];
      const onMode = (next) => {
        library.patch(book.id, { mode: next, page: pageRef.current }, { immediate: true });
      };
      const status = doc ? tr('book.page', { page: currentPage, total: totalPages }) : '';

      return h(ViewerFrame, {
        book, state, ready: !!doc, status,
        loadingKey: 'viewer.loading',
        onReload: () => setReloadKey((n) => n + 1),
        scrollClass: mode === 'paged' ? 'drw-paged' : 'drw-pdf-scroll',
        scrollProps: mode === 'paged' ? {} : { ref: setScrollNode, onScroll },
        settings: {
          mode,
          onMode,
          font: false,
          zoom: {
            value: Math.round(scale * 100) + '%',
            onOut: () => stepZoom(-1),
            outDisabled: !doc,
            onIn: () => stepZoom(1),
            inDisabled: !doc,
            onFit: () => library.patch(book.id, { zoom: 'fit' }),
            fitDisabled: !doc || zoom === 'fit',
          },
        },
        actions: [
          h(IconButton, { key: 'toc', disabled: outline.length === 0, label: tr('viewer.toc'), active: drawer === 'toc', onClick: () => setDrawer(drawer === 'toc' ? null : 'toc') }, h(Icon, { name: 'list' })),
        ],
      }, [
        h('div', { key: 'root', ref: rootRef, style: { display: 'contents' } },
          mode === 'scroll'
            ? h('div', { className: 'drw-pages' }, sizes.length === 0 ? null : Array.from({ length: doc ? doc.numPages : 0 }, (_, index) => h(PdfPage, {
              key: index + 1, pdf: doc, pageNumber: index + 1, size: sizes[index] || first, scale, lib, observer,
              highlights, flashId, onHighlightClick: (highlight) => controllerOpen(book, highlight),
            })))
            : sizes.length === 0 ? null : h(PdfPage, {
              key: 'page-' + currentPage, pdf: doc, pageNumber: clamp(currentPage, 1, doc.numPages),
              size: sizes[currentPage - 1] || first, scale, lib, observer: null,
              highlights, flashId, onHighlightClick: (highlight) => controllerOpen(book, highlight),
            })),
        mode === 'paged' && h('div', { key: 'pager', className: 'drw-pager' }, [
          h(IconButton, { key: 'p', disabled: currentPage <= 1, label: tr('viewer.prev'), onClick: () => goPage(currentPage - 1) }, h(Icon, { name: 'chevronLeft' })),
          h('span', { key: 'n' }, currentPage + ' / ' + totalPages),
          h(IconButton, { key: 'n2', disabled: currentPage >= totalPages, label: tr('viewer.next'), onClick: () => goPage(currentPage + 1) }, h(Icon, { name: 'chevronRight' })),
        ]),
        drawer === 'toc' && h('div', { key: 'toc', className: 'drw-drawer', role: 'navigation', 'aria-label': tr('viewer.toc') }, [
          h('div', { key: 'h', className: 'drw-drawer-head' }, [h('span', null, tr('viewer.toc')), h(IconButton, { label: tr('action.cancel'), onClick: () => setDrawer(null) }, h(Icon, { name: 'x' }))]),
          ...outline.map((row, index) => h('button', {
            key: index, type: 'button', className: 'drw-toc-item',
            style: { paddingLeft: 8 + row.depth * 12 }, onClick: () => { goPage(row.page); setDrawer(null); },
          }, row.title)),
        ]),
        drawer === 'notes' && h(HighlightDrawer, {
          key: 'notes', book, onClose: () => setDrawer(null),
          onJump: (highlight) => { const c = runtime.controllers.get(book.id); if (c) c.jumpTo(highlight); setDrawer(null); },
        }),
      ]);
    }

    function controllerOpen(book, highlight) {
      const controller = runtime.controllers.get(book.id);
      if (controller && controller.openEditor) controller.openEditor(highlight);
      else if (runtime.overlay) runtime.overlay.openEditor(book, highlight);
    }

    /** Highlight list drawer shared by the PDF and EPUB viewers. */
    function HighlightDrawer(props) {
      const { book, onClose, onJump } = props;
      const items = (book.highlights || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return h('div', { className: 'drw-drawer', role: 'dialog', 'aria-label': tr('viewer.notes') }, [
        h('div', { key: 'h', className: 'drw-drawer-head' }, [
          h('span', null, tr('viewer.notes') + ' · ' + items.length),
          h(IconButton, { key: 'x', label: tr('action.cancel'), onClick: onClose }, h(Icon, { name: 'x' })),
        ]),
        items.length === 0
          ? h('div', { key: 'empty', className: 'drw-state' }, tr('notes.empty'))
          : items.map((highlight) => h('button', {
            key: highlight.id, type: 'button', className: 'drw-note-item',
            style: { '--drw-tone': highlightTone(highlight).fill },
            onClick: () => onJump(highlight),
          }, [
            h('span', { key: 'b', className: 'drw-note-bar' }),
            h('span', { key: 'm', className: 'drw-note-main' }, [
              h('span', { key: 'q', className: 'drw-note-quote' }, highlight.text || highlight.note),
              highlight.note && h('span', { key: 'n', className: 'drw-note-thought' }, highlight.note),
              h('span', { key: 'meta', className: 'drw-note-meta' }, [
                h('span', { key: 'w' }, chapterLabel(highlight)),
                h('span', { key: 'c' }, tr(COLOR_LABEL_KEY[highlight.color] || 'color.amber')),
              ]),
            ]),
          ])),
      ]);
    }
