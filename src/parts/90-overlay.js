    /** The current text selection when it lies entirely inside one of this plugin's readers, in the page or a book frame. */
    function readReaderSelection() {
      const own = window.getSelection();
      if (own && own.rangeCount > 0 && !own.isCollapsed) {
        const found = describeSelection(own, null);
        if (found) return found;
      }
      for (const frame of Array.from(readerFrames)) {
        if (!frame.isConnected) { readerFrames.delete(frame); continue; }
        let inner = null;
        try { inner = frame.contentDocument && frame.contentDocument.getSelection(); } catch (error) { inner = null; }
        if (inner && inner.rangeCount > 0 && !inner.isCollapsed) {
          const found = describeSelection(inner, frame);
          if (found) return found;
        }
      }
      return null;
    }

    function describeSelection(selection, frame) {
      let range;
      try { range = selection.getRangeAt(0); } catch (error) { return null; }
      let element = frame;
      if (!frame) {
        const node = range.commonAncestorContainer;
        element = node.nodeType === 1 ? node : node.parentElement;
        if (!element || !element.closest) return null;
      }
      if (!element.closest('[data-drw-reader]')) return null;
      if (!frame) {
        for (const edge of [selection.anchorNode, selection.focusNode]) {
          const host = edge && (edge.nodeType === 1 ? edge : edge.parentElement);
          if (host && host.closest && host.closest('.drw-toolbar')) return null;
        }
      }
      const owner = element.closest('[data-drw-book]');
      const bookId = owner && owner.getAttribute('data-drw-book');
      if (!bookId) return null;
      const controller = runtime.controllers.get(bookId);
      if (!controller) return null;
      const info = controller.getSelection();
      if (!info) return null;
      let text = String(selection.toString() || info.text || '').replace(/\r\n?/g, '\n').trim();
      if (!text) return null;
      if (text.length > MAX_SELECTION) text = text.slice(0, MAX_SELECTION);
      const rects = range.getClientRects();
      const rect = rects.length > 0 ? rects[rects.length - 1] : range.getBoundingClientRect();
      if (!rect || (rect.width === 0 && rect.height === 0)) return null;
      const offset = frame ? frame.getBoundingClientRect() : { left: 0, top: 0 };
      const last = { top: rect.top + offset.top, bottom: rect.bottom + offset.top, right: rect.right + offset.left };
      if (last.bottom < 0 || last.top > window.innerHeight) return null;
      if (frame) {
        const view = frame.closest('.drw-epub-body');
        const bounds = view && view.getBoundingClientRect();
        if (bounds && (last.bottom < bounds.top || last.top > bounds.bottom)) return null;
      }
      const width = 286;
      const left = Math.max(8, Math.min(last.right - 40, window.innerWidth - width - 8));
      const below = last.bottom + 8;
      const top = below + TOOLBAR_HEIGHT > window.innerHeight ? Math.max(8, last.top - TOOLBAR_HEIGHT - 8) : below;
      return { text, left, top, bookId, info: { ...info, text }, controller, sessionId: owner.getAttribute('data-sidebar-right-session') };
    }

    function clearReaderSelections() {
      const selection = window.getSelection();
      if (selection) selection.removeAllRanges();
      readerFrames.forEach((frame) => {
        try {
          const inner = frame.contentDocument && frame.contentDocument.getSelection();
          if (inner) inner.removeAllRanges();
        } catch (error) { /* a frame that is gone has nothing to clear */ }
      });
    }

    function selectionQuote(text, cap) {
      const value = String(text || '').replace(/\s+/g, ' ').trim();
      return value.length > (cap || 260) ? value.slice(0, cap || 260) + '…' : value;
    }

    /** Local cross-book resonance, shown while editing a thought. */
    function useSuggestions(book, highlight) {
      const [rows, setRows] = useState([]);
      useEffect(() => {
        if (!book || !highlight || !highlight.id) { setRows([]); return undefined; }
        const query = `${highlight.text || ''} ${highlight.note || ''}`;
        if (query.trim().length < 6) { setRows([]); return undefined; }
        const timer = setTimeout(() => {
          setRows(suggestLinks(book, highlight, 4));
        }, 220);
        return () => clearTimeout(timer);
      }, [book && book.id, highlight && highlight.id, highlight && highlight.text, highlight && highlight.note]);
      return rows;
    }

    function NoteEditor(props) {
      const { editor, onClose, onSaved, onDeleted } = props;
      const book = library.get(editor.bookId);
      const [color, setColor] = useState(editor.color || 'amber');
      const [note, setNote] = useState(editor.note || '');
      const [saving, setSaving] = useState(false);
      const [error, setError] = useState('');
      const text = editor.text || '';
      const existing = editor.highlightId ? (book && book.highlights.find((highlight) => highlight.id === editor.highlightId)) : undefined;
      const draft = useMemo(() => (existing
        ? { ...existing, note, color }
        : { id: '', text, note, color, kind: editor.kind || 'text', chapterIndex: editor.chapterIndex || 0, chapterTitle: editor.chapterTitle || '' }), [existing, note, color, text, editor]);
      const suggestions = useSuggestions(book, existing ? draft : undefined);
      const [, bumpAi] = useState(0);
      useEffect(() => {
        if (!book) return undefined;
        aiInsights.loadBook(book.id, book);
        return aiInsights.subscribe(() => bumpAi((v) => v + 1));
      }, [book && book.id]);
      const ai = existing && book ? aiInsights.get(book.id, existing.id) : undefined;

      useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [onClose]);

      const save = async () => {
        if (!book) return;
        setSaving(true);
        setError('');
        try {
          if (existing) {
            updateHighlight(book.id, existing.id, { note, color });
            onSaved();
          } else {
            const controller = runtime.controllers.get(book.id);
            if (!controller) throw new Error(tr('error.generic'));
            const created = await controller.createHighlight(color, note, { ...editor.selection, text });
            onSaved(created);
          }
        } catch (err) {
          setError(describe(err, tr('error.generic')));
        } finally {
          setSaving(false);
        }
      };
      const remove = async () => {
        if (!book || !existing) return;
        setSaving(true);
        try {
          await deleteHighlight(book.id, existing.id);
          onDeleted();
        } finally {
          setSaving(false);
        }
      };
      const send = () => {
        if (!book) return;
        const ok = askAI(book, text, note);
        if (ok) onClose();
      };

      return h('div', {
        className: 'drw-modal', 'data-drw-modal': true,
        onMouseDown: (event) => { if (event.target === event.currentTarget) onClose(); },
      }, h('div', {
        className: 'drw-dialog', role: 'dialog', 'aria-modal': true, 'aria-label': existing ? tr('note.edit') : tr('note.new'),
        onMouseDown: (event) => event.stopPropagation(),
      }, [
        h('h3', { key: 'h', className: 'drw-dialog-title' }, [
          h(Icon, { key: 'i', name: 'highlighter', size: 16 }),
          h('span', { key: 't' }, existing ? tr('note.edit') : tr('note.new')),
          h(IconButton, { key: 'x', label: tr('action.cancel'), onClick: onClose }, h(Icon, { name: 'x' })),
        ]),
        text && h('div', { key: 'ql', className: 'drw-dialog-quote-label' }, tr('note.forQuote')),
        text && h('div', { key: 'q', className: 'drw-dialog-quote', style: { '--drw-tone': highlightTone({ color }).fill } }, selectionQuote(text, 420)),
        book && h('div', { key: 'm', className: 'drw-dialog-meta' }, tr('note.chapterOf', {
          book: book.title || book.name,
          where: existing ? chapterLabel(existing) : (editor.chapterTitle || tr('common.chapter', { n: (editor.chapterIndex || 0) + 1 })),
        })),
        h('textarea', {
          key: 'in', className: 'drw-textarea', value: note, autoFocus: true,
          placeholder: tr('note.placeholder'), 'aria-label': tr('note.placeholder'),
          onChange: (event) => setNote(event.target.value),
        }),
        h('div', { key: 'c', className: 'drw-color-row' }, [
          h('span', { key: 'l' }, tr('note.color')),
          ...COLOR_ORDER.map((id) => h('button', {
            key: id, type: 'button', className: 'drw-color-choice', 'data-color': id,
            'aria-pressed': color === id, title: tr(COLOR_LABEL_KEY[id]),
            onClick: () => setColor(id),
          })),
        ]),
        error && h('div', { key: 'e', className: 'drw-error', role: 'alert' }, error),
        existing && suggestions.length > 0 && h('div', { key: 's', className: 'drw-suggest' }, [
          h('div', { key: 't', className: 'drw-suggest-title' }, [h(Icon, { key: 'i', name: 'link', size: 12 }), tr('note.suggest')]),
          ...suggestions.map((row) => h('div', { key: row.book.id + ':' + row.highlight.id, className: 'drw-suggest-row' }, [
            h('p', { key: 'p' }, [
              h('b', { key: 'b' }, row.book.title || row.book.name),
              (row.highlight.note || row.highlight.text || '').slice(0, 110),
              h('br', { key: 'br' }),
              tr('thought.reason', { tokens: row.shared.slice(0, 4).join(' · ') }),
            ]),
            h('button', {
              key: 'l', type: 'button', className: 'drw-chip',
              onClick: async () => {
                await links.add(
                  { bookId: book.id, highlightId: existing.id },
                  { bookId: row.book.id, highlightId: row.highlight.id },
                  row.shared.slice(0, 6).join(' '),
                );
                if (runtime.overlay) runtime.overlay.toast(tr('toast.linked'), 'ok');
              },
            }, tr('note.link')),
          ])),
        ]),
        existing && suggestions.length === 0 && h('div', { key: 'se', className: 'drw-empty-suggest' }, tr('note.suggestEmpty')),
        ai && aiInsights.shouldHaveAi(draft) && (ai.status === 'processing' || ai.answer || (ai.links && ai.links.length > 0)) && h('div', { key: 'ai', className: 'drw-ai-box', style: { marginTop: 8 } }, [
          ai.status === 'processing' && h('div', { key: 'p', className: 'drw-ai-badge' }, '✨ AI 正在后台分析关联与答疑，并自动同步至 Obsidian…'),
          ai.answer && h('div', { key: 'a' }, [h('strong', { key: 't' }, '✨ AI 解答：'), h('span', { key: 'c' }, ai.answer)]),
          ai.links && ai.links.length > 0 && h('div', { key: 'l', className: 'drw-ai-links', style: { marginTop: 6 } }, ai.links.map((lk, idx) => h('div', { key: idx }, '🔗 [[' + lk.target + ']]（' + lk.relation + '）：' + lk.reason))),
        ]),
        h('div', { key: 'f', className: 'drw-dialog-foot' }, [
          existing && h('button', { key: 'd', type: 'button', className: 'drw-btn drw-btn-danger', disabled: saving, onClick: remove }, h(Icon, { name: 'trash', size: 13 }), tr('action.delete')),
          h('span', { key: 'g', style: { flex: 1 } }),
          h('button', { key: 'a', type: 'button', className: 'drw-btn', disabled: saving, onClick: send }, h(Icon, { name: 'sparkle', size: 13 }), tr('action.ask')),
          h('button', { key: 'c', type: 'button', className: 'drw-btn', disabled: saving, onClick: onClose }, tr('action.cancel')),
          h('button', { key: 's', type: 'button', className: 'drw-btn drw-btn-primary', disabled: saving, onClick: save }, tr('action.save')),
        ]),
      ]));
    }

    /** Frame-wide layer: the selection toolbar, the thought editor and its confirmation toast. */
    function WorkbenchOverlay(props) {
      const skin = useSkin();
      const [pending, setPending] = useState(null);
      const [editor, setEditor] = useState(null);
      const [toast, setToast] = useState(null);
      const dragging = useRef(false);
      const frame = useRef(0);
      const toastTimer = useRef(0);

      const refresh = useCallback(() => {
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(() => {
          setPending(dragging.current || editor ? null : readReaderSelection());
        });
      }, [editor]);

      const showToast = useCallback((text, tone) => {
        if (!text) return;
        setToast({ text, tone: tone || 'ok' });
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 1900);
      }, []);

      const openEditor = useCallback((book, highlight) => {
        if (!book || !highlight) return;
        setPending(null);
        setEditor({
          mode: 'edit', bookId: book.id, highlightId: highlight.id, color: highlight.color,
          note: highlight.note || '', text: highlight.text || '', chapterIndex: highlight.chapterIndex,
          chapterTitle: highlight.chapterTitle, kind: highlight.kind,
        });
      }, []);

      const openNew = useCallback((book, selection) => {
        if (!book || !selection) return;
        setPending(null);
        setEditor({
          mode: 'new', bookId: book.id, color: 'sky', note: '', text: selection.text,
          chapterIndex: selection.chapterIndex, chapterTitle: selection.chapterTitle,
          kind: selection.kind, selection,
        });
      }, []);

      useEffect(() => {
        runtime.overlay = { openEditor, openNew, toast: showToast, setPending };
        return () => { if (runtime.overlay && runtime.overlay.openEditor === openEditor) runtime.overlay = undefined; };
      }, [openEditor, openNew, showToast]);

      useEffect(() => {
        const onDown = (event) => {
          const target = event.target;
          if (target && target.closest && (target.closest('[data-drw-actions]') || target.closest('[data-drw-modal]'))) return;
          dragging.current = true;
          setPending(null);
        };
        const onUp = () => {
          dragging.current = false;
          setTimeout(refresh, 0);
        };
        const onChange = () => { if (!dragging.current) refresh(); };
        const offFrames = frameEvents.subscribe((kind) => {
          if (kind === 'down') { dragging.current = true; setPending(null); }
          else if (kind === 'up') onUp();
          else onChange();
        });
        document.addEventListener('pointerdown', onDown, true);
        document.addEventListener('pointerup', onUp, true);
        document.addEventListener('selectionchange', onChange);
        document.addEventListener('scroll', refresh, true);
        window.addEventListener('resize', refresh);
        return () => {
          offFrames();
          document.removeEventListener('pointerdown', onDown, true);
          document.removeEventListener('pointerup', onUp, true);
          document.removeEventListener('selectionchange', onChange);
          document.removeEventListener('scroll', refresh, true);
          window.removeEventListener('resize', refresh);
          cancelAnimationFrame(frame.current);
        };
      }, [refresh]);

      useEffect(() => () => clearTimeout(toastTimer.current), []);

      const createWithColor = async (color) => {
        if (!pending) return;
        try {
          await pending.controller.createHighlight(color, '', pending.info);
          showToast(tr('toast.highlighted', { color: tr(COLOR_LABEL_KEY[color]) }), 'ok');
          clearReaderSelections();
        } catch (error) {
          showToast(describe(error, tr('toast.failed')), 'error');
        }
        setPending(null);
      };

      const ask = () => {
        if (!pending) return;
        const book = library.get(pending.bookId);
        if (askAI(book, pending.text, '')) {
          clearReaderSelections();
          setPending(null);
        }
      };

      return h('div', {
        className: 'drw-skin-scope',
        'data-drw-skin': skin === 'auto' ? undefined : skin,
        style: { display: 'contents' },
      }, [
        h('style', { key: 'css' }, CSS),
        pending && h('div', {
          key: 'actions', className: 'drw-actions', 'data-drw-actions': true, role: 'toolbar',
          style: { left: pending.left, top: pending.top },
          onMouseDown: (event) => event.preventDefault(),
        }, [
          ...COLOR_ORDER.map((id) => h('button', {
            key: id, type: 'button', className: 'drw-swatch', 'data-color': id,
            title: tr(COLOR_LABEL_KEY[id]), 'aria-label': tr(COLOR_LABEL_KEY[id]),
            onClick: () => createWithColor(id),
          })),
          h('span', { key: 'sep', className: 'drw-act-sep', 'aria-hidden': true }),
          h('button', { key: 'note', type: 'button', className: 'drw-act', title: tr('action.note'), onClick: () => openNew(library.get(pending.bookId), pending.info) },
            h(Icon, { name: 'note', size: 15 }), tr('action.note')),
          h('button', { key: 'ask', type: 'button', className: 'drw-act', title: tr('action.ask'), onClick: ask },
            h(Icon, { name: 'sparkle', size: 15 }), tr('action.ask')),
        ]),
        editor && h(NoteEditor, {
          key: 'editor',
          editor,
          onClose: () => { setEditor(null); refresh(); },
          onSaved: (created) => {
            const savedText = (created && created.text) || (editor && editor.text) || '';
            showToast(savedText
              ? tr('toast.noteSavedQuote', { quote: selectionQuote(savedText, 38) })
              : tr('toast.noteSaved'), 'ok');
            if (created) {
              setEditor((current) => current ? { ...current, mode: 'edit', highlightId: created.id, color: created.color, note: created.note } : current);
            } else {
              setEditor(null);
            }
            clearReaderSelections();
          },
          onDeleted: () => { showToast(tr('note.deleted'), 'ok'); setEditor(null); refresh(); },
        }),
        toast && h('div', {
          key: 'toast', className: 'drw-toast', role: 'status', 'data-tone': toast.tone,
          style: { left: '50%', top: 14, transform: 'translateX(-50%)' },
        }, [toast.tone === 'ok' ? h(Icon, { key: 'g', name: 'check', size: 14 }) : null, toast.text]),
      ]);
    }
