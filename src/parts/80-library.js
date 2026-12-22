    function UploadBox(props) {
      const { busy, onFiles } = props;
      const inputRef = useRef(null);
      const [dragging, setDragging] = useState(false);
      const choose = () => inputRef.current && inputRef.current.click();
      return h(React.Fragment, null, [
        h('input', {
          key: 'in', ref: inputRef, type: 'file', accept: ACCEPT, multiple: true, hidden: true,
          onChange: (event) => { onFiles(event.target.files); event.target.value = ''; },
        }),
        h('div', {
          key: 'up', className: 'drw-upload', role: 'button', tabIndex: 0, 'data-active': dragging, 'aria-busy': busy,
          onClick: busy ? undefined : choose,
          onKeyDown: (event) => {
            if (busy) return;
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); }
          },
          onDragOver: (event) => { event.preventDefault(); setDragging(true); },
          onDragLeave: () => setDragging(false),
          onDrop: (event) => { event.preventDefault(); setDragging(false); if (!busy) onFiles(event.dataTransfer.files); },
        }, [
          h('span', { key: 'b', className: 'drw-upload-btn' }, [h(Icon, { key: 'g', name: busy ? 'history' : 'upload', size: 14 }), busy ? tr('upload.importing') : tr('upload.button')]),
          h('span', { key: 'd' }, dragging ? tr('upload.dropActive') : tr('upload.drop')),
          h('span', { key: 'f', className: 'drw-upload-formats' }, tr('upload.formats')),
        ]),
      ]);
    }

    function SpoilerSwitch(props) {
      const on = useSpoiler();
      const stateLabel = on ? tr('spoiler.on') : tr('spoiler.off');
      return h('button', {
        type: 'button', className: 'drw-spoiler-btn', 'data-on': on, 'data-compact': props && props.compact,
        title: stateLabel, 'aria-label': stateLabel, 'aria-pressed': on,
        onClick: () => settings.setSpoiler(!on),
      }, h(Icon, { name: on ? 'lock' : 'unlock', size: 13 }), h('span', { className: 'drw-spoiler-label' }, tr('top.spoiler')));
    }

    function ProgressBar(props) {
      const percent = clamp(props.percent || 0, 0, 100);
      return h('div', { className: 'drw-progress', role: 'progressbar', 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': 100 },
        h('span', { style: { width: percent + '%' } }));
    }

    function BookRow(props) {
      const { book, onOpen, onRemove, now } = props;
      const when = book.lastOpenedAt ? formatAge(book.lastOpenedAt, tr, now) : formatAge(book.addedAt, tr, now);
      const meta = [
        tr(book.kind === 'pdf' ? 'book.page' : book.kind === 'epub' ? 'book.progress' : 'book.percent', book.kind === 'pdf'
          ? { page: book.page, total: book.totalChapters }
          : book.kind === 'epub'
            ? { current: book.currentChapterIndex + 1, total: book.totalChapters }
            : { percent: book.percent }),
        highlightCount(book) + ' ✎',
        when,
      ].filter(Boolean).join(' · ');
      return h('div', { className: 'drw-row', role: 'listitem' }, [
        h('button', { key: 'o', type: 'button', className: 'drw-row-open', title: book.name, onClick: () => onOpen(book) }, [
          h('span', { key: 'i', className: 'drw-badge', 'data-kind': book.kind }, h(Icon, { name: FILE_KIND_ICONS[book.kind] || 'fileText', size: 19 })),
          h('span', { key: 't', className: 'drw-row-text' }, [
            h('span', { key: 'n', className: 'drw-row-name' }, book.title || book.name),
            h('span', { key: 'm', className: 'drw-row-meta' }, meta),
          ]),
        ]),
        h(IconButton, {
          key: 'd', className: 'drw-row-del', label: tr('history.remove'), onClick: () => onRemove(book),
        }, h(Icon, { name: 'trash', size: 15 })),
      ]);
    }

    function BookCard(props) {
      const { book, onOpen, onRemove } = props;
      return h('div', { className: 'drw-card', role: 'listitem', onClick: () => onOpen(book), tabIndex: 0, onKeyDown: (event) => { if (event.target === event.currentTarget && event.key === 'Enter') onOpen(book); } }, [
        h('div', { key: 'top', className: 'drw-card-top' }, [
          h('span', { key: 'i', className: 'drw-badge', 'data-kind': book.kind, style: { width: 30, height: 30, borderRadius: 9 } }, h(Icon, { name: FILE_KIND_ICONS[book.kind] || 'fileText', size: 16 })),
          h('span', { key: 't', className: 'drw-card-title', title: book.title || book.name }, book.title || book.name),
        ]),
        h('div', { key: 'sub', className: 'drw-card-sub' }, whereOfBook(book)),
        h(ProgressBar, { key: 'p', percent: book.percent }),
        h('div', { key: 'foot', className: 'drw-card-foot' }, [
          h('span', { key: 'h' }, highlightCount(book) + ' ✎'),
          h('span', { key: 'l' }, tr('book.percent', { percent: book.percent })),
        ]),
        h(IconButton, {
          key: 'del', className: 'drw-card-del', label: tr('book.remove'),
          onClick: (event) => { event.stopPropagation(); onRemove(book); },
        }, h(Icon, { name: 'x', size: 14 })),
      ]);
    }

    function NoteCard(props) {
      const { book, highlight, onOpen } = props;
      return h('button', {
        type: 'button', className: 'drw-note-item', style: { '--drw-tone': highlightTone(highlight).fill },
        onClick: () => onOpen(book, highlight.id),
      }, [
        h('span', { key: 'b', className: 'drw-note-bar' }),
        h('span', { key: 'm', className: 'drw-note-main' }, [
          h('span', { key: 'q', className: 'drw-note-quote' }, highlight.text || highlight.note || tr('chapter.untitled')),
          highlight.note && h('span', { key: 'n', className: 'drw-note-thought' }, highlight.note),
          h('span', { key: 'meta', className: 'drw-note-meta' }, [
            h('span', { key: 'bk' }, book.title || book.name),
            h('span', { key: 'w' }, chapterLabel(highlight)),
            h('span', { key: 'c' }, tr(COLOR_LABEL_KEY[highlight.color] || 'color.amber')),
          ]),
        ]),
      ]);
    }

    function ThoughtLinkCard(props) {
      const { link, fromBook, fromHighlight, toBook, toHighlight, onOpen, onRemove } = props;
      if (!fromBook || !toBook || !fromHighlight || !toHighlight) return null;
      return h('div', { className: 'drw-link-item' }, [
        h('div', { key: 'h', className: 'drw-link-head' }, [
          h(Icon, { key: 'i', name: 'link', size: 13 }),
          h('span', { key: 't' }, tr('thought.between', { from: fromBook.title || fromBook.name, to: toBook.title || toBook.name })),
        ]),
        h('div', { key: 'p', className: 'drw-link-pair' }, [
          h('button', { key: 'a', type: 'button', className: 'drw-link-side', title: fromHighlight.text, onClick: () => onOpen(fromBook, fromHighlight.id) },
            (fromHighlight.note || fromHighlight.text || '').slice(0, 90)),
          h('button', { key: 'b', type: 'button', className: 'drw-link-side', title: toHighlight.text, onClick: () => onOpen(toBook, toHighlight.id) },
            (toHighlight.note || toHighlight.text || '').slice(0, 90)),
        ]),
        h('div', { key: 'r', className: 'drw-link-reason' }, link.reason ? tr('thought.reason', { tokens: link.reason }) : ''),
        h('div', { key: 'f', style: { display: 'flex', justifyContent: 'flex-end' } },
          h('button', { type: 'button', className: 'drw-chip', onClick: () => onRemove(link.id) }, tr('thought.remove'))),
      ]);
    }

    function SkinPicker() {
      const skin = useSkin();
      const [open, setOpen] = useState(false);
      return h('span', { className: 'drw-skin-wrap' }, [
        h(IconButton, {
          key: 'b', label: tr('skin.title') + ' · ' + tr('skin.' + skin), active: open,
          'aria-haspopup': 'menu', 'aria-expanded': open,
          onClick: () => setOpen((value) => !value),
        }, h(Icon, { name: 'palette' })),
        open && h('div', { key: 'm', className: 'drw-skin-menu', role: 'menu', 'aria-label': tr('skin.title') },
          SKINS.map((id) => h('button', {
            key: id, type: 'button', role: 'menuitemradio', className: 'drw-skin-option', 'aria-checked': skin === id,
            onClick: () => { settings.setSkin(id); setOpen(false); },
          }, [h('span', { key: 'd', className: 'drw-skin-dot', 'data-skin': id }), tr('skin.' + id)]))),
      ]);
    }

    const FIND_BOOKS_KEY = 'deepread.findBooksUrl.v1';
    const DEFAULT_FIND_BOOKS_URL = 'https://z-library.sk/';

    let zlibPollTimer = 0;
    let zlibLastSeen = Date.now();
    const zlibSeenIds = new Set();

    function startZlibPoll() {
      if (zlibPollTimer) return;
      const stopAt = Date.now() + 15 * 60 * 1000;
      zlibPollTimer = setInterval(async () => {
        if (Date.now() > stopAt) {
          clearInterval(zlibPollTimer);
          zlibPollTimer = 0;
          return;
        }
        try {
          const res = await fetch(`${HOST_ROUTE}?zlibStatus=1&since=${zlibLastSeen}`, { credentials: 'same-origin' });
          const data = await res.json();
          if (data && data.ok && Array.isArray(data.imported) && data.imported.length > 0) {
            zlibLastSeen = Math.max(zlibLastSeen, ...data.imported.map((it) => it.addedAt || 0));
            const fresh = data.imported.filter((it) => it && it.id && !zlibSeenIds.has(it.id));
            if (fresh.length > 0) {
              fresh.forEach((it) => zlibSeenIds.add(it.id));
              await library.syncRemote();
              const titles = fresh.map((it) => `《${it.title}》`).join('、');
              if (runtime.overlay) runtime.overlay.toast(`📚 ${titles} 已从 Z-Library 自动加入书架！`, 'ok');
            }
          }
          if (data && !data.watching) {
            clearInterval(zlibPollTimer);
            zlibPollTimer = 0;
          }
        } catch {}
      }, 2500);
    }

    function FindBooksButton() {
      const [mode, setMode] = useState(() => {
        try { return localStorage.getItem('deepread.findMode') || 'auto'; } catch (e) { return 'auto'; }
      });
      const [desktopAvailable, setDesktopAvailable] = useState(false);
      const [url, setUrl] = useState(() => {
        try { return localStorage.getItem(FIND_BOOKS_KEY) || DEFAULT_FIND_BOOKS_URL; } catch (e) { return DEFAULT_FIND_BOOKS_URL; }
      });
      const [launching, setLaunching] = useState(false);
      const [watching, setWatching] = useState(false);

      useEffect(() => {
        let dead = false;
        fetch(`${HOST_ROUTE}?zlibStatus=1&since=${Date.now()}`, { credentials: 'same-origin' })
          .then((r) => r.json())
          .then((data) => {
            if (dead || !data || !data.ok) return;
            setDesktopAvailable(Boolean(data.available));
            if (data.watching) {
              setWatching(true);
              startZlibPoll();
            }
          })
          .catch(() => {});
        return () => { dead = true; };
      }, []);

      const effectiveMode = mode === 'desktop' ? 'desktop' : mode === 'web' ? 'web' : (desktopAvailable ? 'desktop' : 'web');

      const launchDesktop = async () => {
        setLaunching(true);
        try {
          const res = await fetch(HOST_ROUTE, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ op: 'launchZlib', sessionId: bridge.sessionId || 'default' }),
          });
          const data = await res.json();
          if (data && data.ok) {
            setWatching(true);
            startZlibPoll();
            if (data.protocolUrl) {
              try {
                const link = document.createElement('a');
                link.href = data.protocolUrl;
                link.target = '_blank';
                link.rel = 'noopener';
                link.style.display = 'none';
                document.body.appendChild(link);
                link.click();
                link.remove();
              } catch {}
            }
            if (runtime.overlay) runtime.overlay.toast('已触发启动 Z-Library 桌面端，下载完成后自动加入书架', 'ok');
          } else if (runtime.overlay) {
            runtime.overlay.toast((data && data.error) || '未检测到 Z-Library 桌面端', 'error');
          }
        } catch (err) {
          if (runtime.overlay) runtime.overlay.toast('启动 Z-Library 桌面端失败', 'error');
        } finally {
          setLaunching(false);
        }
      };

      const editEntry = (event) => {
        event.preventDefault();
        event.stopPropagation();
        const current = effectiveMode === 'desktop' ? 'desktop' : url;
        const next = window.prompt('输入 "desktop" 连接 Z-Library 桌面端，或输入网页找书网址：', current);
        if (next === null) return;
        const trimmed = next.trim();
        if (!trimmed) return;
        if (trimmed.toLowerCase() === 'desktop') {
          setMode('desktop');
          try { localStorage.setItem('deepread.findMode', 'desktop'); } catch (e) { /* ignore */ }
          return;
        }
        const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : ('https://' + trimmed);
        setMode('web');
        setUrl(normalized);
        try {
          localStorage.setItem('deepread.findMode', 'web');
          localStorage.setItem(FIND_BOOKS_KEY, normalized);
        } catch (e) { /* ignore */ }
      };

      return h('span', { className: 'drw-find-wrap' }, [
        effectiveMode === 'desktop'
          ? h('button', {
            key: 'go',
            type: 'button',
            className: 'drw-find-btn',
            style: { border: 0, background: 'transparent', cursor: 'pointer' },
            disabled: launching,
            title: '启动 Z-Library 桌面端（下载后自动加入书架）',
            onClick: launchDesktop,
          }, [
            h(Icon, { key: 'i', name: 'search', size: 13 }),
            h('span', { key: 't' }, launching ? '启动中…' : watching ? '找书 · 监听中' : '找书'),
          ])
          : h('a', {
            key: 'go',
            className: 'drw-find-btn',
            href: url,
            target: '_blank',
            rel: 'noopener noreferrer',
            title: '跳转找书 (' + url + ')',
          }, [
            h(Icon, { key: 'i', name: 'search', size: 13 }),
            h('span', { key: 't' }, '找书'),
          ]),
        h('button', {
          key: 'ed',
          type: 'button',
          className: 'drw-find-edit',
          title: '切换 Z-Library 桌面端或网页入口',
          'aria-label': '切换找书入口',
          onClick: editEntry,
        }, h(Icon, { name: 'edit', size: 11 })),
      ]);
    }

    function LayoutSwitch() {
      const layout = useLayout();
      const left = layout === 'left';
      return h(IconButton, {
        label: tr('layout.title') + ' · ' + tr(left ? 'layout.left' : 'layout.right'),
        active: left,
        'aria-pressed': left,
        onClick: () => settings.setLayout(left ? 'right' : 'left'),
      }, h(Icon, { name: 'columns' }));
    }

    function SkinCycleButton() {
      const skin = useSkin();
      return h(IconButton, {
        label: tr('skin.title') + ' · ' + tr('skin.' + skin),
        onClick: () => settings.setSkin(SKINS[(SKINS.indexOf(skin) + 1) % SKINS.length]),
      }, h(Icon, { name: 'palette' }));
    }

    const BACKUP_FORMAT = 'dsh-deep-read-workbench-backup';

    function downloadText(filename, text, type) {
      const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }

    function lastNoteOf(book) {
      return (book.highlights || [])
        .filter((highlight) => highlight.note && highlight.note.trim())
        .sort((left, right) => (right.createdAt || 0) - (left.createdAt || 0))[0];
    }

    /** Long marketplace titles carry volume blurbs; the shelf only needs the book's name. */
    function displayTitleOf(book) {
      const raw = String((book && (book.title || book.name)) || '未命名').trim();
      const short = raw.split(/[（(]/)[0].trim();
      return short || raw;
    }

    function coverPaletteOf(book) {
      const seed = String((book && (book.id || book.title || book.name)) || '');
      let hash = 0;
      for (let i = 0; i < seed.length; i += 1) hash = ((hash * 31) + seed.charCodeAt(i)) | 0;
      return Math.abs(hash) % 6;
    }

    /** A book cover: renders the real extracted cover image when available, falling back to clean book typography. */
    function ShelfCover(props) {
      const { book, size } = props;
      if (book && book.cover) {
        return h('span', { className: 'drw-shelf-cover has-image' + (size === 'small' ? ' is-small' : ''), 'data-kind': book.kind }, [
          h('img', { key: 'img', className: 'drw-shelf-cover-img', src: book.cover, alt: displayTitleOf(book), loading: 'lazy' }),
        ]);
      }
      return h('span', { className: 'drw-shelf-cover' + (size === 'small' ? ' is-small' : ''), 'data-kind': book.kind, 'data-palette': String(coverPaletteOf(book)) }, [
        h('span', { key: 'k', className: 'drw-shelf-cover-kicker' }, book.kind === 'epub' ? 'EPUB' : book.kind.toUpperCase()),
        h('span', { key: 't', className: 'drw-shelf-cover-title' }, displayTitleOf(book)),
        h('span', { key: 's', className: 'drw-shelf-cover-sub' }, book.totalChapters + ' 章'),
      ]);
    }

    function ShelfBookRow(props) {
      const { book, now, view, onOpen, onRemove } = props;
      const note = lastNoteOf(book);
      const when = book.lastOpenedAt ? formatAge(book.lastOpenedAt, tr, now) : formatAge(book.addedAt, tr, now);
      const meta = view === 'list'
        ? whereOfBook(book) + ' · ' + tr('book.percent', { percent: book.percent }) + ' · ' + when
        : tr('book.percent', { percent: book.percent }) + (when ? ' · ' + when : '');
      const spineW = clamp(Math.round(34 + Math.min(200, book.totalChapters || 1) * 0.1), 34, 52);
      const spineH = 166 + (coverPaletteOf(book) % 3) * 8;
      if (view === 'spine') {
        return h('div', {
          className: 'drw-spine-item', role: 'button', tabIndex: 0,
          'data-palette': String(coverPaletteOf(book)),
          style: { width: spineW + 'px', height: spineH + 'px' },
          title: displayTitleOf(book) + ' · ' + tr('book.percent', { percent: book.percent }),
          onClick: () => onOpen(book),
          onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(book); } },
        }, [
          h('span', { key: 't', className: 'drw-spine-title' }, displayTitleOf(book)),
          h('span', { key: 'pct', className: 'drw-spine-pct' }, book.percent + '%'),
          book.cover && h('span', { key: 'pop', className: 'drw-spine-pop' }, h('img', { src: book.cover, alt: displayTitleOf(book) })),
        ]);
      }
      return h('div', { className: 'drw-shelf-row', role: 'button', tabIndex: 0, onClick: () => onOpen(book), onKeyDown: (event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(book); }
      } }, [
        h(ShelfCover, { key: 'c', book, size: 'small' }),
        h('span', { key: 'm', className: 'drw-shelf-row-main' }, [
          h('strong', { key: 't', className: 'drw-shelf-row-title' }, displayTitleOf(book)),
          h('span', { key: 'p', className: 'drw-shelf-row-meta' }, meta),
          h('span', { key: 'b', className: 'drw-shelf-row-progress' }, h('i', { style: { width: book.percent + '%' } })),
        ]),
        note && h('span', { key: 'q', className: 'drw-shelf-row-quote' }, '“' + (note.text || note.note).slice(0, 54) + '”'),
        h(IconButton, { key: 'del', className: 'drw-shelf-row-del', label: tr('action.delete'), onClick: (event) => { event.stopPropagation(); onRemove(book); } }, h(Icon, { name: 'trash' })),
      ]);
    }

    function IndexNoteCard(props) {
      const { book, highlight, onOpen } = props;
      const tone = highlight.color || 'amber';
      const allowAi = aiInsights.shouldHaveAi(highlight);
      const ai = allowAi ? aiInsights.get(book.id, highlight.id) : undefined;
      return h('button', { type: 'button', className: 'drw-index-card', 'data-color': tone, onClick: () => onOpen(book, highlight.id) }, [
        h('span', { key: 'h', className: 'drw-index-card-head' }, [
          h('i', { key: 'd', className: 'drw-tone-bar', 'data-color': tone }),
          h('span', { key: 'w', className: 'drw-index-card-ch' }, chapterLabel(highlight)),
        ]),
        h('span', { key: 'body', className: 'drw-index-card-main' }, [
          h('span', { key: 'q', className: 'drw-index-card-quote' }, '“' + (highlight.text || highlight.note) + '”'),
          highlight.note && h('span', { key: 'n', className: 'drw-index-card-note' }, '笔记：' + highlight.note),
          ai && ai.answer && h('span', { key: 'ai', className: 'drw-ai-box', style: { display: 'block', textAlign: 'left', marginTop: 4 } }, [
            h('strong', { key: 't' }, '✨ AI 解答：'),
            h('span', { key: 'c' }, ai.answer),
          ]),
          h('span', { key: 'b', className: 'drw-index-card-book' }, displayTitleOf(book)),
        ]),
      ]);
    }

    function WorkbenchTab(props) {
      const full = !!props.full;
      const shelfMode = props.mode || 'library';
      const closeFull = props.onClose || (() => {});
      const { books, links: allLinks } = useLibraryData();
      const skin = useSkin();
      const info = props.useTabInfo ? props.useTabInfo() : undefined;
      const navigation = info && info.tab && info.tab.navigation;
      const [tab, setTab] = useState(full ? 'library' : 'read');
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');
      const [filterBook, setFilterBook] = useState('all');
      const [shelfView, setShelfView] = useState('grid');
      const [railSection, setRailSection] = useState(shelfMode);
      useEffect(() => { setRailSection(shelfMode); }, [shelfMode]);
      useEffect(() => {
        for (const entry of books) {
          if (entry && entry.kind === 'epub' && !entry.cover) backfillEpubCover(entry);
        }
      }, [books]);
      const [query, setQuery] = useState('');
      const [importing, setImporting] = useState(false);
      const [backupNotice, setBackupNotice] = useState('');
      const importRef = useRef(null);
      const uploadRef = useRef(null);
      const [now, setNow] = useState(() => Date.now());
      const [themeData, setThemeData] = useState(() => themeClusters.get());
      const [questionData, setQuestionData] = useState(() => questionBook.get());
      const [expandedThemes, setExpandedThemes] = useState({});
      const [themeView, setThemeView] = useState('questions');
      const [, bumpAi] = useState(0);
      const t = props.t || tr;
      const spoilerOn = useSpoiler();

      useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 60 * 1000);
        return () => clearInterval(timer);
      }, []);
      useEffect(() => {
        themeClusters.load();
        return themeClusters.subscribe(setThemeData);
      }, []);
      useEffect(() => {
        questionBook.load();
        return questionBook.subscribe(setQuestionData);
      }, []);
      useEffect(() => {
        for (const b of books) {
          if (b && b.id) aiInsights.loadBook(b.id, b);
        }
        return aiInsights.subscribe(() => bumpAi((v) => v + 1));
      }, [books]);
      useEffect(() => {
        const requested = navigation && navigation.params && navigation.params.tab;
        if (requested === 'read' || requested === 'library') setTab(requested);
      }, [navigation && navigation.revision]);

      const openFromShelf = (bookId, highlightId) => {
        if (full) {
          closeFull();
          if (typeof props.onBookOpen === 'function') {
            props.onBookOpen(bookId, highlightId);
            return;
          }
        }
        openBook(bookId, highlightId);
      };
      const onOpen = (book) => openFromShelf(book.id);
      const onRemove = (book) => {
        setError('');
        library.remove(book.id).catch((err) => setError(describe(err, t('error.generic'))));
      };
      async function addFiles(fileList) {
        const files = Array.from(fileList || []).filter((file) => fileKind(file.name));
        if (files.length === 0) {
          setError(t('upload.failed'));
          return;
        }
        setBusy(true);
        setError('');
        let first;
        try {
          for (const file of files.slice(0, 12)) {
            const record = await library.add(file);
            if (!first) first = record;
          }
        } catch (err) {
          setError(describe(err, t('upload.failed')));
        } finally {
          setBusy(false);
        }
        if (first) openFromShelf(first.id);
      }

      function backupPayload() {
        return {
          format: BACKUP_FORMAT,
          version: 1,
          exportedAt: new Date().toISOString(),
          books: library.books.map((book) => ({
            id: book.id,
            name: book.name,
            title: book.title,
            kind: book.kind,
            totalChapters: book.totalChapters,
            currentChapterIndex: book.currentChapterIndex,
            chapterTitle: book.chapterTitle,
            percent: book.percent,
            mode: book.mode,
            page: book.page,
            scrollRatio: book.scrollRatio,
            cfi: book.cfi,
            fontPct: book.fontPct,
            fontFamily: book.fontFamily,
            zoom: book.zoom,
            highlights: book.highlights,
            essence: book.essence,
            lastOpenedAt: book.lastOpenedAt,
          })),
          links: links.items,
        };
      }
      function exportJson() {
        const stamp = new Date().toISOString().slice(0, 10);
        downloadText(`deepread-backup-${stamp}.json`, JSON.stringify(backupPayload(), null, 2), 'application/json;charset=utf-8');
      }
      function exportMarkdown() {
        const lines = [`# ${t('backup.title')}`, '', `> ${new Date().toLocaleString()}`, ''];
        for (const book of library.sorted()) {
          lines.push(`## ${book.title || book.name}`, '');
          const highlights = book.highlights.slice().sort((left, right) => (left.chapterIndex || 0) - (right.chapterIndex || 0));
          for (const highlight of highlights) {
            lines.push(`### ${chapterLabel(highlight)} · ${t(COLOR_LABEL_KEY[highlight.color] || 'color.amber')}`);
            if (highlight.text) lines.push(`> ${highlight.text.replace(/\n/g, '\n> ')}`);
            if (highlight.note) lines.push('', highlight.note);
            lines.push('');
          }
        }
        downloadText(`deepread-notes-${new Date().toISOString().slice(0, 10)}.md`, lines.join('\n'), 'text/markdown;charset=utf-8');
      }
      async function importBackup(file) {
        setImporting(true);
        setBackupNotice('');
        try {
          const data = JSON.parse(await file.text());
          if (!data || data.format !== BACKUP_FORMAT || !Array.isArray(data.books)) throw new Error(t('backup.invalid'));
          let imported = 0;
          let notes = 0;
          let skipped = 0;
          for (const row of data.books) {
            if (!row || typeof row !== 'object') continue;
            const book = library.get(row.id) || library.books.find((entry) => entry.name === row.name || entry.title === row.title);
            if (!book) { skipped += 1; continue; }
            const merged = new Map(book.highlights.map((highlight) => [highlight.id, highlight]));
            for (const highlight of Array.isArray(row.highlights) ? row.highlights : []) {
              if (!highlight || !highlight.id) continue;
              merged.set(highlight.id, { ...(merged.get(highlight.id) || {}), ...highlight, id: highlight.id });
              notes += 1;
            }
            library.patch(book.id, {
              highlights: [...merged.values()],
              essence: Array.isArray(row.essence) ? row.essence : book.essence,
            }, { immediate: true });
            publishState(library.get(book.id));
            imported += 1;
          }
          if (Array.isArray(data.links)) {
            await links.load();
            for (const link of data.links) {
              if (!link) continue;
              if (!findHighlight(link.fromBookId, link.fromHighlightId) || !findHighlight(link.toBookId, link.toHighlightId)) continue;
              await links.add(
                { bookId: link.fromBookId, highlightId: link.fromHighlightId },
                { bookId: link.toBookId, highlightId: link.toHighlightId },
                link.reason,
              );
            }
          }
          setBackupNotice(t('backup.imported', { books: imported, notes, skipped }));
        } catch (error) {
          setBackupNotice(describe(error, t('backup.invalid')));
        } finally {
          setImporting(false);
        }
      }

      const sorted = books.slice().sort((left, right) => activityOf(right) - activityOf(left));
      const needle = query.trim().toLowerCase();
      const visibleBooks = needle
        ? sorted.filter((book) => {
          const title = `${book.title} ${book.name}`.toLowerCase();
          return title.includes(needle) || book.highlights.some((highlight) => (
            `${highlight.text || ''} ${highlight.note || ''} ${highlight.chapterTitle || ''}`.toLowerCase().includes(needle)
          ));
        })
        : sorted;
      const current = sorted[0];
      const filteredNotes = [];
      for (const book of sorted) {
        if (filterBook !== 'all' && book.id !== filterBook) continue;
        for (const highlight of book.highlights) {
          if (shelfMode === 'note' && !(highlight.note && highlight.note.trim())) continue;
          if (needle && !`${book.title} ${book.name} ${highlight.text || ''} ${highlight.note || ''} ${highlight.chapterTitle || ''}`.toLowerCase().includes(needle)) continue;
          filteredNotes.push({ book, highlight });
        }
      }
      filteredNotes.sort((left, right) => (right.highlight.createdAt || 0) - (left.highlight.createdAt || 0));
      const highlightTotal = sorted.reduce((sum, book) => sum + book.highlights.length, 0);
      const resolvedLinks = allLinks.map((link) => {
        const fromBook = library.get(link.fromBookId);
        const toBook = library.get(link.toBookId);
        return {
          link, fromBook, toBook,
          fromHighlight: fromBook && fromBook.highlights.find((highlight) => highlight.id === link.fromHighlightId),
          toHighlight: toBook && toBook.highlights.find((highlight) => highlight.id === link.toHighlightId),
        };
      }).filter((row) => row.fromBook && row.toBook && row.fromHighlight && row.toHighlight);

      const searchBar = h('div', { key: 'search', className: 'drw-search' }, [
        h(Icon, { key: 'i', name: 'search', size: 14 }),
        h('input', {
          key: 'q', type: 'search', value: query, placeholder: t('search.placeholder'),
          'aria-label': t('search.placeholder'),
          onChange: (event) => setQuery(event.target.value),
        }),
        query && h('button', { key: 'x', type: 'button', className: 'drw-search-clear', title: t('search.clear'), 'aria-label': t('search.clear'), onClick: () => setQuery('') }, h(Icon, { name: 'x', size: 12 })),
      ]);
      const backupTools = h('div', { key: 'backup', id: 'drw-shelf-backup', className: 'drw-backup' }, [
        h('div', { key: 'meta', className: 'drw-backup-meta' }, [
          h('strong', { key: 't' }, t('backup.title')),
          h('span', { key: 'h' }, t('backup.hint')),
        ]),
        h('div', { key: 'actions', className: 'drw-backup-actions' }, [
          h('button', { key: 'json', type: 'button', onClick: exportJson }, h(Icon, { name: 'download', size: 13 }), t('backup.exportJson')),
          h('button', { key: 'md', type: 'button', onClick: exportMarkdown }, h(Icon, { name: 'fileText', size: 13 }), t('backup.exportMd')),
          h('button', { key: 'import', type: 'button', disabled: importing, onClick: () => importRef.current && importRef.current.click() }, h(Icon, { name: 'upload', size: 13 }), importing ? t('backup.importing') : t('backup.import')),
          h('input', {
            key: 'file', ref: importRef, type: 'file', accept: '.json,application/json', style: { display: 'none' },
            onChange: (event) => {
              const file = event.target.files && event.target.files[0];
              if (file) importBackup(file);
              event.target.value = '';
            },
          }),
        ]),
        backupNotice && h('div', { key: 'notice', className: 'drw-backup-notice', role: 'status' }, backupNotice),
      ]);

      const themeSection = h('div', { key: 'theme-wrap', id: 'drw-shelf-themes', className: 'drw-theme-wrap' }, [
        h('div', { key: 'head', className: 'drw-shelf-section drw-theme-head' }, [
          h('div', { key: 'l', className: 'drw-theme-head-left' }, [
            h('h3', { key: 't' }, '✨ 主题线索（跨书知识图谱）'),
            h('span', { key: 'n' }, String((themeData.themes || []).length)),
            themeData.obsidianSynced && h('span', { key: 'ob', className: 'drw-ai-ob', title: '已同步至 Obsidian Notes/思想线索' }, 'OB ✓'),
          ]),
          h('div', { key: 'r', className: 'drw-theme-actions' }, [
            h('div', { key: 'seg', className: 'drw-theme-seg' }, [
              h('button', {
                key: 'q', type: 'button',
                className: themeView === 'questions' ? 'is-active' : '',
                onClick: () => setThemeView('questions'),
              }, `❓ 问题本${(questionData.questions && questionData.questions.length) ? ` (${questionData.questions.length})` : ''}`),
              h('button', {
                key: 'g', type: 'button',
                className: themeView === 'graph' ? 'is-active' : '',
                onClick: () => setThemeView('graph'),
              }, '🕸️ 图谱视图'),
              h('button', {
                key: 'tl', type: 'button',
                className: themeView === 'timeline' ? 'is-active' : '',
                onClick: () => setThemeView('timeline'),
              }, '⏳ 时间轨迹'),
              h('button', {
                key: 'c', type: 'button',
                className: themeView === 'cards' ? 'is-active' : '',
                onClick: () => setThemeView('cards'),
              }, '📋 卡片视图'),
            ]),
            themeView !== 'questions' && h('button', {
              key: 'btn',
              type: 'button',
              className: 'drw-theme-btn',
              disabled: !!themeData.loading,
              onClick: () => themeClusters.cluster(books),
            }, themeData.loading ? '聚类分析中…' : (themeData.themes && themeData.themes.length ? '✨ 重新聚类生成' : '✨ 生成主题图谱')),
          ]),
        ]),
        themeData.error && h('div', { key: 'err', className: 'drw-error', role: 'alert' }, themeData.error),
        themeView === 'questions'
          ? h(QuestionsView, {
            key: 'questions',
            data: questionData,
            books,
            onScan: (allBooks, qid) => questionBook.scanClues(allBooks, qid),
            onUpdate: (qid, patch) => questionBook.update(qid, patch),
            onOpenHighlight: openFromShelf,
          })
          : themeView === 'timeline'
            ? h(TimelineView, {
              key: 'timeline',
              themes: themeData.themes || [],
              books,
              onOpenHighlight: openFromShelf,
            })
            : (!themeData.themes || themeData.themes.length === 0)
              ? h('div', { key: 'empty', className: 'drw-state' }, '点击右上角「✨ 生成主题图谱」，AI 将按核心主题自动聚类你的跨书划线、疑问与笔记，生成可拖拽交互的知识连线图谱并同步到 Obsidian。')
              : (themeView === 'graph'
                ? h(ThemeGraph, {
                  key: 'graph',
                  themes: themeData.themes,
                  books,
                  resolvedLinks,
                  onOpenHighlight: openFromShelf,
                  loading: themeData.loading,
                })
                : h('div', { key: 'grid', className: 'drw-theme-grid' }, themeData.themes.map((th) => {
            const items = Array.isArray(th.items) ? th.items : [];
            const isOpen = !!expandedThemes[th.id];
            const visibleItems = isOpen ? items : items.slice(0, 4);
            return h('div', { key: th.id || th.title, className: 'drw-theme-card' }, [
              h('div', { key: 'ch', className: 'drw-theme-card-head' }, [
                h('strong', { key: 'tt', className: 'drw-theme-title' }, th.title),
                h('span', { key: 'cnt', className: 'drw-theme-count' }, `${items.length} 条`),
              ]),
              th.summary && h('p', { key: 'sum', className: 'drw-theme-summary' }, th.summary),
              th.evolution && h('p', { key: 'evo', className: 'drw-theme-evo' }, `演变脉络：${th.evolution}`),
              h('div', { key: 'items', className: 'drw-theme-items' }, visibleItems.map((it) => {
                const role = it.color === 'rose' ? '红·金句' : it.color === 'sky' ? '蓝·疑惑' : it.color === 'emerald' ? '绿·灵感' : '黄·重点';
                return h('button', {
                  key: it.key || it.highlightId,
                  type: 'button',
                  className: 'drw-theme-item',
                  onClick: () => openFromShelf(it.bookId, it.highlightId),
                }, [
                  h('span', { key: 'meta', className: 'drw-theme-item-meta' }, [
                    h('span', { key: 'dot', className: 'drw-dot', 'data-color': it.color || 'amber' }),
                    h('span', { key: 'bk' }, displayTitleOf({ title: it.bookTitle || '未命名书目' })),
                    it.chapterTitle && h('span', { key: 'cp' }, `· ${it.chapterTitle}`),
                    h('span', { key: 'rl', className: 'drw-theme-role' }, role),
                  ]),
                  it.text && h('span', { key: 'qt', className: 'drw-theme-item-quote' }, `“${it.text.slice(0, 90)}${it.text.length > 90 ? '…' : ''}”`),
                  it.note && h('span', { key: 'nt', className: 'drw-theme-item-note' }, `笔记：${it.note.slice(0, 80)}${it.note.length > 80 ? '…' : ''}`),
                ]);
              })),
              items.length > 4 && h('button', {
                key: 'more',
                type: 'button',
                className: 'drw-theme-more',
                onClick: () => setExpandedThemes((prev) => ({ ...prev, [th.id]: !isOpen })),
              }, isOpen ? '收起' : `展开全部 ${items.length} 条`),
            ]);
          }))),
      ]);

      const currentNote = current ? lastNoteOf(current) : undefined;
      const heroQuote = currentNote && currentNote.text ? currentNote.text : t('shelf.noQuote');
      const heroAge = current && current.lastOpenedAt ? formatAge(current.lastOpenedAt, t, now) : '';
      const shelfNote = current ? (currentNote
        ? h('button', { key: 'note', type: 'button', className: 'drw-shelf-note-card', onClick: () => openFromShelf(current.id, currentNote.id) }, [
          h('span', { key: 'tape', className: 'drw-shelf-tape' }),
          h('span', { key: 'h', className: 'drw-index-card-head' }, [
            h('span', { key: 'w' }, current.chapterTitle || whereOfBook(current)),
            h('span', { key: 'c' }, currentNote.createdAt ? formatAge(currentNote.createdAt, t, now) : ''),
          ]),
          h('span', { key: 'q', className: 'drw-shelf-note-quote' }, '“' + (currentNote.text || currentNote.note) + '”'),
          currentNote.note && h('span', { key: 'b', className: 'drw-shelf-note-body' }, currentNote.note),
          h('span', { key: 'f', className: 'drw-shelf-note-meta' }, t('shelf.openNotes') + ' →'),
        ])
        : h('div', { key: 'note', className: 'drw-shelf-note-empty' }, [
          h('span', { key: 't' }, t('shelf.noNote')),
          h('span', { key: 'h' }, t('shelf.noNoteHint')),
        ])) : null;
      const shelfHero = current ? h('section', { key: 'hero', className: 'drw-shelf-hero' }, [
        h('div', { key: 'sec', className: 'drw-shelf-sec-label' }, '正在阅读'),
        h('div', { key: 'stage', className: 'drw-shelf-stage' }, [
          full ? h('button', { key: 'cover', type: 'button', className: 'drw-shelf-cover-wrap', onClick: () => onOpen(current), title: t('reading.continue') },
            h(ShelfCover, { key: 'c', book: current }))
            : h('button', { key: 'mini', type: 'button', className: 'drw-shelf-mini-cover', onClick: () => onOpen(current), title: t('reading.continue') },
              h(ShelfCover, { key: 'c', book: current, size: 'small' })),
          h('div', { key: 'copy', className: 'drw-shelf-copy' }, [
            h('h2', { key: 'h', className: 'drw-shelf-title' }, displayTitleOf(current)),
            h('p', { key: 'by', className: 'drw-shelf-byline' }, [current.kind.toUpperCase(), current.totalChapters + ' 章', heroAge].filter(Boolean).join(' · ')),
            h('p', { key: 'q', className: 'drw-shelf-quote' }, heroQuote),
            h('div', { key: 'prow', className: 'drw-shelf-prow' }, [
              h('div', { key: 'p', className: 'drw-shelf-progress' }, h('i', { style: { width: current.percent + '%' } })),
              h('span', { key: 'pct', className: 'drw-shelf-pct' }, current.percent + '%'),
            ]),
            h('div', { key: 'a', className: 'drw-shelf-actions' }, [
              h('button', { key: 'c', type: 'button', className: 'drw-shelf-primary', onClick: () => onOpen(current) }, t('shelf.continue')),
              (() => {
                const currentHighlightTotal = (current.highlights || []).length;
                const label = currentHighlightTotal > 0
                  ? '查看本书 ' + currentHighlightTotal + ' 条标注'
                  : (highlightTotal > 0 ? '查看全部 ' + highlightTotal + ' 条标注' : t('shelf.openNotes'));
                return h('button', {
                  key: 'n', type: 'button', className: 'drw-shelf-link',
                  onClick: () => {
                    if (currentNote) { openFromShelf(current.id, currentNote.id); return; }
                    setFilterBook(currentHighlightTotal > 0 ? current.id : 'all');
                    setRailSection('marks');
                    fullShelf.show('marks');
                  },
                }, label);
              })(),
              !full && h('button', { key: 'f', type: 'button', className: 'drw-shelf-link', onClick: () => fullShelf.show() }, t('shelf.full')),
            ]),
          ]),
        ]),
      ]) : h('section', { key: 'hero', className: 'drw-shelf-empty' }, [
        h('h2', { key: 'h', className: 'drw-shelf-title' }, t('shelf.empty')),
        h('p', { key: 'p' }, t('shelf.emptyHint')),
      ]);
      const shelfRows = visibleBooks.map((book) => h(ShelfBookRow, {
        key: book.id, book, now, view: shelfView, onOpen: (entry) => onOpen(entry), onRemove,
      }));
      const shelfCards = (shelfMode === 'library' ? filteredNotes.slice(0, 8) : filteredNotes).map((row) => h(IndexNoteCard, {
        key: row.book.id + ':' + row.highlight.id, book: row.book, highlight: row.highlight,
        onOpen: (book, highlightId) => openFromShelf(book.id, highlightId),
      }));
      const scrollShelf = (id) => {
        if (id === 'drw-shelf-top') {
          const scroller = document.querySelector('.drw-full-shelf .drw-scroll');
          if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        const node = document.getElementById(id);
        if (node) node.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      const fullSidebar = full && h('div', { key: 'rail', className: 'drw-shelf-rail', role: 'navigation', 'aria-label': '书房导航' }, [
        h('div', { key: 'brand', className: 'drw-shelf-brand' }, '书房'),
        h('nav', { key: 'nav', className: 'drw-shelf-nav' }, [
          h('button', {
            key: 's', type: 'button', className: railSection === 'library' ? 'is-active' : '',
            onClick: () => { setRailSection('library'); fullShelf.show('library'); setTimeout(() => scrollShelf('drw-shelf-top'), 20); },
          }, h(Icon, { key: 'i', name: 'bookOpen', size: 15 }), '全部书籍'),
          h('button', {
            key: 'c', type: 'button', className: railSection === 'marks' ? 'is-active' : '',
            onClick: () => { setFilterBook('all'); setRailSection('marks'); fullShelf.show('marks'); setTimeout(() => scrollShelf('drw-shelf-top'), 20); },
          }, h(Icon, { key: 'i', name: 'highlighter', size: 15 }), '划线汇总'),
          h('button', {
            key: 'n', type: 'button', className: railSection === 'note' ? 'is-active' : '',
            onClick: () => { setFilterBook('all'); setRailSection('note'); fullShelf.show('note'); setTimeout(() => scrollShelf('drw-shelf-top'), 20); },
          }, h(Icon, { key: 'i', name: 'note', size: 15 }), '想法批注'),
          h('button', {
            key: 'l', type: 'button', className: railSection === 'links' ? 'is-active' : '',
            onClick: () => { setRailSection('links'); fullShelf.show('links'); setTimeout(() => scrollShelf('drw-shelf-top'), 20); },
          }, h(Icon, { key: 'i', name: 'link', size: 15 }), '思想关联'),
        ]),
        h('div', { key: 'foot', className: 'drw-shelf-rail-foot' }, [
          h('button', { key: 'imp', type: 'button', className: 'drw-shelf-rail-import', onClick: () => uploadRef.current && uploadRef.current.click() }, t('shelf.import')),
          h('div', { key: 'stat', className: 'drw-shelf-rail-stat' }, [
            h('span', { key: 's' }, sorted.length + ' 本书 · ' + highlightTotal + ' 条标注'),
            h('button', {
              key: 'bk', type: 'button', className: 'drw-shelf-link', style: { fontSize: 11.5, padding: 0 },
              onClick: () => {
                if (shelfMode !== 'library') fullShelf.show('library');
                setTimeout(() => scrollShelf('drw-shelf-backup'), 40);
              },
            }, '备份'),
          ]),
        ]),
      ]);
      const fullHeader = full && h('header', { key: 'full-top', className: 'drw-shelf-top' }, [
        searchBar,
        h('div', { key: 'actions', className: 'drw-shelf-top-actions' }, [
          h(FindBooksButton, { key: 'find' }),
          shelfMode === 'library' && (() => {
            const meta = shelfView === 'spine'
              ? { icon: 'bookOpen', label: '书脊', title: '当前：竖排书脊（点击切换视图）', next: 'list' }
              : shelfView === 'list'
                ? { icon: 'list', label: '列表', title: '当前：列表视图（点击切换视图）', next: 'grid' }
                : { icon: 'library', label: '封面', title: '当前：封面书架（点击切换视图）', next: 'spine' };
            return h('button', {
              key: 'view',
              type: 'button',
              className: 'drw-shelf-view-btn',
              title: meta.title,
              'aria-label': meta.title,
              onClick: () => setShelfView(meta.next),
            }, [
              h(Icon, { key: 'i', name: meta.icon, size: 13 }),
              h('span', { key: 't' }, meta.label),
            ]);
          })(),
          h(IconButton, { key: 'close', label: t('shelf.exit'), onClick: closeFull }, h(Icon, { name: 'x' })),
        ]),
      ]);

      return h('div', { className: 'drw-root' + (full ? ' is-full-shelf' : ''), 'data-drw-picker': true, 'data-drw-skin': skin === 'auto' ? undefined : skin }, [
        h('style', { key: 'css' }, CSS),
        full ? h('div', { key: 'shell', className: 'drw-shelf-shell' }, [
          fullSidebar,
          h('div', { key: 'main', className: 'drw-shelf-main' }, [
            fullHeader,
            h('div', { key: 'scroll', className: 'drw-scroll' }, [
              h('div', { key: 'body', className: 'drw-page-body' }, [
                h('div', { key: 'shelf', className: 'drw-shelf' }, [
                  error && h('div', { key: 'err', className: 'drw-error', role: 'alert' }, error),
                  h('input', {
                    key: 'f', ref: uploadRef, type: 'file', multiple: true,
                    accept: '.epub,.pdf,.md,.txt,.csv', style: { display: 'none' },
                    onChange: (event) => { addFiles(event.target.files); event.target.value = ''; },
                  }),
                  shelfMode === 'library' && h(React.Fragment, { key: 'page-lib' }, [
                    !needle && shelfHero,
                    h('div', { key: 'shelf-head', className: 'drw-shelf-section' }, [
                      h('h3', { key: 't' }, '全部书籍'),
                      h('span', { key: 'n' }, String(visibleBooks.length)),
                    ]),
                    visibleBooks.length === 0
                      ? h('div', { key: 'empty', className: 'drw-empty' }, [
                        h('span', { key: 'i', className: 'drw-empty-icon' }, h(Icon, { name: needle ? 'search' : 'bookOpen', size: 21 })),
                        h('span', { key: 't' }, t(needle ? 'search.noMatch' : 'library.empty')),
                      ])
                      : h('div', { key: 'rows', className: 'drw-shelf-list', 'data-view': shelfView, role: 'list' }, [
                        ...shelfRows,
                        shelfView === 'spine' && h('button', {
                          key: 'add-spine', type: 'button', className: 'drw-spine-add',
                          onClick: () => uploadRef.current && uploadRef.current.click(),
                        }, '＋ 放入新书'),
                      ]),
                    backupTools,
                  ]),
                  (shelfMode === 'marks' || shelfMode === 'note') && h(React.Fragment, { key: 'page-notes' }, [
                    h('div', { key: 'cards-head', className: 'drw-shelf-section' }, [
                      h('h3', { key: 't' }, shelfMode === 'marks' ? '全部划线句子' : '全部想法批注'),
                      h('span', { key: 'n' }, String(filteredNotes.length)),
                    ]),
                    sorted.length > 1 && h('div', { key: 'filter', className: 'drw-filter' }, [
                      h('button', { key: 'all', type: 'button', className: 'drw-chip', 'aria-pressed': filterBook === 'all', onClick: () => setFilterBook('all') }, t('library.filterAll')),
                      ...sorted.map((book) => {
                        const bt = displayTitleOf(book);
                        return h('button', {
                          key: book.id, type: 'button', className: 'drw-chip', 'aria-pressed': filterBook === book.id,
                          title: book.title || book.name || bt, onClick: () => setFilterBook(book.id),
                        }, bt.length > 14 ? bt.slice(0, 14) + '…' : bt);
                      }),
                    ]),
                    shelfCards.length > 0
                      ? h('div', { key: 'cards', id: 'drw-shelf-cards', className: 'drw-shelf-cards' }, shelfCards)
                      : h('div', { key: 'nempty', className: 'drw-state' }, t('library.noNotes')),
                  ]),
                  shelfMode === 'links' && h(React.Fragment, { key: 'page-links' }, [
                    themeSection,
                    h('div', { key: 'lsec', id: 'drw-shelf-links', className: 'drw-shelf-section' }, [
                      h('h3', { key: 't' }, t('library.links')),
                      h('span', { key: 'n' }, String(resolvedLinks.length)),
                    ]),
                    resolvedLinks.length === 0
                      ? h('div', { key: 'lempty', className: 'drw-state' }, t('library.noLinks'))
                      : h('div', { key: 'links', style: { display: 'flex', flexDirection: 'column', gap: 7 } }, resolvedLinks.map((row) => h(ThoughtLinkCard, {
                        key: row.link.id, ...row,
                        onOpen: (book, highlightId) => openFromShelf(book.id, highlightId),
                        onRemove: (id) => links.remove(id),
                      }))),
                  ]),
                ]),
              ]),
            ]),
          ]),
        ]) : h(React.Fragment, { key: 'compact' }, [
        h('div', { key: 'top', className: 'drw-top' }, [
          h('div', { key: 'tabs', className: 'drw-top-tabs', role: 'tablist' }, [
            h('button', { key: 'r', type: 'button', role: 'tab', className: 'drw-top-tab', 'aria-selected': tab === 'read', onClick: () => setTab('read') }, t('top.read')),
            h('button', { key: 'l', type: 'button', role: 'tab', className: 'drw-top-tab', 'aria-selected': tab === 'library', onClick: () => setTab('library') }, t('top.library')),
          ]),
          h(LaneSwitcher, { key: 'lanes', compact: true }),
          h(FindBooksButton, { key: 'find' }),
          h(IconButton, { key: 'full', label: t('shelf.full'), onClick: () => fullShelf.show() }, h(Icon, { name: 'maximize' })),
          h(LayoutSwitch, { key: 'lay' }),
          h(SkinPicker, { key: 'sk' }),
          h(SpoilerSwitch, { key: 's' }),
        ]),
        h('div', { key: 'scroll', className: 'drw-scroll' }, [
          h('div', { key: 'body', className: 'drw-page-body' }, tab === 'read' ? [
            h('div', { key: 'hero', className: 'drw-hero' }, [
              h('h2', { key: 'h' }, t('tab.title')),
              h('p', { key: 'p' }, t('home.hint')),
              spoilerOn && h('p', { key: 'lock', className: 'drw-lock-note' }, h(Icon, { key: 'i', name: 'lock', size: 12 }), t('spoiler.on')),
            ]),
            searchBar,
            h(UploadBox, { key: 'upload', busy, onFiles: addFiles }),
            error && h('div', { key: 'err', className: 'drw-error', role: 'alert' }, error),
            current && h(React.Fragment, { key: 'cur' }, [
              h('div', { key: 'sec', className: 'drw-section' }, h('span', { className: 'drw-section-title' }, t('home.continue'))),
              h('button', { key: 'card', type: 'button', className: 'drw-continue', onClick: () => onOpen(current) }, [
                h('div', { key: 'top', className: 'drw-continue-top' }, [
                  h('span', { key: 'i', className: 'drw-badge', 'data-kind': current.kind }, h(Icon, { name: FILE_KIND_ICONS[current.kind] || 'fileText', size: 19 })),
                  h('span', { key: 't', className: 'drw-continue-text' }, [
                    h('span', { key: 'n', className: 'drw-continue-name' }, current.title || current.name),
                    h('span', { key: 'm', className: 'drw-continue-meta' }, whereOfBook(current) + ' · ' + t('book.percent', { percent: current.percent })),
                  ]),
                  h('span', { key: 'cta', className: 'drw-cta' }, t('reading.continue'), h(Icon, { name: 'chevronRight', size: 13 })),
                ]),
                h(ProgressBar, { key: 'p', percent: current.percent }),
              ]),
            ]),
            h('div', { key: 'hsec', className: 'drw-section' }, [
              h('span', { key: 't', className: 'drw-section-title' }, [t('history.title'), visibleBooks.length > 0 && h('span', { key: 'n', className: 'drw-section-count' }, String(visibleBooks.length))]),
            ]),
            visibleBooks.length === 0
              ? h('div', { key: 'empty', className: 'drw-empty' }, [
                h('span', { key: 'i', className: 'drw-empty-icon' }, h(Icon, { name: needle ? 'search' : 'bookOpen', size: 21 })),
                h('span', { key: 't' }, t(needle ? 'search.noMatch' : 'history.empty')),
              ])
              : h('div', { key: 'list', className: 'drw-list', role: 'list' }, visibleBooks.map((book) => h(BookRow, {
                key: book.id, book, now, onOpen, onRemove,
              }))),
          ] : [
            h('div', { key: 'shelf', className: 'drw-shelf' }, [
              shelfMode === 'library' && shelfHero,
              !full && searchBar,
              error && h('div', { key: 'err', className: 'drw-error', role: 'alert' }, error),
              shelfMode === 'library' && h('div', { key: 'stats', className: 'drw-shelf-stats' }, [
                h('span', { key: 'b' }, t('shelf.books', { count: sorted.length })),
                h('span', { key: 'h' }, t('shelf.notes', { count: highlightTotal })),
                h('span', { key: 'l' }, t('shelf.links', { count: resolvedLinks.length })),
              ]),
              shelfMode === 'library' && h('div', { key: 'shelf-head', className: 'drw-shelf-section' }, [
                h('h3', { key: 't' }, t('shelf.reading')),
                h('span', { key: 'n' }, String(visibleBooks.length)),
              ]),
              shelfMode === 'library' && (visibleBooks.length === 0
                ? h('div', { key: 'empty', className: 'drw-empty' }, [
                  h('span', { key: 'i', className: 'drw-empty-icon' }, h(Icon, { name: needle ? 'search' : 'bookOpen', size: 21 })),
                  h('span', { key: 't' }, t(needle ? 'search.noMatch' : 'library.empty')),
                ])
                : h('div', { key: 'rows', className: 'drw-shelf-list', role: 'list' }, shelfRows)),
              h('div', { key: 'cards-head', className: 'drw-shelf-section' }, [
                h('h3', { key: 't' }, shelfMode === 'marks' ? '全部划线句子' : shelfMode === 'note' ? '全部想法批注' : t('shelf.cards')),
                h('span', { key: 'n' }, String(filteredNotes.length)),
              ]),
              sorted.length > 1 && h('div', { key: 'filter', className: 'drw-filter' }, [
                h('button', { key: 'all', type: 'button', className: 'drw-chip', 'aria-pressed': filterBook === 'all', onClick: () => setFilterBook('all') }, t('library.filterAll')),
                ...sorted.map((book) => {
                  const bt = displayTitleOf(book);
                  return h('button', {
                    key: book.id, type: 'button', className: 'drw-chip', 'aria-pressed': filterBook === book.id,
                    title: book.title || book.name || bt, onClick: () => setFilterBook(book.id),
                  }, bt.length > 14 ? bt.slice(0, 14) + '…' : bt);
                }),
              ]),
              shelfCards.length > 0
                ? h('div', { key: 'cards', id: 'drw-shelf-cards', className: 'drw-shelf-cards' }, shelfCards)
                : h('div', { key: 'nempty', className: 'drw-state' }, t('library.noNotes')),
              backupTools,
              h('div', { key: 'import-row', className: 'drw-shelf-import-row' }, [
                h('button', { key: 'b', type: 'button', className: 'drw-shelf-import', onClick: () => uploadRef.current && uploadRef.current.click() }, '＋ ' + t('shelf.import')),
                h('input', {
                  key: 'f', ref: uploadRef, type: 'file', multiple: true,
                  accept: '.epub,.pdf,.md,.txt,.csv', style: { display: 'none' },
                  onChange: (event) => { addFiles(event.target.files); event.target.value = ''; },
                }),
              ]),
              themeSection,
              h('div', { key: 'lsec', id: 'drw-shelf-links', className: 'drw-shelf-section' }, [
                h('h3', { key: 't' }, t('library.links')),
                h('span', { key: 'n' }, String(resolvedLinks.length)),
              ]),
              resolvedLinks.length === 0
                ? h('div', { key: 'lempty', className: 'drw-state' }, t('library.noLinks'))
                : h('div', { key: 'links', style: { display: 'flex', flexDirection: 'column', gap: 7 } }, resolvedLinks.map((row) => h(ThoughtLinkCard, {
                  key: row.link.id, ...row,
                  onOpen: (book, highlightId) => openFromShelf(book.id, highlightId),
                  onRemove: (id) => links.remove(id),
                }))),
            ]),
          ]),
        ]),
        ]),
      ]);
    }
