    const EPUB_SKIP = new Set(['script', 'style', 'svg', 'img', 'image', 'audio', 'video', 'iframe', 'object', 'head', 'nav']);
    const EPUB_LEAF = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'pre', 'dt', 'dd', 'figcaption', 'td', 'th', 'caption']);
    function epubText(node) {
      if (node.nodeType === 3) return node.nodeValue;
      if (node.nodeType !== 1) return '';
      const tag = node.localName ? node.localName.toLowerCase() : '';
      if (EPUB_SKIP.has(tag)) return '';
      return Array.from(node.childNodes).map(epubText).join('');
    }
    function epubBlocks(root, out) {
      for (const node of Array.from(root.childNodes)) {
        if (node.nodeType === 3) {
          const text = node.nodeValue.replace(/\s+/g, ' ').trim();
          if (text) out.push({ tag: 'p', text });
        } else if (node.nodeType === 1) {
          const tag = node.localName ? node.localName.toLowerCase() : '';
          if (EPUB_SKIP.has(tag)) continue;
          if (EPUB_LEAF.has(tag)) {
            const raw = epubText(node);
            const text = tag === 'pre' ? raw.replace(/\s+$/, '') : raw.replace(/\s+/g, ' ').trim();
            if (text.trim()) out.push({ tag, text });
          } else {
            epubBlocks(node, out);
          }
        }
      }
    }
    function parseMarkup(text, type) {
      const doc = new DOMParser().parseFromString(text, type);
      return doc.getElementsByTagName('parsererror').length > 0 ? undefined : doc;
    }
    function zipDir(path) {
      const index = path.lastIndexOf('/');
      return index < 0 ? '' : path.slice(0, index + 1);
    }
    function zipResolve(base, href) {
      const parts = (base + decodeURIComponent(href.split('#')[0])).split('/');
      const stack = [];
      for (const part of parts) {
        if (part === '..') stack.pop();
        else if (part !== '.' && part !== '') stack.push(part);
      }
      return stack.join('/');
    }
    /** Read an EPUB archive into ordered chapters of text blocks (fallback and host-sync source). */
    async function parseEpub(buffer) {
      const JSZip = await loadChunk('./client.jszip.js');
      const zip = await JSZip.loadAsync(buffer);
      const container = zip.file('META-INF/container.xml');
      if (!container) throw new Error('missing container.xml');
      const containerDoc = parseMarkup(await container.async('string'), 'application/xml');
      const rootfile = containerDoc && containerDoc.getElementsByTagName('rootfile')[0];
      const opfPath = rootfile && rootfile.getAttribute('full-path');
      const opfFile = opfPath && zip.file(opfPath);
      if (!opfFile) throw new Error('missing package document');
      const opf = parseMarkup(await opfFile.async('string'), 'application/xml');
      if (!opf) throw new Error('invalid package document');
      const base = zipDir(opfPath);
      const manifest = {};
      for (const item of Array.from(opf.getElementsByTagName('item'))) manifest[item.getAttribute('id')] = item.getAttribute('href');
      const titleNode = opf.getElementsByTagName('dc:title')[0];
      const chapters = [];
      let total = 0;
      let truncated = false;
      for (const ref of Array.from(opf.getElementsByTagName('itemref'))) {
        const href = manifest[ref.getAttribute('idref')];
        const file = href && zip.file(zipResolve(base, href));
        if (!file) continue;
        const raw = await file.async('string');
        const doc = parseMarkup(raw, 'application/xhtml+xml') || parseMarkup(raw, 'text/html');
        if (!doc) continue;
        const blocks = [];
        epubBlocks(doc.body || doc.documentElement, blocks);
        if (blocks.length === 0) continue;
        const kept = [];
        for (const block of blocks) {
          if (total + block.text.length > MAX_TEXT_CHARS) { truncated = true; break; }
          total += block.text.length;
          kept.push(block);
        }
        if (kept.length > 0) chapters.push(kept);
        if (truncated) break;
      }
      if (chapters.length === 0) throw new Error('no readable text (the book may be protected)');
      return { title: titleNode ? titleNode.textContent.trim() : '', chapters, truncated, chars: total };
    }

    /** Links inside a book page: the sandboxed page cannot open windows itself, so web links open from here. */
    function openBookLink(event) {
      const link = event.target && event.target.closest && event.target.closest('a[href]');
      const href = link && link.getAttribute('href');
      if (!href || !/^(https?:|mailto:)/i.test(href)) return;
      event.preventDefault();
      window.open(href, '_blank', 'noopener,noreferrer');
    }

    function TocList(props) {
      const activeTitle = String(props.activeTitle || '').trim();
      return props.items.map((item, index) => {
        const label = (item.label || tr('chapter.untitled')).trim();
        const isCurrent = Boolean(activeTitle && label && label === activeTitle);
        return h(React.Fragment, { key: index }, [
          h('button', {
            key: 'b', type: 'button',
            className: 'drw-toc-item' + (isCurrent ? ' is-active' : ''),
            'aria-current': isCurrent ? 'true' : undefined,
            title: (item.label || '').trim(),
            style: { paddingLeft: 8 + props.depth * 13 }, onClick: () => props.onPick(item),
          }, label),
          item.subitems && item.subitems.length > 0 && h(TocList, { key: 's', items: item.subitems, depth: props.depth + 1, activeTitle, onPick: props.onPick }),
        ]);
      });
    }

    function flattenToc(items, depth, out) {
      for (const item of items || []) {
        out.push({ label: item.label, href: item.href, depth });
        if (item.subitems && item.subitems.length) flattenToc(item.subitems, depth + 1, out);
      }
      return out;
    }

    function withTimeout(promise, ms, message) {
      let timer = 0;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      });
      return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
    }

    /** Plain text of one spine section, used only for the spoiler-safe host sync. */
    async function epubChapterText(book, index) {
      const section = book.spine.get(index);
      if (!section) return '';
      try {
        const raw = await section.load(book.load.bind(book));
        if (raw && typeof raw === 'object' && raw.body) return (raw.body.textContent || '').replace(/\s+/g, ' ').trim();
        if (typeof raw === 'string') {
          const doc = parseMarkup(raw, 'application/xhtml+xml') || parseMarkup(raw, 'text/html');
          if (doc && doc.body) return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
        }
      } catch (error) { /* fall through to the cached section document */ }
      if (section.document && section.document.body) return (section.document.body.textContent || '').replace(/\s+/g, ' ').trim();
      return '';
    }

    /** The book itself: epub.ts lays the sections out as one scrolling or paged column of sandboxed pages. */
    function EpubStage(props) {
      const { book, mode, fontPct, fontFamily, skin, initialCfi, initialHref, highlights, notesVisible, activeNoteId, onLocation, onSelection, onHighlightClick, onNoteSelect, onFail, onReady, apiRef } = props;
      const hostRef = useRef(null);
      const renditionRef = useRef(null);
      const applyRef = useRef(() => {});
      const renderNotesRef = useRef(() => {});
      const notesLayerRef = useRef(null);
      const notesVisibleRef = useRef(notesVisible !== false);
      const activeNoteIdRef = useRef(activeNoteId || null);
      notesVisibleRef.current = notesVisible !== false;
      activeNoteIdRef.current = activeNoteId || null;
      const lastRef = useRef({ index: 0, href: '', cfi: '' });
      const highlightsRef = useRef(highlights);
      highlightsRef.current = highlights;
      const fontFamilyRef = useRef(fontFamily);
      fontFamilyRef.current = fontFamily;
      const callbacks = useRef({ onLocation, onSelection, onHighlightClick, onNoteSelect, onFail, onReady });
      callbacks.current = { onLocation, onSelection, onHighlightClick, onNoteSelect, onFail, onReady };
      const fontRule = (value) => 'body,body p,body div,body span,body li,body blockquote,body td{font-family:' + fontFamilyCss(value) + ' !important;}'

      useEffect(() => {
        const host = hostRef.current;
        if (!host) return undefined;
        const size = () => ({ width: Math.max(1, host.clientWidth), height: Math.max(1, host.clientHeight) });
        const rendition = book.renderTo(host, {
          ...size(),
          flow: mode === 'paged' ? 'paginated' : 'scrolled',
          manager: mode === 'paged' ? 'default' : 'continuous',
          spread: 'auto',
          allowScriptedContent: false,
        });
        renditionRef.current = rendition;
        if (apiRef) apiRef.current = {
          display: (target) => Promise.resolve(rendition.display(target)).catch(() => {}),
          next: () => { try { rendition.next(); } catch (error) { /* no next section */ } },
          previous: () => { try { rendition.prev(); } catch (error) { /* no previous section */ } },
        };
        const frames = [];
        const applied = [];
        let readySent = false;
        const markReady = () => {
          if (readySent) return;
          readySent = true;
          clearTimeout(timer);
          callbacks.current.onReady();
        };
        let timer = setTimeout(() => callbacks.current.onFail(), 12000);
        let noteFrame = 0;
        const noteCleanups = [];
        function renderNotes() {
          const host = hostRef.current;
          if (!host) return;
          let layer = notesLayerRef.current;
          if (layer && !layer.isConnected) layer = null;
          if (!layer) {
            layer = document.createElement('div');
            layer.className = 'drw-epub-note-layer';
            notesLayerRef.current = layer;
            host.appendChild(layer);
          }
          layer.textContent = '';
          if (!notesVisibleRef.current) return;
          const notes = (highlightsRef.current || []).filter((highlight) => highlight.cfi && highlight.note && highlight.note.trim());
          if (notes.length === 0) return;
          const hostRect = host.getBoundingClientRect();
          for (const highlight of notes) {
            let range;
            try { range = rendition.getRange(highlight.cfi); } catch (error) { range = null; }
            if (!range) continue;
            let rect;
            try {
              const rects = Array.from(range.getClientRects ? range.getClientRects() : []).filter((item) => item.width > 0 && item.height > 0);
              rect = rects.length > 0
                ? rects.reduce((best, item) => (item.right > best.right ? item : best), rects[0])
                : range.getBoundingClientRect();
            } catch (error) { continue; }
            if (!rect || (!rect.width && !rect.height)) continue;
            const doc = range.startContainer && range.startContainer.ownerDocument;
            const frame = doc && doc.defaultView && doc.defaultView.frameElement;
            if (!frame) continue;
            const frameRect = frame.getBoundingClientRect();
            const left = frameRect.left - hostRect.left + rect.right + 8;
            const top = frameRect.top - hostRect.top + rect.top;
            if (top < -40 || top > host.clientHeight + 40) continue;
            const marker = document.createElement('button');
            marker.type = 'button';
            marker.className = 'drw-epub-note-marker' + (activeNoteIdRef.current === highlight.id ? ' is-open' : '');
            marker.textContent = 'note';
            marker.title = highlight.note;
            marker.style.left = left + 'px';
            marker.style.top = top + 'px';
            marker.addEventListener('click', (event) => {
              event.preventDefault();
              event.stopPropagation();
              callbacks.current.onNoteSelect(highlight);
            });
            layer.appendChild(marker);
          }
        }
        renderNotesRef.current = renderNotes;
        const onHostScroll = () => {
          if (noteFrame) cancelAnimationFrame(noteFrame);
          noteFrame = requestAnimationFrame(renderNotes);
        };
        host.addEventListener('scroll', onHostScroll, { capture: true, passive: true });
        let applyFrame = 0;
        let lastAppliedKey = '';
        const apply = (force) => {
          if (applyFrame) cancelAnimationFrame(applyFrame);
          applyFrame = requestAnimationFrame(() => {
            applyFrame = 0;
            const list = highlightsRef.current || [];
            const nextKey = list.map((item) => item.id + ':' + item.color + ':' + (item.note ? 1 : 0)).join('|');
            if (!force && nextKey === lastAppliedKey && applied.length === list.filter((x) => x.cfi).length) {
              if (noteFrame) cancelAnimationFrame(noteFrame);
              noteFrame = requestAnimationFrame(renderNotes);
              return;
            }
            lastAppliedKey = nextKey;
            const annotations = rendition.annotations;
            for (const cfi of applied) {
              try { annotations.remove(cfi, 'highlight'); } catch (error) { /* already gone */ }
            }
            applied.length = 0;
            for (const highlight of list) {
              if (!highlight.cfi) continue;
              try {
                annotations.highlight(highlight.cfi, { id: highlight.id }, (event) => {
                  if (event && event.preventDefault) event.preventDefault();
                  callbacks.current.onHighlightClick(highlight);
                }, 'drw-epub-hl', {
                  fill: highlightTone(highlight).fill,
                  'fill-opacity': '0.36',
                  'mix-blend-mode': 'multiply',
                });
                applied.push(highlight.cfi);
              } catch (error) { /* a CFI from another edition cannot be anchored here */ }
            }
            if (noteFrame) cancelAnimationFrame(noteFrame);
            noteFrame = requestAnimationFrame(renderNotes);
          });
        };
        applyRef.current = apply;
        const palette = skinPalette(skin);
        const bodyStyle = mode === 'paged'
          ? { background: palette.bg, color: palette.text, 'font-family': fontFamilyCss(fontFamily), 'line-height': '1.8', 'letter-spacing': '0.01em', 'overflow-wrap': 'break-word', 'box-sizing': 'border-box', padding: '4px 18px !important' }
          : { background: palette.bg, color: palette.text, 'font-family': fontFamilyCss(fontFamily), 'line-height': '1.85', 'letter-spacing': '0.01em', 'overflow-wrap': 'break-word', 'max-width': '42em', margin: '0 auto !important', padding: '28px 40px !important' };
        rendition.themes.default({
          html: { background: palette.bg },
          body: bodyStyle,
          p: { 'line-height': '1.85', 'margin-bottom': '0.9em' },
          'h1,h2,h3': { 'line-height': '1.35', 'margin-top': '1.4em', 'margin-bottom': '0.6em' },
          img: { 'max-width': '100% !important', height: 'auto !important', 'border-radius': '6px' },
          a: { color: palette.link },
          '::selection': { background: 'rgba(47,124,246,.30)' },
        });
        rendition.themes.fontSize(fontPct + '%');
        rendition.themes.font(fontFamilyCss(fontFamily));
        rendition.hooks.content.register((contents) => {
          const doc = contents.document;
          if (doc && doc.head) {
            let fontStyle = doc.querySelector('style[data-drw-font]');
            if (!fontStyle) {
              fontStyle = doc.createElement('style');
              fontStyle.setAttribute('data-drw-font', '1');
              doc.head.appendChild(fontStyle);
            }
            fontStyle.textContent = fontRule(fontFamilyRef.current);
          }
          const frame = doc.defaultView && doc.defaultView.frameElement;
          if (frame) { readerFrames.add(frame); frames.push(frame); }
          doc.addEventListener('pointerdown', () => frameEvents.emit('down'));
          doc.addEventListener('pointerup', () => frameEvents.emit('up'));
          const onNoteScroll = () => {
            if (noteFrame) cancelAnimationFrame(noteFrame);
            noteFrame = requestAnimationFrame(renderNotes);
          };
          doc.addEventListener('scroll', onNoteScroll, true);
          if (doc.defaultView) doc.defaultView.addEventListener('scroll', onNoteScroll, true);
          noteCleanups.push(() => {
            doc.removeEventListener('scroll', onNoteScroll, true);
            if (doc.defaultView) doc.defaultView.removeEventListener('scroll', onNoteScroll, true);
          });
          doc.addEventListener('selectionchange', () => {
            try {
              const selection = doc.defaultView.getSelection();
              if (selection && !selection.isCollapsed && selection.rangeCount > 0) {
                let cfi = '';
                try { cfi = contents.cfiFromRange(selection.getRangeAt(0)); } catch (error) { cfi = ''; }
                if (cfi) {
                  callbacks.current.onSelection({
                    cfi, text: selection.toString(), index: lastRef.current.index, href: lastRef.current.href,
                  });
                }
              }
            } catch (error) { /* the frame was torn down mid-selection */ }
            frameEvents.emit('change');
          });
          doc.addEventListener('click', openBookLink);
          doc.addEventListener('keydown', (event) => {
            if (mode !== 'paged') return;
            if (event.key === 'ArrowRight' || event.key === 'PageDown') {
              event.preventDefault();
              try { rendition.next(); } catch (error) { /* no next section */ }
            } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
              event.preventDefault();
              try { rendition.prev(); } catch (error) { /* no previous section */ }
            }
          });
        });
        rendition.on('relocated', (location) => {
          markReady();
          const start = (location && location.start) || {};
          lastRef.current = { index: start.index || 0, href: start.href || '', cfi: start.cfi || '', displayed: start.displayed || null };
          callbacks.current.onLocation(lastRef.current);
          apply();
        });
        rendition.on('selected', (cfiRange, contents) => {
          try {
            const text = contents.window.getSelection().toString().replace(/\r\n?/g, '\n').trim();
            if (text) callbacks.current.onSelection({ cfi: cfiRange, text, index: lastRef.current.index, href: lastRef.current.href });
          } catch (error) { /* a collapsed selection has nothing to send */ }
        });
        rendition.on('rendered', () => { markReady(); apply(true); });
        const target = initialCfi || initialHref || undefined;
        let displayed = false;
        let displayDone = false;
        let lastW = 0;
        let lastH = 0;
        let resizeTimer = 0;
        let recoverTimer = 0;
        const safeResize = (width, height) => {
          if (width < 40 || height < 40 || !rendition.manager) return;
          if (Math.abs(width - lastW) < 2 && Math.abs(height - lastH) < 2) return;
          lastW = width;
          lastH = height;
          try { rendition.resize(width, height); } catch (error) { /* resized again on the next change */ }
          clearTimeout(recoverTimer);
          recoverTimer = setTimeout(() => {
            if (!renditionRef.current) return;
            try {
              const contents = rendition.getContents();
              const anchor = lastRef.current.cfi || lastRef.current.href || target;
              if ((!contents || contents.length === 0 || mode !== 'paged') && anchor) {
                rendition.display(anchor).catch(() => {});
              }
            } catch (error) { /* ignore */ }
          }, 180);
        };
        const runDisplay = () => {
          if (displayed) return;
          const cur = size();
          if (cur.width < 40 || cur.height < 40) return;
          displayed = true;
          lastW = cur.width;
          lastH = cur.height;
          try { rendition.resize(cur.width, cur.height); } catch (error) { /* ignore */ }
          Promise.resolve(rendition.display(target)).then(() => {
            displayDone = true;
            markReady();
            apply();
            requestAnimationFrame(() => {
              const next = size();
              safeResize(next.width, next.height);
            });
          }).catch(() => {
            clearTimeout(timer);
            callbacks.current.onFail();
          });
        };
        runDisplay();
        const observer = typeof ResizeObserver === 'function'
          ? new ResizeObserver(() => {
            if (!displayed) { runDisplay(); return; }
            if (!displayDone || !rendition.manager) return;
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
              const next = size();
              safeResize(next.width, next.height);
              if (noteFrame) cancelAnimationFrame(noteFrame);
              noteFrame = requestAnimationFrame(renderNotes);
            }, 90);
          })
          : null;
        if (observer) observer.observe(host);
        return () => {
          clearTimeout(timer);
          clearTimeout(resizeTimer);
          clearTimeout(recoverTimer);
          if (applyFrame) cancelAnimationFrame(applyFrame);
          if (noteFrame) cancelAnimationFrame(noteFrame);
          try { host.removeEventListener('scroll', onHostScroll, true); } catch (error) { /* ignore */ }
          noteCleanups.forEach((cleanup) => { try { cleanup(); } catch (error) { /* frame already gone */ } });
          if (notesLayerRef.current) { try { notesLayerRef.current.remove(); } catch (error) { /* removed with the host */ } }
          notesLayerRef.current = null;
          if (observer) observer.disconnect();
          frames.forEach((frame) => readerFrames.delete(frame));
          renditionRef.current = null;
          if (apiRef) apiRef.current = null;
          try { rendition.destroy(); } catch (error) { /* already torn down */ }
        };
      }, [book, mode]);

      useEffect(() => {
        renderNotesRef.current();
      }, [notesVisible, activeNoteId]);

      useEffect(() => {
        if (renditionRef.current) renditionRef.current.themes.fontSize(fontPct + '%');
      }, [fontPct]);

      useEffect(() => {
        const rendition = renditionRef.current;
        if (!rendition) return;
        rendition.themes.font(fontFamilyCss(fontFamily));
        rendition.getContents().forEach((contents) => {
          const doc = contents.document;
          if (!doc || !doc.head) return;
          let fontStyle = doc.querySelector('style[data-drw-font]');
          if (!fontStyle) {
            fontStyle = doc.createElement('style');
            fontStyle.setAttribute('data-drw-font', '1');
            doc.head.appendChild(fontStyle);
          }
          fontStyle.textContent = fontRule(fontFamily);
        });
      }, [fontFamily]);

      useEffect(() => {
        const rendition = renditionRef.current;
        if (!rendition) return;
        const palette = skinPalette(skin);
        rendition.themes.default({
          html: { background: palette.bg },
          body: { background: palette.bg, color: palette.text, 'font-family': fontFamilyCss(fontFamily) },
          a: { color: palette.link },
        });
      }, [skin]);

      useEffect(() => {
        applyRef.current();
      }, [highlights]);

      return h('div', { ref: hostRef, className: 'drw-epub-host' });
    }

    /** A docked note inspector; the EPUB page shrinks instead of being covered. */
    function EpubNotePanel(props) {
      const { book, note, onClose, onEdit } = props;
      const [, bumpAi] = useState(0);
      useEffect(() => {
        if (!book || !book.id) return undefined;
        aiInsights.loadBook(book.id, book);
        return aiInsights.subscribe(() => bumpAi((v) => v + 1));
      }, [book && book.id]);
      const allowAi = aiInsights.shouldHaveAi(note);
      const ai = allowAi && book ? aiInsights.get(book.id, note.id) : undefined;
      return h('aside', { className: 'drw-note-panel', role: 'complementary', 'aria-label': tr('rail.title') }, [
        h('div', { key: 'h', className: 'drw-note-panel-head' }, [
          h('span', { key: 't', className: 'drw-note-panel-title' }, [h(Icon, { key: 'i', name: 'note', size: 14 }), tr('rail.title')]),
          h(IconButton, { key: 'x', label: tr('rail.close'), onClick: onClose }, h(Icon, { name: 'x' })),
        ]),
        note.text && h('div', { key: 'q', className: 'drw-note-panel-quote' }, selectionQuote(note.text, 240)),
        note.note && h('div', { key: 'b', className: 'drw-note-panel-body' }, note.note),
        ai && (ai.status === 'processing' || ai.answer || (ai.links && ai.links.length > 0)) && h('div', { key: 'ai', className: 'drw-ai-box', style: { margin: '6px 0' } }, [
          ai.status === 'processing' && h('div', { key: 'p', className: 'drw-ai-badge' }, '✨ AI 正在后台分析…'),
          ai.answer && h('div', { key: 'a' }, [h('strong', { key: 't' }, '✨ AI 解答：'), h('span', { key: 'c' }, ai.answer)]),
          ai.links && ai.links.length > 0 && h('div', { key: 'l', className: 'drw-ai-links', style: { marginTop: 4 } }, ai.links.map((lk, idx) => h('div', { key: idx }, '🔗 ' + lk.target + '（' + lk.relation + '）：' + lk.reason))),
        ]),
        h('div', { key: 'f', className: 'drw-note-panel-foot' }, [
          h('button', { key: 'e', type: 'button', className: 'drw-note-panel-edit', onClick: onEdit }, h(Icon, { name: 'edit', size: 12 }), tr('rail.edit')),
        ]),
      ]);
    }

    /** EPUB books: laid out by epub.ts with the book's own styles and images. A book the library cannot show falls back to plain text. */
    function EpubViewer(props) {
      const { book } = props;
      const skin = useSkin();
      const [reloadKey, setReloadKey] = useState(0);
      const [tocOpen, setTocOpen] = useState(false);
      const [drawer, setDrawer] = useState(null);
      const [fallback, setFallback] = useState(null);
      const [layoutReady, setLayoutReady] = useState(false);
      const [notesVisible, setNotesVisible] = useState(() => {
        try { return localStorage.getItem('deepread.noteMarkers') !== '0'; } catch (error) { return true; }
      });
      const [activeNoteId, setActiveNoteId] = useState(null);
      const toggleNotes = () => {
        const next = !notesVisible;
        setNotesVisible(next);
        try { localStorage.setItem('deepread.noteMarkers', next ? '1' : '0'); } catch (error) { /* in-memory only */ }
        if (!next) setActiveNoteId(null);
      };
      const stageApiRef = useRef(null);
      const pendingRef = useRef(null);
      const lastLocation = useRef({ index: book.currentChapterIndex || 0, href: '', cfi: book.cfi, title: book.chapterTitle });
      const bookRef = useRef(book);
      bookRef.current = book;
      const chapterTexts = useRef(new Map());
      const published = useRef(new Set());
      const totalChaptersRef = useRef(book.totalChapters || 1);
      const spineWeightsRef = useRef(null);
      const [state, data] = useStoredFile(book, `${reloadKey}:${book.mode || 'scroll'}`, async (stored) => {
        try {
          const { ePub } = await loadChunk('./client.epub.js');
          const epubBook = ePub(stored);
          [epubBook.opened, epubBook.ready, ...Object.values(epubBook.loaded || {})].forEach((promise) => {
            if (promise && typeof promise.catch === 'function') promise.catch(() => {});
          });
          await withTimeout(epubBook.ready, 12000, 'EPUB ready timeout');
          const navigation = await withTimeout(epubBook.loaded.navigation, 5000, 'EPUB navigation timeout');
          const title = epubBook.packaging && epubBook.packaging.metadata && epubBook.packaging.metadata.title;
          const cover = book.cover ? '' : await extractEpubCover(epubBook);
          return {
            book: epubBook, stored,
            toc: (navigation && navigation.toc) || [],
            title: title ? String(title).trim() : '',
            cover,
            total: epubBook.spine ? epubBook.spine.length : 0,
          };
        } catch (error) {
          return { text: await parseEpub(stored) };
        }
      }, tr);

      useEffect(() => () => {
        if (data && data.book) { try { data.book.destroy(); } catch (error) { /* already torn down */ } }
      }, [data]);

      useEffect(() => {
        setLayoutReady(false);
        pendingRef.current = null;
        chapterTexts.current = new Map();
        published.current = new Set();
      }, [book.id, reloadKey]);

      useEffect(() => {
        if (!data || !data.book || layoutReady || fallback) return undefined;
        const guard = setTimeout(() => {
          parseEpub(data.stored).then(setFallback, () => setLayoutReady(true));
        }, 12500);
        return () => clearTimeout(guard);
      }, [data, layoutReady, fallback]);

      useEffect(() => {
        if (!data || !data.book) return;
        totalChaptersRef.current = data.total || (data.book.spine ? data.book.spine.length : 1);
        const patch = {
          totalChapters: Math.max(1, data.total || 1),
          title: data.title || book.title,
        };
        if (data.cover && !book.cover) patch.cover = data.cover;
        library.patch(book.id, patch);
      }, [data]);

      const chapterTitleFor = useCallback((href) => {
        if (!data || !data.toc) return '';
        const needle = String(href || '').split('#')[0];
        let found = '';
        const walk = (items) => {
          for (const item of items || []) {
            const candidate = String(item.href || '').split('#')[0];
            if (candidate && needle && (candidate === needle || needle.endsWith(candidate) || candidate.endsWith(needle))) {
              found = (item.label || '').trim();
              return;
            }
            if (item.subitems && item.subitems.length) walk(item.subitems);
            if (found) return;
          }
        };
        walk(data.toc);
        return found;
      }, [data]);

      const computeEpubPercent = useCallback((index, displayed) => {
        const total = totalChaptersRef.current || 1;
        const weights = spineWeightsRef.current;
        if (Array.isArray(weights) && weights.length === total) {
          let sum = 0;
          for (let i = 0; i < weights.length; i += 1) sum += weights[i];
          if (sum > 0) {
            let before = 0;
            for (let i = 0; i < index && i < weights.length; i += 1) before += weights[i];
            const frac = (displayed && displayed.total > 1) ? clamp((displayed.page - 1) / displayed.total, 0, 1) : 0;
            return clamp(Math.round(((before + (weights[index] || 0) * frac) / sum) * 100), 0, 100);
          }
        }
        return clamp(Math.round((index / Math.max(1, total - 1)) * 100), 0, 100);
      }, []);

      useEffect(() => {
        if (!data || !data.book || !data.book.spine) return undefined;
        let cancelled = false;
        spineWeightsRef.current = null;
        const total = data.total || data.book.spine.length || 0;
        if (total <= 0) return undefined;
        (async () => {
          const weights = new Array(total).fill(0);
          for (let i = 0; i < total; i += 1) {
            if (cancelled) return;
            let text = chapterTexts.current.get(i);
            if (text === undefined) {
              try { text = await epubChapterText(data.book, i); } catch { text = ''; }
              chapterTexts.current.set(i, text);
            }
            weights[i] = Math.max(20, (text || '').length);
          }
          if (cancelled) return;
          spineWeightsRef.current = weights;
          const loc = lastLocation.current;
          const pct = computeEpubPercent(loc.index || 0, loc.displayed || null);
          if (pct !== (bookRef.current && bookRef.current.percent)) {
            commitProgress(bookRef.current, { percent: pct });
          }
        })();
        return () => { cancelled = true; };
      }, [data, computeEpubPercent]);

      const onLocation = useCallback((location) => {
        const index = Math.max(0, location.index || 0);
        const title = chapterTitleFor(location.href) || tr('common.chapter', { n: index + 1 });
        lastLocation.current = { index, href: location.href, cfi: location.cfi, title, displayed: location.displayed || null };
        commitProgress(bookRef.current, {
          currentChapterIndex: index,
          chapterTitle: title,
          cfi: location.cfi || bookRef.current.cfi,
          percent: computeEpubPercent(index, location.displayed || null),
        });
      }, [chapterTitleFor, computeEpubPercent]);

      useEffect(() => {
        if (!data || !data.book) return undefined;
        let cancelled = false;
        const index = lastLocation.current.index;
        const startTimer = setTimeout(() => {
          if (cancelled) return;
          (async () => {
            const batch = [];
            for (let chapter = 0; chapter <= Math.min(index, UNLOCK_CHAPTER_CAP - 1); chapter += 1) {
              if (published.current.has(chapter)) continue;
              let text = chapterTexts.current.get(chapter);
              if (text === undefined) {
                try { text = await epubChapterText(data.book, chapter); } catch (error) { text = ''; }
                chapterTexts.current.set(chapter, text);
              }
              published.current.add(chapter);
              if (!text) continue;
              batch.push({ index: chapter, title: chapterTitleFor(data.book.spine.get(chapter) && data.book.spine.get(chapter).href) || tr('common.chapter', { n: chapter + 1 }), text: text.slice(0, 60000) });
              if (batch.length >= 4) break;
              if (cancelled) return;
            }
            if (!cancelled && batch.length > 0) publishUnlocked(bookRef.current, batch);
          })();
        }, 1200);
        return () => { cancelled = true; clearTimeout(startTimer); };
      }, [data, book.currentChapterIndex]);

      /* Selection controller for the floating toolbar. */
      useEffect(() => {
        const controller = {
          bookId: book.id,
          isVisible: () => {
            const node = document.querySelector('[data-drw-book="' + book.id + '"]');
            return !!node && node.getClientRects().length > 0;
          },
          getSelection() {
            const pending = pendingRef.current;
            if (!pending || !pending.cfi) return null;
            return {
              text: pending.text.slice(0, MAX_SELECTION), kind: 'epub',
              chapterIndex: pending.index, chapterTitle: chapterTitleFor(pending.href) || tr('common.chapter', { n: pending.index + 1 }),
              page: pending.index + 1, cfi: pending.cfi,
            };
          },
          async createHighlight(color, note, selection) {
            const highlight = makeHighlight({
              bookId: book.id, color, note: note || '', text: selection.text, kind: 'epub',
              chapterIndex: selection.chapterIndex, chapterTitle: selection.chapterTitle,
              page: (selection.chapterIndex || 0) + 1, cfi: selection.cfi,
            });
            addHighlight(book.id, highlight);
            return highlight;
          },
          jumpTo(highlight) {
            if (highlight.cfi && stageApiRef.current) stageApiRef.current.display(highlight.cfi);
          },
          seek(ratio) {
            const total = totalChaptersRef.current || 1;
            const r = clamp(ratio, 0, 1);
            let targetIndex = clamp(Math.round(r * Math.max(0, total - 1)), 0, Math.max(0, total - 1));
            const weights = spineWeightsRef.current;
            if (Array.isArray(weights) && weights.length === total) {
              let sum = 0;
              for (let i = 0; i < weights.length; i += 1) sum += weights[i];
              if (sum > 0) {
                const targetChars = r * sum;
                let acc = 0;
                for (let i = 0; i < weights.length; i += 1) {
                  acc += weights[i];
                  if (acc >= targetChars || i === weights.length - 1) { targetIndex = i; break; }
                }
              }
            }
            const item = data && data.book && data.book.spine && data.book.spine.get(targetIndex);
            if (item && stageApiRef.current) stageApiRef.current.display(item.href);
          },
          openEditor(highlight) {
            if (runtime.overlay) runtime.overlay.openEditor(bookRef.current, highlight);
          },
          next() { if (stageApiRef.current) stageApiRef.current.next(); },
          previous() { if (stageApiRef.current) stageApiRef.current.previous(); },
          isPaged() { return (bookRef.current.mode || 'scroll') === 'paged'; },
        };
        runtime.controllers.set(book.id, controller);
        return () => { runtime.controllers.delete(book.id); };
      }, [book.id, chapterTitleFor]);

      useEffect(() => {
        if ((book.mode || 'scroll') !== 'paged') return undefined;
        const onKey = (event) => {
          const target = event.target;
          if (!target || typeof target.closest !== 'function' || !target.closest('[data-drw-book]')) return;
          if (target.closest('input,textarea,[contenteditable]')) return;
          if (event.key === 'ArrowRight' || event.key === 'PageDown') {
            event.preventDefault();
            if (stageApiRef.current) stageApiRef.current.next();
          } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
            event.preventDefault();
            if (stageApiRef.current) stageApiRef.current.previous();
          }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [book.mode]);

      const reading = !!(data && data.book) && !fallback;
      const text = fallback || (data && data.text);
      const onFail = () => {
        parseEpub(data.stored).then(setFallback, () => {});
      };
      const stepFont = (delta) => library.patch(book.id, { fontPct: clamp(book.fontPct + delta, 60, 220) });
      const mode = book.mode || 'scroll';
      const onMode = (next) => {
        if (next === mode) return;
        library.patch(book.id, { mode: next, cfi: lastLocation.current.cfi || book.cfi }, { immediate: true });
      };
      const status = reading
        ? (book.chapterTitle || tr('common.chapter', { n: (book.currentChapterIndex || 0) + 1 })) + ' · ' + (book.percent || 0) + '%'
        : (text ? tr('viewer.chars', { count: text.chars }) : '');

      const stage = reading && h(EpubStage, {
        key: book.id + ':' + mode,
        book: data.book, mode,
        fontPct: book.fontPct || 100,
        fontFamily: book.fontFamily,
        skin,
        initialCfi: book.cfi,
        initialHref: data.book.spine && data.book.spine.get(book.currentChapterIndex || 0) && data.book.spine.get(book.currentChapterIndex || 0).href,
        highlights: book.highlights || [],
        notesVisible,
        activeNoteId,
        onLocation,
        onSelection: (selection) => { pendingRef.current = selection; },
        onHighlightClick: (highlight) => controllerOpen(book, highlight),
        onNoteSelect: (highlight) => setActiveNoteId(highlight.id),
        onFail,
        onReady: () => setLayoutReady(true),
        apiRef: stageApiRef,
      });
      const activeNote = activeNoteId ? (book.highlights || []).find((highlight) => highlight.id === activeNoteId) : null;
      const notePanel = activeNote
        ? h(EpubNotePanel, {
          key: 'note-panel',
          book,
          note: activeNote,
          onClose: () => setActiveNoteId(null),
          onEdit: () => { if (runtime.overlay) runtime.overlay.openEditor(book, activeNote); },
        })
        : null;

      return h(ViewerFrame, {
        book, state, ready: !!data,
        overlay: notePanel,
        notePanel: !!activeNote,
        loadingKey: reading ? 'viewer.epubLoading' : 'viewer.loadingText',
        status,
        onReload: () => { setFallback(null); setTocOpen(false); setDrawer(null); setLayoutReady(false); setReloadKey((n) => n + 1); },
        scrollClass: reading ? 'drw-epub-body' : 'drw-pdf-scroll',
        settings: {
          mode,
          onMode,
          font: true,
          zoom: reading ? {
            value: (book.fontPct || 100) + '%',
            onOut: () => stepFont(-10),
            outDisabled: book.fontPct <= 60,
            onIn: () => stepFont(10),
            inDisabled: book.fontPct >= 220,
          } : null,
          notesToggle: reading ? {
            active: notesVisible,
            label: tr(notesVisible ? 'note.markersHide' : 'note.markersShow'),
            onClick: toggleNotes,
          } : null,
        },
        actions: reading ? [
          h(IconButton, { key: 'toc', disabled: data.toc.length === 0, label: tr('viewer.toc'), active: tocOpen, onClick: () => setTocOpen((value) => !value) }, h(Icon, { name: 'list' })),
        ] : null,
      }, [
        reading
          ? h('div', { key: 'stage', className: 'drw-epub-stage-wrap', 'data-epub-mode': mode }, [
            stage,
            !layoutReady && h('div', { key: 'load', className: 'drw-center', style: { position: 'absolute', inset: 0, background: 'color-mix(in srgb,var(--dsw-alias-bg-base) 82%,transparent)' } }, tr('viewer.epubLoading')),
          ])
          : text && h('div', { key: 'text', className: 'drw-text' }, [
            text.chapters.map((blocks, index) => h('section', { key: index, className: 'drw-epub-chapter' },
              blocks.map((block, i) => (block.tag === 'pre'
                ? h('pre', { key: i, className: 'drw-text' }, block.text)
                : h(/^h[1-6]$/.test(block.tag) ? block.tag : 'p', { key: i }, block.text))))),
            text.truncated && h('div', { key: 'note', className: 'drw-state' }, tr('viewer.truncatedText')),
          ]),
        reading && mode === 'paged' && h('div', { key: 'pager', className: 'drw-pager' }, [
          h(IconButton, { key: 'p', label: tr('viewer.prev'), onClick: () => stageApiRef.current && stageApiRef.current.previous() }, h(Icon, { name: 'chevronLeft' })),
          h('span', { key: 'n' }, (book.chapterTitle || tr('common.chapter', { n: (book.currentChapterIndex || 0) + 1 }))),
          h(IconButton, { key: 'n2', label: tr('viewer.next'), onClick: () => stageApiRef.current && stageApiRef.current.next() }, h(Icon, { name: 'chevronRight' })),
        ]),
        reading && tocOpen && h('div', { key: 'toc', className: 'drw-toc', role: 'navigation', 'aria-label': tr('viewer.toc') },
            h(TocList, {
          items: data.toc,
          depth: 0,
          activeTitle: book.chapterTitle,
          onPick: (item) => {
            setTocOpen(false);
            if (stageApiRef.current) stageApiRef.current.display(item.href);
          },
        })),
        drawer === 'notes' && h(HighlightDrawer, {
          key: 'notes', book, onClose: () => setDrawer(null),
          onJump: (highlight) => { if (highlight.cfi && stageApiRef.current) stageApiRef.current.display(highlight.cfi); setDrawer(null); },
        }),
      ]);
    }
