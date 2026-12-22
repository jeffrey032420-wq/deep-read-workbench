/* ---- 00-head.js ---- */
window.__ModuleLoader__.load({
  id: 'dsh-deep-read-workbench',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useRef, useCallback, useMemo } = React;

    const NS = 'deepReadWorkbench';
    const CLIENT_VERSION = '6';
    const PICKER_ID = 'dsh-deep-read-workbench';
    const PICKER_KIND = 'deepread-workbench';
    const VIEWER_ID = 'dsh-deep-read-workbench/viewer';
    const VIEWER_KIND = 'deepread-workbench-viewer';
    const ADDRESS_PREFIX = 'dsh-resource://dsh-deep-read-workbench/';
    const HOST_ROUTE = '/dsh-deep-read-workbench/api';
    const MAX_SELECTION = 100000;
    const MIN_ZOOM = 0.25;
    const MAX_ZOOM = 4;
    const PAGE_GAP = 12;
    const PAGE_INSET = 12;
    const MAX_CANVAS_PIXELS = 16777216;
    const MAX_TEXT_CHARS = 1000000;
    const MAX_TABLE_ROWS = 2000;
    const MAX_TABLE_COLS = 200;
    const TOOLBAR_HEIGHT = 44;
    const UNLOCK_PAGE_CAP = 80;
    const UNLOCK_CHAPTER_CAP = 400;
    const UNLOCK_PAGE_CHARS = 8000;
    const UNLOCK_TOTAL_CHARS = 160000;

    /** Four highlight inks. The fill drives PDF overlays and EPUB annotations; `paper` is the card tint. */
    const COLORS = {
      amber: { id: 'amber', zh: '灵感金', en: 'Inspiration amber', fill: '#f59e0b', ink: '#7c4a03', paper: 'rgba(245,158,11,.30)' },
      emerald: { id: 'emerald', zh: '共鸣绿', en: 'Resonance green', fill: '#10b981', ink: '#065f46', paper: 'rgba(16,185,129,.28)' },
      sky: { id: 'sky', zh: '概念蓝', en: 'Concept blue', fill: '#0ea5e9', ink: '#075985', paper: 'rgba(14,165,233,.27)' },
      rose: { id: 'rose', zh: '质疑红', en: 'Challenge rose', fill: '#f43f5e', ink: '#881337', paper: 'rgba(244,63,94,.26)' },
    };
    const COLOR_ORDER = ['amber', 'emerald', 'sky', 'rose'];
    const COLOR_LABEL_KEY = {
      amber: 'color.amber', emerald: 'color.emerald', sky: 'color.sky', rose: 'color.rose',
    };

    const TEXT_EXTENSIONS = new Set(['txt', 'md']);
    const TABLE_EXTENSIONS = { csv: ',' };
    const SHEET_EXTENSIONS = new Set(['xlsx', 'xls']);
    const ACCEPT = ['pdf', 'epub'].concat(Array.from(TEXT_EXTENSIONS), Object.keys(TABLE_EXTENSIONS), Array.from(SHEET_EXTENSIONS)).map((ext) => '.' + ext).join(',');

    /** Mutable plugin state shared by the separately mounted slot components. */
    const runtime = { ctx: undefined, require: undefined, controllers: new Map(), overlay: undefined };
    /** Latest composer input face, published by a component mounted inside the composer scope. */
    const bridge = { sessionId: undefined, actions: undefined };

    function tr(key, params) {
      const ctx = runtime.ctx;
      if (ctx && ctx.locale) return ctx.locale.bind(NS)(key, params);
      return key;
    }

    function lookup(name) {
      const ctx = runtime.ctx;
      if (!ctx) return undefined;
      try {
        const found = ctx.get(name);
        if (found !== undefined) return found;
      } catch (error) { /* fall through to property access */ }
      try {
        return ctx[name];
      } catch (error) {
        return undefined;
      }
    }

    function newId() {
      return crypto.randomUUID ? crypto.randomUUID() : 'b' + Date.now() + Math.random().toString(16).slice(2);
    }
    function clamp(value, min, max) {
      return Math.max(min, Math.min(max, value));
    }
    const FONT_OPTIONS = [
      { id: 'kai', labelKey: 'font.kai', css: '"KaiTi","STKaiti","Kaiti SC","Songti SC",serif' },
      { id: 'song', labelKey: 'font.song', css: '"Songti SC","SimSun","STSong",serif' },
      { id: 'hei', labelKey: 'font.hei', css: '"Microsoft YaHei","PingFang SC","Heiti SC",sans-serif' },
      { id: 'system', labelKey: 'font.system', css: '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif' },
    ];
    function normalizeFontFamily(value) {
      return FONT_OPTIONS.some((option) => option.id === value) ? value : 'system';
    }
    function fontFamilyCss(value) {
      return (FONT_OPTIONS.find((option) => option.id === value) || FONT_OPTIONS[FONT_OPTIONS.length - 1]).css;
    }
    function describe(error, fallback) {
      const message = error && error.message ? String(error.message) : '';
      return message ? fallback + ': ' + message : fallback;
    }
    function formatSize(bytes) {
      if (typeof bytes !== 'number') return '';
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(bytes < 10240 ? 1 : 0) + ' KB';
      return (bytes / 1024 / 1024).toFixed(1) + ' MB';
    }
    function formatAge(timestamp, t, now) {
      if (typeof timestamp !== 'number') return '';
      const diff = now - timestamp;
      const minute = 60 * 1000;
      const hour = 60 * minute;
      const day = 24 * hour;
      if (diff < minute) return t('history.justNow');
      if (diff < hour) return t('history.minutesAgo', { count: Math.floor(diff / minute) });
      if (diff < day) return t('history.hoursAgo', { count: Math.floor(diff / hour) });
      if (diff < 2 * day) return t('history.yesterday');
      if (diff < 7 * day) return t('history.daysAgo', { count: Math.floor(diff / day) });
      const date = new Date(timestamp);
      const sameYear = date.getFullYear() === new Date(now).getFullYear();
      try {
        return date.toLocaleDateString(undefined, sameYear ? { month: 'numeric', day: 'numeric' } : { year: 'numeric', month: 'numeric', day: 'numeric' });
      } catch (error) {
        return date.toISOString().slice(0, 10);
      }
    }
    function extensionOf(name) {
      const match = /\.([A-Za-z0-9]+)$/.exec(String(name || ''));
      return match ? match[1].toLowerCase() : '';
    }
    function baseName(name) {
      return String(name || '').replace(/\.[A-Za-z0-9]+$/, '');
    }
    function fileKind(name) {
      const ext = extensionOf(name);
      if (ext === 'pdf') return 'pdf';
      if (ext === 'epub') return 'epub';
      if (SHEET_EXTENSIONS.has(ext)) return 'sheet';
      if (TABLE_EXTENSIONS[ext]) return 'table';
      if (TEXT_EXTENSIONS.has(ext)) return 'text';
      return undefined;
    }
    /** UTF-8 first; legacy Chinese text files are usually GB18030. */
    function decodeText(buffer) {
      const bytes = new Uint8Array(buffer);
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch (error) {
        try {
          return new TextDecoder('gb18030').decode(bytes);
        } catch (fallback) {
          return new TextDecoder().decode(bytes);
        }
      }
    }
    /** Minimal RFC 4180 parser: quoted cells, doubled quotes, CRLF; stops after maxRows rows. */
    function parseDelimited(text, delimiter, maxRows) {
      const rows = [];
      let row = [];
      let cell = '';
      let quoted = false;
      let i = 0;
      const n = text.length;
      while (i < n) {
        const c = text[i];
        if (quoted) {
          if (c === '"') {
            if (text[i + 1] === '"') { cell += '"'; i += 2; continue; }
            quoted = false;
            i += 1;
            continue;
          }
          cell += c;
          i += 1;
          continue;
        }
        if (c === '"' && cell === '') { quoted = true; i += 1; continue; }
        if (c === delimiter) { row.push(cell); cell = ''; i += 1; continue; }
        if (c === '\n' || c === '\r') {
          if (c === '\r' && text[i + 1] === '\n') i += 1;
          row.push(cell);
          rows.push(row);
          row = [];
          cell = '';
          i += 1;
          if (rows.length >= maxRows) return { rows, truncated: i < n };
          continue;
        }
        cell += c;
        i += 1;
      }
      if (cell !== '' || row.length > 0) {
        row.push(cell);
        rows.push(row);
      }
      return { rows, truncated: false };
    }

    /** Address of one stored book; the file name rides along so a restored tab can title itself synchronously. */
    function storedAddress(id, name) {
      return ADDRESS_PREFIX + encodeURIComponent(id) + '/' + encodeURIComponent(name);
    }
    function parseAddress(address) {
      try {
        if (typeof address !== 'string' || !address.startsWith(ADDRESS_PREFIX)) return undefined;
        const [id, name] = address.slice(ADDRESS_PREFIX.length).split('?')[0].split('/');
        if (!id || !name) return undefined;
        return { id: decodeURIComponent(id), name: decodeURIComponent(name) };
      } catch (error) {
        return undefined;
      }
    }

    function memoizeAsync(load) {
      let promise;
      return () => {
        if (!promise) {
          promise = load();
          promise.catch(() => { promise = undefined; });
        }
        return promise;
      };
    }
    function createEmitter() {
      const listeners = new Set();
      return {
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
        emit(...args) {
          listeners.forEach((listener) => listener(...args));
        },
      };
    }
    const readerFrames = new Set();
    const frameEvents = createEmitter();

    function svg(size, className, children) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', className, 'aria-hidden': true,
        style: { display: 'block', flex: 'none' },
      }, children);
    }
    const paths = (...ds) => ds.map((d) => ['path', { d }]);
    const fileText = paths('M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z', 'M14 2v5a1 1 0 0 0 1 1h5', 'M10 9H8', 'M16 13H8', 'M16 17H8');

    const ICONS = {
      bookOpen: paths('M12 5v16', 'M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z'),
      library: paths('M16 6l4 14', 'M12 6v14', 'M8 8v12', 'M4 4v16'),
      spreadsheet: paths('M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z', 'M14 2v5a1 1 0 0 0 1 1h5', 'M8 13h2', 'M14 13h2', 'M8 17h2', 'M14 17h2'),
      alignLeft: paths('M21 5H3', 'M15 12H3', 'M17 19H3'),
      fileText,
      upload: paths('M12 16V4M7 9l5-5 5 5', 'M5 20h14'),
      download: paths('M12 4v12M7 11l5 5 5-5', 'M5 20h14'),
      history: paths('M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5', 'M12 7v5l4 2'),
      trash: paths('M10 11v6', 'M14 11v6', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M3 6h18', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'),
      settings: [...paths('M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915'), ['circle', { cx: 12, cy: 12, r: 3 }]],
      arrowLeft: paths('m12 19-7-7 7-7', 'M19 12H5'),
      chevronLeft: paths('m15 18-6-6 6-6'),
      chevronRight: paths('m9 18 6-6-6-6'),
      chevronDown: paths('m6 9 6 6 6-6'),
      plus: paths('M12 5v14M5 12h14'),
      minus: paths('M5 12h14'),
      fit: paths('M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3'),
      list: paths('M3 5h.01', 'M3 12h.01', 'M3 19h.01', 'M8 5h13', 'M8 12h13', 'M8 19h13'),
      refresh: paths('M20 11a8 8 0 1 0-2.3 5.7', 'M20 4v7h-7'),
      check: paths('m5 12 5 5 9-10'),
      x: paths('M18 6 6 18M6 6l12 12'),
      eye: [...paths('M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0'), ['circle', { cx: 12, cy: 12, r: 3 }]],
      eyeOff: paths('M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49', 'M14.084 14.158a3 3 0 0 1-4.242-4.242', 'M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143', 'm2 2 20 20'),
      sparkle: [...paths('M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z', 'M20 2v4', 'M22 4h-4'), ['circle', { cx: 4, cy: 20, r: 2 }]],
      highlighter: paths('m9 11-6 6v3h9l3-3', 'm22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4'),
      note: paths('M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5z', 'M15 3v6h6'),
      link: paths('M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'),
      lock: [...paths('M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M7 11V7a5 5 0 0 1 10 0v4')],
      unlock: paths('M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M7 11V7a5 5 0 0 1 9.9-1'),
      scroll: paths('M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4', 'M19 17V5a2 2 0 0 0-2-2H4'),
      columns: [...paths('M3 3h18v18H3z'), ...paths('M12 3v18')],
      book: paths('M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20'),
      edit: paths('M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z', 'm15 5 4 4'),
      search: [...paths('m21 21-4.34-4.34'), ['circle', { cx: 11, cy: 11, r: 8 }]],
      palette: [...paths('M12 22a10 10 0 1 1 0-20c5.5 0 10 4.5 10 10a5 5 0 0 1-5 5h-2.2a1.8 1.8 0 0 0-1.3 3.1A1.8 1.8 0 0 1 12 22z'), ['circle', { cx: 7.5, cy: 10.5, r: 1 }], ['circle', { cx: 12, cy: 7.5, r: 1 }], ['circle', { cx: 16.5, cy: 10.5, r: 1 }]],
      maximize: paths('M8 3H5a2 2 0 0 0-2 2v3', 'M16 3h3a2 2 0 0 1 2 2v3', 'M8 21H5a2 2 0 0 1-2-2v-3', 'M16 21h3a2 2 0 0 0 2-2v-3'),
      message: paths('M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'),
    };
    function Icon(props) {
      const shapes = ICONS[props.name] || ICONS.book;
      return svg(props.size || 15, props.className, shapes.map(([tag, attrs], index) => h(tag, { key: index, ...attrs })));
    }
    const FILE_KIND_ICONS = { epub: 'bookOpen', sheet: 'spreadsheet', table: 'spreadsheet', text: 'alignLeft', pdf: 'book' };

    function IconButton(props) {
      const { label, className, active, ...rest } = props;
      return h('button', {
        type: 'button',
        className: 'drw-icon-btn' + (className ? ' ' + className : '') + (active ? ' is-active' : ''),
        title: label, 'aria-label': label, 'aria-pressed': active || undefined, ...rest,
      }, props.children);
    }

/* ---- 10-locale.js ---- */
    const zh = {
      'tab.title': '深度阅读',
      'guide.description': '阅读、划线、批注与跨书关联',
      'top.read': '阅读',
      'top.library': '书架与卡片',
      'top.spoiler': '防剧透',
      'spoiler.on': '防剧透已开启：模型只能看到当前进度及之前的章节与笔记',
      'spoiler.off': '防剧透已关闭：模型可以看到已同步的全部内容',
      'spoiler.toggle': '防剧透伴读锁',
      'spoiler.defaultOn': '默认开启',
      'spoiler.toastOn': '防剧透已开启：只同步当前进度及之前',
      'spoiler.toastOff': '防剧透已关闭',
      'skin.title': '阅读皮肤',
      'skin.auto': '跟随外观',
      'skin.paper': '纸白',
      'skin.sepia': '米黄',
      'skin.ink': '墨黑',
      'skin.toast': '已切换皮肤：{name}',
      'layout.title': '阅读布局',
      'layout.left': '阅读在左',
      'layout.right': '阅读在右',
      'layout.leftOn': '阅读在左，聊天在右',
      'layout.rightOn': '阅读在右，聊天在左',
      'layout.narrow': '窗口较窄时自动保持原布局',
      'immersive.enter': '沉浸阅读',
      'immersive.exit': '退出沉浸',
      'immersive.hint': '只留书页，按 Esc 退出',
      'immersive.on': '已进入沉浸阅读，按 Esc 或右上角退出',
      'immersive.chat': '聊天',
      'immersive.chatOpen': '收起聊天',
      'immersive.chatHint': '在书页右侧浮出聊天，不退出沉浸',
      'immersive.resize': '左右拖动，调整聊天与阅读宽度',
      'immersive.pull': '向左拖动边缘，拉出聊天',
      'workspace.entry': '阅读工作区',
      'workspace.title': '阅读工作区',
      'workspace.hint': '四个独立会话：开卷、标记、Note、技术更新。各自有独立聊天记录；开卷/标记/Note 共享当前阅读进度。',
      'workspace.existing': '已有会话',
      'workspace.create': '新建',
      'workspace.opening': '正在打开…',
      'workspace.failed': '无法打开工作区会话',
      'workspace.opened': '已打开「{name}」',
      'workspace.created': '已创建四个阅读聊天：开卷 / 标记 / Note / 技术更新',
      'lane.synced': '已同步到阅读器',
      'rail.title': '标注',
      'rail.open': '标注侧栏',
      'rail.chapter': '本章',
      'rail.all': '全部',
      'rail.empty': '这一章还没有划线',
      'rail.allEmpty': '这本书还没有划线',
      'rail.edit': '编辑',
      'rail.close': '关闭',
      'rail.count': '{count} 条',
      'rail.filter': '按颜色筛选',
      'shelf.continue': '继续阅读',
      'shelf.openNotes': '打开标注',
      'shelf.lastNote': '上次到这里',
      'shelf.noQuote': '读到哪儿，就从哪儿继续。',
      'shelf.noNote': '还没有笔记',
      'shelf.noNoteHint': '读到打动你的地方，写一句。',
      'shelf.books': '{count} 本',
      'shelf.notes': '{count} 条标注',
      'shelf.links': '{count} 条关联',
      'shelf.reading': '在读',
      'shelf.cards': '最近卡片',
      'shelf.import': '导入一本书',
      'shelf.entry': '书架',
      'shelf.empty': '书架还是空的',
      'shelf.emptyHint': '导入一本书，从一个句子开始。',
      'shelf.full': '全屏书架',
      'shelf.exit': '回到阅读',
      'shelf.navReading': '在读',
      'shelf.navShelf': '书架',
      'shelf.navCards': '卡片',
      'shelf.navNotes': '标注',
      'search.placeholder': '搜索书名、划线、笔记…',
      'search.clear': '清除搜索',
      'search.noMatch': '没有匹配的书或标注',
      'backup.title': '备份与恢复',
      'backup.hint': '导出划线、笔记和关联；书籍文件不包含在 JSON 中',
      'backup.exportJson': '导出 JSON',
      'backup.exportMd': '导出 Markdown',
      'backup.import': '导入备份',
      'backup.importing': '正在导入…',
      'backup.imported': '已导入 {books} 本书、{notes} 条标注，跳过 {skipped} 本缺少文件的书',
      'backup.invalid': '备份文件格式不正确',
      'backup.empty': '还没有可备份的划线或笔记',
      'workspace.independent': '独立会话',
      'workspace.switch': '切换车道',
      'lane.reader.desc': '打开或切换书，按当前进度陪你读',
      'lane.marks.desc': '整理划线、颜色、金句和跨书关联',
      'lane.note.desc': '记录想法、打磨观点、回顾旧笔记',
      'lane.tech.desc': '修改这个阅读器：UI、功能、构建与热重载',
      'upload.button': '导入书籍',
      'upload.importing': '正在导入…',
      'upload.drop': '或把 PDF / EPUB / Markdown / TXT / CSV 拖到这里',
      'upload.formats': '支持 pdf、epub、markdown、txt、xlsx、csv',
      'upload.dropActive': '松开即可导入',
      'upload.failed': '保存失败，可能是浏览器存储空间不足',
      'history.title': '阅读历史',
      'history.empty': '还没有导入过书籍',
      'history.remove': '从书架删除',
      'history.clear': '清空',
      'history.justNow': '刚刚',
      'history.minutesAgo': '{count} 分钟前',
      'history.hoursAgo': '{count} 小时前',
      'history.yesterday': '昨天',
      'history.daysAgo': '{count} 天前',
      'history.missing': '文件已不在书架中，请重新导入',
      'home.continue': '继续阅读',
      'home.shelf': '书架速览',
      'home.empty': '导入第一本书，开始深度阅读',
      'home.hint': '划线、写想法，或把原文发给左侧对话',
      'book.progress': '第 {current} / {total} 章',
      'book.page': '第 {page} / {total} 页',
      'book.highlights': '{count} 条划线',
      'book.notes': '{count} 条想法',
      'book.links': '{count} 条关联',
      'book.open': '打开',
      'book.lastRead': '上次阅读',
      'book.remove': '移出书架',
      'book.percent': '{percent}%',
      'library.title': '书架与卡片',
      'library.stats.books': '{count} 本书',
      'library.stats.highlights': '{count} 条划线',
      'library.stats.links': '{count} 条关联',
      'library.filter': '按书筛选',
      'library.filterAll': '全部书籍',
      'library.notes': '划线 / 想法',
      'library.links': '思想关联',
      'library.noNotes': '这本书还没有划线或想法',
      'library.noLinks': '跨书关联会出现在这里',
      'library.empty': '书架还是空的',
      'library.jump': '跳转',
      'library.thoughtLink': '跨书思想关联',
      'library.linkCount': '{count} 条',
      'notes.empty': '还没有划线',
      'notes.chapter': '第 {n} 章',
      'notes.page': '第 {n} 页',
      'notes.delete': '删除划线',
      'notes.edit': '编辑想法',
      'notes.jump': '跳转',
      'viewer.loading': '正在加载书籍…',
      'viewer.loadingText': '正在加载…',
      'viewer.failed': '无法显示此文件',
      'viewer.failedText': '无法显示此文件',
      'viewer.retry': '重试',
      'viewer.reload': '重新加载',
      'viewer.toc': '目录',
      'viewer.notes': '划线',
      'viewer.zoomIn': '放大',
      'viewer.zoomOut': '缩小',
      'font.title': '阅读字体',
      'font.kai': '楷体',
      'font.song': '宋体',
      'font.hei': '黑体',
      'font.system': '系统',
      'viewer.fit': '适应宽度',
      'viewer.mode': '阅读模式',
      'viewer.mode.scroll': '滚动',
      'viewer.mode.paged': '分页',
      'viewer.mode.scrollHint': '上下滚动模式',
      'viewer.mode.pagedHint': '分页模式',
      'viewer.prev': '上一页',
      'viewer.next': '下一页',
      'viewer.chapter': '第 {n} 章',
      'viewer.page': '第 {n} 页',
      'viewer.backToShelf': '返回书架',
      'viewer.epubLoading': '正在排版…',
      'viewer.truncatedText': '内容过长，仅显示前 100 万字符',
      'viewer.truncatedRows': '内容过长，仅显示前 2000 行',
      'viewer.password': '此 PDF 需要密码，暂不支持打开',
      'viewer.emptySheet': '这个工作表是空的',
      'viewer.rows': '{count} 行',
      'viewer.chars': '{count} 字符',
      'viewer.showSource': '查看源码',
      'viewer.showRendered': '查看渲染效果',
      'selection.hint': '划词后使用浮动工具栏',
      'action.highlight': '划线',
      'action.note': '写想法',
      'action.ask': '发给对话',
      'action.copy': '复制',
      'action.delete': '删除',
      'action.cancel': '取消',
      'action.save': '保存',
      'note.new': '新的想法',
      'note.edit': '编辑想法',
      'note.placeholder': '写下此刻的想法、疑问或联想…',
      'note.quote': '原文',
      'note.color': '高亮颜色',
      'note.saved': '想法已保存',
      'note.highlighted': '已添加高亮',
      'note.forQuote': '这条笔记对应这句话',
      'note.cloudsShow': '展开所有批注',
      'note.cloudsHide': '收起所有批注',
      'note.markersShow': '显示批注',
      'note.markersHide': '隐藏批注',
      'note.deleted': '已删除划线',
      'note.needText': '请先选中一段文字',
      'note.suggest': '主题共鸣 · 可建立跨书关联',
      'note.suggestEmpty': '其他书里暂未发现明显共鸣',
      'note.link': '建立关联',
      'note.linked': '已建立关联',
      'note.alreadyLinked': '已关联',
      'note.askPrompt': '请结合这段原文和我的想法，和我讨论。',
      'ask.context': '【伴读上下文 · 《{book}》】',
      'ask.progress': '进度：{where} · {percent}%',
      'ask.spoilerOn': '防剧透模式开启：只讨论到我当前进度，禁止提及后续章节与结局。',
      'ask.spoilerOff': '防剧透模式关闭。',
      'ask.quote': '原文：',
      'ask.thought': '我的想法：',
      'note.askSent': '已发给对话',
      'note.noSession': '当前没有可用的对话输入框',
      'note.chapterOf': '《{book}》 · {where}',
      'color.amber': '灵感金',
      'color.emerald': '共鸣绿',
      'color.sky': '疑惑蓝',
      'color.rose': '金句红',
      'toast.highlighted': '已添加「{color}」高亮',
      'toast.linked': '已建立跨书关联',
      'toast.unlinked': '已移除关联',
      'toast.failed': '操作失败',
      'toast.noteSaved': '想法已保存',
      'toast.noteSavedQuote': '已为「{quote}」保存笔记',
      'toast.copyFailed': '复制失败',
      'toast.copied': '已复制',
      'thought.title': '思想关联',
      'thought.reason': '共鸣词：{tokens}',
      'thought.from': '出自《{book}》',
      'thought.to': '关联《{book}》',
      'thought.jump': '查看',
      'thought.remove': '移除关联',
      'thought.between': '《{from}》 ↔ 《{to}》',
      'error.storage': '无法使用浏览器本地存储',
      'error.open': '无法打开该文件',
      'error.generic': '操作失败',
      'reading.resumeAt': '上次读到 {where}',
      'reading.start': '开始阅读',
      'reading.continue': '继续阅读',
      'mode.scroll': '滚动',
      'mode.paged': '分页',
      'chapter.untitled': '未命名章节',
      'common.page': '第 {n} 页',
      'common.chapter': '第 {n} 章',
    };

    const en = {
      'tab.title': 'Deep read',
      'guide.description': 'Read, highlight, annotate and link ideas across books',
      'top.read': 'Read',
      'top.library': 'Shelf & cards',
      'top.spoiler': 'Spoiler-free',
      'spoiler.on': 'Spoiler-free is on: the model only sees chapters and notes up to your progress',
      'spoiler.off': 'Spoiler-free is off: the model may discuss everything synced so far',
      'spoiler.toggle': 'Spoiler-free companion lock',
      'spoiler.defaultOn': 'on by default',
      'spoiler.toastOn': 'Spoiler-free lock on: only your current progress is shared',
      'spoiler.toastOff': 'Spoiler-free lock off',
      'skin.title': 'Reading theme',
      'skin.auto': 'Follow appearance',
      'skin.paper': 'Paper',
      'skin.sepia': 'Sepia',
      'skin.ink': 'Ink',
      'skin.toast': 'Reading theme: {name}',
      'layout.title': 'Reading layout',
      'layout.left': 'Reader left',
      'layout.right': 'Reader right',
      'layout.leftOn': 'Reader left, chat right',
      'layout.rightOn': 'Reader right, chat left',
      'layout.narrow': 'The stock layout is kept on narrow windows',
      'immersive.enter': 'Immersive reading',
      'immersive.exit': 'Exit immersive',
      'immersive.hint': 'Book only; press Esc to exit',
      'immersive.on': 'Immersive reading on. Press Esc or use the top-right control to exit.',
      'immersive.chat': 'Chat',
      'immersive.chatOpen': 'Hide chat',
      'immersive.chatHint': 'Float the chat over the page without leaving immersive reading',
      'immersive.resize': 'Drag to resize the chat and the page',
      'immersive.pull': 'Drag the edge left to pull out the chat',
      'workspace.entry': 'Reading workspace',
      'workspace.title': 'Reading workspace',
      'workspace.hint': 'Four independent Sessions: Open book, Marks, Note and Tech updates. Each keeps its own chat history; the three reading lanes share the active reading progress.',
      'workspace.existing': 'Existing',
      'workspace.create': 'New',
      'workspace.opening': 'Opening…',
      'workspace.failed': 'Could not open the workspace Session',
      'workspace.opened': 'Opened “{name}”',
      'workspace.created': 'Four reading chats are ready: Open book / Marks / Note / Tech updates',
      'lane.synced': 'Saved to the reader',
      'rail.title': 'Annotations',
      'rail.open': 'Annotations rail',
      'rail.chapter': 'This chapter',
      'rail.all': 'All',
      'rail.empty': 'No highlights in this chapter',
      'rail.allEmpty': 'No highlights in this book yet',
      'rail.edit': 'Edit',
      'rail.close': 'Close',
      'rail.count': '{count} highlights',
      'rail.filter': 'Filter by color',
      'shelf.continue': 'Continue reading',
      'shelf.openNotes': 'Open annotations',
      'shelf.lastNote': 'last note',
      'shelf.noQuote': 'Pick up where you left off.',
      'shelf.noNote': 'No notes yet',
      'shelf.noNoteHint': 'Write one line when a sentence lands.',
      'shelf.books': '{count} books',
      'shelf.notes': '{count} annotations',
      'shelf.links': '{count} links',
      'shelf.reading': 'Reading',
      'shelf.cards': 'Recent cards',
      'shelf.import': 'Import a book',
      'shelf.entry': 'Bookshelf',
      'shelf.empty': 'Your shelf is empty',
      'shelf.emptyHint': 'Import a book and start with one sentence.',
      'shelf.full': 'Full-screen shelf',
      'shelf.exit': 'Back to reading',
      'shelf.navReading': 'Reading',
      'shelf.navShelf': 'Shelf',
      'shelf.navCards': 'Cards',
      'shelf.navNotes': 'Notes',
      'search.placeholder': 'Search titles, highlights, notes…',
      'search.clear': 'Clear search',
      'search.noMatch': 'No matching books or annotations',
      'backup.title': 'Backup & restore',
      'backup.hint': 'Exports highlights, notes and links; book files are not included in the JSON',
      'backup.exportJson': 'Export JSON',
      'backup.exportMd': 'Export Markdown',
      'backup.import': 'Import backup',
      'backup.importing': 'Importing…',
      'backup.imported': 'Imported {books} books and {notes} annotations; skipped {skipped} without a local file',
      'backup.invalid': 'This backup file is not valid',
      'backup.empty': 'No highlights or notes to back up yet',
      'workspace.independent': 'Separate Session',
      'workspace.switch': 'Switch lane',
      'lane.reader.desc': 'Open or switch books and read at your current pace',
      'lane.marks.desc': 'Curate highlights, colors, quote cards and thought links',
      'lane.note.desc': 'Capture thoughts, refine them and revisit old notes',
      'lane.tech.desc': 'Change this reader: UI, features, build and hot reload',
      'upload.button': 'Import a book',
      'upload.importing': 'Importing…',
      'upload.drop': 'or drop a PDF / EPUB / Markdown / TXT / CSV here',
      'upload.formats': 'Supports pdf, epub, markdown, txt, xlsx and csv',
      'upload.dropActive': 'Release to import',
      'upload.failed': 'Could not save the file; browser storage may be full',
      'history.title': 'Reading history',
      'history.empty': 'No books imported yet',
      'history.remove': 'Remove from shelf',
      'history.clear': 'Clear',
      'history.justNow': 'just now',
      'history.minutesAgo': '{count} min ago',
      'history.hoursAgo': '{count} h ago',
      'history.yesterday': 'yesterday',
      'history.daysAgo': '{count} days ago',
      'history.missing': 'This file is no longer on the shelf; import it again',
      'home.continue': 'Continue reading',
      'home.shelf': 'On the shelf',
      'home.empty': 'Import your first book to start deep reading',
      'home.hint': 'Highlight, write a thought, or send the passage to the chat',
      'book.progress': 'Chapter {current} of {total}',
      'book.page': 'Page {page} of {total}',
      'book.highlights': '{count} highlights',
      'book.notes': '{count} notes',
      'book.links': '{count} links',
      'book.open': 'Open',
      'book.lastRead': 'Last read',
      'book.remove': 'Remove from shelf',
      'book.percent': '{percent}%',
      'library.title': 'Shelf & cards',
      'library.stats.books': '{count} books',
      'library.stats.highlights': '{count} highlights',
      'library.stats.links': '{count} links',
      'library.filter': 'Filter by book',
      'library.filterAll': 'All books',
      'library.notes': 'Highlights / thoughts',
      'library.links': 'Thought links',
      'library.noNotes': 'No highlights or thoughts in this book yet',
      'library.noLinks': 'Cross-book links will appear here',
      'library.empty': 'The shelf is empty',
      'library.jump': 'Jump',
      'library.thoughtLink': 'Cross-book thought link',
      'library.linkCount': '{count}',
      'notes.empty': 'No highlights yet',
      'notes.chapter': 'Chapter {n}',
      'notes.page': 'Page {n}',
      'notes.delete': 'Delete highlight',
      'notes.edit': 'Edit note',
      'notes.jump': 'Jump',
      'viewer.loading': 'Loading book…',
      'viewer.loadingText': 'Loading…',
      'viewer.failed': 'This file cannot be shown',
      'viewer.failedText': 'This file cannot be shown',
      'viewer.retry': 'Retry',
      'viewer.reload': 'Reload',
      'viewer.toc': 'Contents',
      'viewer.notes': 'Highlights',
      'viewer.zoomIn': 'Zoom in',
      'viewer.zoomOut': 'Zoom out',
      'font.title': 'Reading font',
      'font.kai': 'Kai',
      'font.song': 'Song',
      'font.hei': 'Hei',
      'font.system': 'System',
      'viewer.fit': 'Fit width',
      'viewer.mode': 'Reading mode',
      'viewer.mode.scroll': 'Scroll',
      'viewer.mode.paged': 'Paged',
      'viewer.mode.scrollHint': 'Smooth vertical scroll',
      'viewer.mode.pagedHint': 'One page at a time',
      'viewer.prev': 'Previous',
      'viewer.next': 'Next',
      'viewer.chapter': 'Chapter {n}',
      'viewer.page': 'Page {n}',
      'viewer.backToShelf': 'Back to shelf',
      'viewer.epubLoading': 'Laying out the book…',
      'viewer.truncatedText': 'Content is long; only the first 1,000,000 characters are shown',
      'viewer.truncatedRows': 'Content is long; only the first 2,000 rows are shown',
      'viewer.password': 'This PDF needs a password and cannot be opened yet',
      'viewer.emptySheet': 'This sheet is empty',
      'viewer.rows': '{count} rows',
      'viewer.chars': '{count} characters',
      'viewer.showSource': 'Show source',
      'viewer.showRendered': 'Show rendered view',
      'selection.hint': 'Select text to use the floating toolbar',
      'action.highlight': 'Highlight',
      'action.note': 'Note',
      'action.ask': 'Ask AI',
      'action.copy': 'Copy',
      'action.delete': 'Delete',
      'action.cancel': 'Cancel',
      'action.save': 'Save',
      'note.new': 'New thought',
      'note.edit': 'Edit thought',
      'note.placeholder': 'Write the thought, question or connection this passage sparked…',
      'note.quote': 'Passage',
      'note.color': 'Highlight colour',
      'note.saved': 'Thought saved',
      'note.highlighted': 'Highlight added',
      'note.forQuote': 'This note belongs to',
      'note.cloudsShow': 'Show all annotations',
      'note.cloudsHide': 'Hide all annotations',
      'note.markersShow': 'Show notes',
      'note.markersHide': 'Hide notes',
      'note.deleted': 'Highlight deleted',
      'note.needText': 'Select some text first',
      'note.suggest': 'Thematic resonance · create a cross-book link',
      'note.suggestEmpty': 'No clear resonance in your other books yet',
      'note.link': 'Link',
      'note.linked': 'Linked',
      'note.alreadyLinked': 'Already linked',
      'note.askPrompt': 'Discuss this passage together with my thought.',
      'ask.context': 'Reading context · “{book}”',
      'ask.progress': 'Progress: {where} · {percent}%',
      'ask.spoilerOn': 'Spoiler-free mode is on: discuss only up to my current progress; never mention later chapters or the ending.',
      'ask.spoilerOff': 'Spoiler-free mode is off.',
      'ask.quote': 'Passage:',
      'ask.thought': 'My thought:',
      'note.askSent': 'Sent to the chat',
      'note.noSession': 'No chat composer is available',
      'note.chapterOf': '“{book}” · {where}',
      'color.amber': 'Inspiration amber',
      'color.emerald': 'Resonance green',
      'color.sky': 'Concept blue',
      'color.rose': 'Challenge rose',
      'toast.highlighted': 'Added a {color} highlight',
      'toast.linked': 'Cross-book link created',
      'toast.unlinked': 'Link removed',
      'toast.failed': 'That did not work',
      'toast.noteSaved': 'Thought saved',
      'toast.noteSavedQuote': 'Saved a note on “{quote}”',
      'toast.copyFailed': 'Copy failed',
      'toast.copied': 'Copied',
      'thought.title': 'Thought links',
      'thought.reason': 'Shared themes: {tokens}',
      'thought.from': 'From “{book}”',
      'thought.to': 'to “{book}”',
      'thought.jump': 'Open',
      'thought.remove': 'Remove link',
      'thought.between': '“{from}” ↔ “{to}”',
      'error.storage': 'Browser local storage is unavailable',
      'error.open': 'Could not open this file',
      'error.generic': 'That did not work',
      'reading.resumeAt': 'Last at {where}',
      'reading.start': 'Start reading',
      'reading.continue': 'Continue',
      'mode.scroll': 'Scroll',
      'mode.paged': 'Paged',
      'chapter.untitled': 'Untitled chapter',
      'common.page': 'Page {n}',
      'common.chapter': 'Chapter {n}',
    };

/* ---- 20-css.js ---- */
    const CSS = `
.drw-root{box-sizing:border-box;display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px;line-height:1.5}
.drw-top{flex:none;display:flex;align-items:center;gap:3px;padding:8px 10px 0;border-bottom:.5px solid var(--dsw-alias-border-l1);flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
.drw-top-tabs{flex:1 0 auto;display:flex;gap:2px;min-width:max-content}
.drw-top-tab{position:relative;border:none;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12.5px;font-weight:500;padding:6px 8px 8px;border-radius:8px 8px 0 0;cursor:pointer;white-space:nowrap}
.drw-top-tab:hover{color:var(--dsw-alias-label-primary)}
.drw-top-tab[aria-selected=true]{color:var(--dsw-alias-label-primary)}
.drw-top-tab[aria-selected=true]::after{content:"";position:absolute;left:8px;right:8px;bottom:-1px;height:2px;border-radius:2px;background:var(--dsw-alias-brand-primary)}
.drw-spoiler-btn{flex:none;display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 8px;border:none;border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer}
.drw-spoiler-btn:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.drw-spoiler-btn[data-on=true]{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent)}
.drw-spoiler-btn[data-compact=true]{width:26px;padding:0;justify-content:center}
.drw-spoiler-btn[data-compact=true] .drw-spoiler-label{display:none}
.drw-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scroll-behavior:smooth}
.drw-page-body{padding:14px 14px 26px;display:flex;flex-direction:column;gap:16px}
.drw-hero{display:flex;flex-direction:column;gap:4px;padding:4px 2px 0}
.drw-hero h2{margin:0;font-size:16px;font-weight:650;letter-spacing:-.01em}
.drw-hero p{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px}
.drw-lock-note{display:flex;align-items:flex-start;gap:5px;padding:6px 8px;margin-top:4px!important;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 8%,transparent);color:var(--dsw-alias-state-success-primary)!important;font-size:11px!important;line-height:1.45}
.drw-lock-note svg{margin-top:1px;flex:none}
.drw-upload{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:22px 16px;border:1px dashed var(--dsw-alias-border-l2);border-radius:14px;background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-brand-primary) 4%,transparent),transparent);color:var(--dsw-alias-label-secondary);text-align:center;cursor:pointer;transition:background .12s,border-color .12s}
.drw-upload:hover,.drw-upload[data-active=true]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent);border-color:var(--dsw-alias-brand-primary)}
.drw-upload:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.drw-upload[aria-busy=true]{opacity:.65;cursor:progress}
.drw-upload-btn{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 14px;border-radius:999px;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-size:13px;font-weight:500}
.drw-upload-formats{font-size:11.5px;opacity:.8}
.drw-section{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 2px 0}
.drw-section-title{display:inline-flex;align-items:baseline;gap:6px;font-size:12.5px;font-weight:650}
.drw-section-count{color:var(--dsw-alias-label-secondary);font-weight:400}
.drw-continue{position:relative;display:flex;flex-direction:column;gap:10px;padding:14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1);cursor:pointer;text-align:left;font:inherit;color:inherit}
.drw-continue:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2))}
.drw-continue-top{display:flex;align-items:center;gap:10px;min-width:0}
.drw-continue-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.drw-continue-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-continue-meta{color:var(--dsw-alias-label-secondary);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-cta{flex:none;display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 12px;border-radius:999px;border:none;background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font:inherit;font-size:12px;font-weight:500;cursor:pointer}
.drw-badge{--tone:var(--dsw-alias-label-secondary);flex:none;width:38px;height:38px;display:inline-flex;align-items:center;justify-content:center;border-radius:11px;color:var(--tone);background:color-mix(in srgb,var(--tone) 14%,transparent)}
.drw-badge[data-kind=pdf]{--tone:var(--dsw-alias-state-error-primary)}
.drw-badge[data-kind=epub]{--tone:var(--dsw-alias-brand-primary)}
.drw-badge[data-kind=sheet],.drw-badge[data-kind=table]{--tone:var(--dsw-alias-state-success-primary)}
.drw-badge[data-kind=text]{--tone:var(--dsw-alias-label-secondary)}
.drw-progress{position:relative;height:4px;border-radius:99px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);overflow:hidden}
.drw-progress>span{position:absolute;inset:0 auto 0 0;border-radius:99px;background:var(--dsw-alias-brand-primary)}
.drw-progress[data-tone=amber]>span{background:#f59e0b}
.drw-list{display:flex;flex-direction:column;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1);overflow:hidden}
.drw-row{position:relative;display:flex;align-items:center;min-width:0;transition:background .12s}
.drw-row+.drw-row::before{content:"";position:absolute;top:0;left:56px;right:0;height:.5px;background:var(--dsw-alias-border-l2)}
.drw-row:hover,.drw-row:focus-within{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.drw-row-open{flex:1;min-width:0;display:flex;align-items:center;gap:11px;padding:10px 6px 10px 11px;border:none;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.drw-row-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.drw-row-name{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-row-meta{color:var(--dsw-alias-label-secondary);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-row-del{flex:none;margin-right:7px;opacity:0;transition:opacity .12s}
.drw-row:hover .drw-row-del,.drw-row:focus-within .drw-row-del,.drw-row-del:focus-visible{opacity:1}
@media (hover:none){.drw-row-del{opacity:1}}
.drw-empty{display:flex;flex-direction:column;align-items:center;gap:10px;padding:26px 16px;border:1px dashed var(--dsw-alias-border-l2);border-radius:14px;color:var(--dsw-alias-label-secondary);text-align:center;font-size:12px}
.drw-empty-icon{width:42px;height:42px;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}
.drw-error{padding:8px 10px;border-radius:9px;color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent);font-size:12px}
.drw-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.drw-stat{padding:10px 12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1);display:flex;flex-direction:column;gap:1px}
.drw-stat b{font-size:17px;font-weight:650;letter-spacing:-.02em}
.drw-stat span{color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
.drw-card{position:relative;display:flex;flex-direction:column;gap:9px;padding:12px;border:.5px solid var(--dsw-alias-border-l2);border-radius:14px;background:var(--dsw-alias-bg-layer-1);color:inherit;font:inherit;text-align:left;cursor:pointer}
.drw-card:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2))}
.drw-card-top{display:flex;align-items:center;gap:8px;min-width:0}
.drw-card-title{flex:1;min-width:0;font-weight:600;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-card-sub{color:var(--dsw-alias-label-secondary);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-card-foot{display:flex;align-items:center;justify-content:space-between;gap:6px;color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-card-del{position:absolute;top:6px;right:6px;opacity:0}
.drw-card:hover .drw-card-del,.drw-card:focus-within .drw-card-del{opacity:1}
.drw-filter{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.drw-chip{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;cursor:pointer;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-chip:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l2)}
.drw-chip[aria-pressed=true]{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,transparent)}
.drw-note-item{display:flex;gap:9px;padding:10px 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1);cursor:pointer;text-align:left;font:inherit;color:inherit}
.drw-note-item:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,var(--dsw-alias-border-l2))}
.drw-note-bar{flex:none;width:3px;border-radius:99px;background:var(--drw-tone,#f59e0b)}
.drw-note-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.drw-note-quote{font-size:12px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-note-thought{font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-note-meta{display:flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:10.5px;min-width:0}
.drw-note-meta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-link-item{display:flex;flex-direction:column;gap:6px;padding:10px 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.drw-link-head{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:600;min-width:0}
.drw-link-head span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-link-pair{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.drw-link-side{padding:7px 8px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);font-size:11px;line-height:1.45;color:var(--dsw-alias-label-secondary);cursor:pointer;border:none;text-align:left;font-family:inherit}
.drw-link-side:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.drw-link-reason{color:var(--dsw-alias-label-secondary);font-size:10.5px}

/* viewer */
.drw-viewer{box-sizing:border-box;position:relative;display:flex;flex-direction:column;height:100%;min-height:0;container-type:inline-size;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px}
.drw-toolbar{flex:none;position:relative;z-index:12;user-select:none;-webkit-user-select:none;min-height:44px;box-sizing:border-box;display:flex;align-items:center;gap:5px;row-gap:4px;padding:6px 14px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 86%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border-bottom:.5px solid var(--dsw-alias-border-l1);flex-wrap:nowrap;overflow:visible}
.drw-toolbar-name{flex:1 1 110px;min-width:72px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-primary);font-size:12.5px;font-weight:500;margin-right:4px}
@container (max-width:920px){.drw-toolbar>.drw-status{display:none}}
@container (max-width:680px){.drw-toolbar{flex-wrap:wrap}}
.drw-toolbar-sep{flex:none;width:1px;height:20px;margin:0 3px;background:var(--dsw-alias-border-l2)}
.drw-icon-btn{flex:none;min-width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:none;background:none;border-radius:6px;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0 4px;font:inherit;font-size:12px;transition:background .16s ease,color .16s ease,transform .12s cubic-bezier(.22,1,.36,1)}
.drw-icon-btn:active:not(:disabled){transform:scale(.93)}
.drw-font-select{flex:none;display:inline-flex;align-items:center;gap:2px;height:24px;padding:0 2px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.drw-font-glyph{font:12px var(--drw-serif);color:var(--dsw-alias-label-primary);line-height:1}
.drw-font-select select{max-width:56px;border:none;outline:none;background:none;color:var(--dsw-alias-label-secondary);font:10.5px var(--drw-ui);cursor:pointer;padding:0 1px}
.drw-icon-btn.drw-has-note{position:relative}
.drw-icon-btn.drw-has-note::after{content:"";position:absolute;top:4px;right:4px;width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 1.5px var(--dsw-alias-bg-base)}
.drw-icon-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.drw-icon-btn.is-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-icon-btn:disabled{opacity:.38;cursor:default}
.drw-icon-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.drw-mode{flex:none;display:inline-flex;align-items:center;padding:2px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);gap:1px}
.drw-mode button{flex:none;border:none;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;height:22px;padding:0 7px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;gap:3px;white-space:nowrap}
.drw-mode button[aria-pressed=true]{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);box-shadow:0 1px 2px rgba(0,0,0,.12)}
.drw-status{flex:none;display:inline-flex;align-items:center;gap:5px;max-width:130px;overflow:hidden;text-overflow:ellipsis;color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums;padding:0 4px;white-space:nowrap}
.drw-lanes{flex:none;display:inline-flex;align-items:center;gap:1px;padding:1px;border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent)}
.drw-lanes button{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 7px;border:none;border-radius:6px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer;white-space:nowrap;transition:background .16s ease,color .16s ease,transform .12s ease}
.drw-lanes button:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}
.drw-lanes button[aria-selected=true]{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent);font-weight:600}
.drw-lanes button[data-lane=tech][aria-selected=true]{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 10%,transparent)}
.drw-lanes[data-compact] button{height:22px;padding:0 5px}
.drw-lanes[data-compact] button span{display:none}
.drw-body{flex:1;min-height:0;position:relative;display:flex;flex-direction:column}
.drw-pdf-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,var(--dsw-alias-bg-base));padding:${PAGE_INSET}px;box-sizing:border-box;scroll-behavior:smooth}
.drw-pages{display:flex;flex-direction:column;align-items:flex-start;gap:${PAGE_GAP}px;width:max-content;min-width:100%}
.drw-page{position:relative;flex:none;margin:0 auto;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.18);--scale-factor:1}
.drw-page canvas{display:block;position:absolute;inset:0;width:100%;height:100%}
.drw-page .textLayer{position:absolute;text-align:initial;inset:0;overflow:hidden;opacity:1;line-height:1;-webkit-text-size-adjust:none;text-size-adjust:none;forced-color-adjust:none;transform-origin:0 0;z-index:2}
.drw-page .textLayer :is(span,br){color:transparent;position:absolute;white-space:pre;cursor:text;transform-origin:0% 0%}
.drw-page .textLayer span.markedContent{top:0;height:0}
.drw-page .textLayer ::selection{background:color-mix(in srgb,#2f7cf6 38%,transparent)}
.drw-page .textLayer br::selection{background:transparent}
.drw-page .textLayer .endOfContent{display:block;position:absolute;inset:100% 0 0;z-index:-1;cursor:default;-webkit-user-select:none;user-select:none}
.drw-page .textLayer .endOfContent.active{top:0}
.drw-hl-layer{position:absolute;inset:0;z-index:3;pointer-events:none}
.drw-hl{position:absolute;border-radius:2px;pointer-events:auto;cursor:pointer;mix-blend-mode:multiply;opacity:.55;transition:opacity .12s}
.drw-hl-note-pin{position:absolute;z-index:3;display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;padding:0;border:1.5px solid var(--dsw-alias-bg-base);border-radius:50%;background:var(--dsw-alias-brand-primary);color:#fff;cursor:pointer;transform:translate(-50%,-50%);box-shadow:0 1px 4px rgba(0,0,0,.28);pointer-events:auto}
.drw-hl-note-pin:hover{transform:translate(-50%,-50%) scale(1.12)}
.drw-hl:hover{opacity:.78}
.drw-hl[data-color=amber]{background:#f59e0b}
.drw-hl[data-color=emerald]{background:#10b981}
.drw-hl[data-color=sky]{background:#0ea5e9}
.drw-hl[data-color=rose]{background:#f43f5e}
.drw-hl-flash{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.drw-paged{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,var(--dsw-alias-bg-base));padding:8px}
.drw-pager{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;height:34px;border-top:.5px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-bg-base) 78%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:var(--dsw-alias-label-secondary);font-size:11.5px;font-variant-numeric:tabular-nums}
.drw-epub-body{flex:1;min-height:0;position:relative;display:flex;flex-direction:column;overflow:hidden;background:transparent}
.drw-epub-stage-wrap{position:relative;flex:1 1 0;min-height:0}
.drw-epub-host{position:absolute;inset:0;overflow:hidden}
.drw-epub-stage-wrap[data-epub-mode=paged] .drw-epub-host{inset:16px 8px 10px 8px}
.drw-epub-note-layer{position:absolute;inset:0;z-index:8;pointer-events:none}
.drw-epub-note-marker{position:absolute;transform:translateY(-50%);pointer-events:auto;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,transparent);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 92%,transparent);color:var(--dsw-alias-brand-primary);font:inherit;font-size:9px;font-weight:700;letter-spacing:.04em;line-height:1;height:17px;padding:0 5px;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.14);white-space:nowrap}
.drw-epub-note-marker:hover,.drw-epub-note-marker.is-open{background:var(--dsw-alias-brand-primary);color:#fff;border-color:transparent}
.drw-viewer[data-drw-note-panel=open] .drw-epub-host{right:286px}
.drw-note-panel{position:absolute;top:38px;right:0;bottom:0;z-index:7;width:286px;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;padding:11px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border-left:.5px solid var(--dsw-alias-border-l2);box-shadow:-8px 0 24px rgba(0,0,0,.14);animation:drw-slide-right .2s cubic-bezier(.22,1,.36,1)}
.drw-note-panel-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.drw-note-panel-title{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:650}
.drw-note-panel-quote{padding:7px 9px;border-left:3px solid var(--dsw-alias-brand-primary);border-radius:0 8px 8px 0;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent);color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.55;max-height:110px;overflow:auto;white-space:pre-wrap}
.drw-note-panel-body{flex:1;min-height:0;overflow:auto;color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.6;white-space:pre-wrap;word-break:break-word}
.drw-note-panel-foot{display:flex;justify-content:flex-end}
.drw-note-panel-edit{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;cursor:pointer}
.drw-note-panel-edit:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2));color:var(--dsw-alias-brand-primary)}
html[data-drw-immersive] .drw-note-panel{display:none!important}
html[data-drw-immersive] .drw-viewer[data-drw-note-panel=open] .drw-epub-host{right:0}
.drw-stage-wrap{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}
.drw-toc{position:absolute;top:0;right:0;bottom:0;z-index:8;width:min(320px,86%);overflow:auto;box-sizing:border-box;padding:8px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay,#14161b) 96%,#14161b);color:#f0f6fc;border-left:1px solid rgba(255,255,255,.12);box-shadow:-6px 0 22px rgba(0,0,0,.38);animation:drw-slide-right .2s cubic-bezier(.22,1,.36,1)}
[data-drw-skin="paper"] .drw-toc,[data-drw-skin="paper"] .drw-rail{background:#ffffff;color:#1f2328}
[data-drw-skin="warm"] .drw-toc,[data-drw-skin="warm"] .drw-rail{background:#f7f1e3;color:#2c251d}
.drw-toc-item{display:block;width:100%;box-sizing:border-box;text-align:left;border:none;background:none;color:inherit;font:inherit;font-size:12px;padding:6px 8px;border-radius:6px;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:background .14s ease,padding-left .14s ease}
.drw-toc-item:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);padding-left:11px}
.drw-toc-item.is-active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent);color:var(--dsw-alias-brand-primary);font-weight:600}
.drw-center{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;color:var(--dsw-alias-label-secondary)}
.drw-spinner{display:inline-flex;align-items:center;gap:7px}
.drw-spinner::before{content:"";width:13px;height:13px;border-radius:50%;border:2px solid color-mix(in srgb,var(--dsw-alias-label-primary) 22%,transparent);border-top-color:var(--dsw-alias-brand-primary);animation:drw-spin .8s linear infinite}
@keyframes drw-spin{to{transform:rotate(360deg)}}
.drw-epub-chapter{padding-bottom:1.2em;margin-bottom:1.2em;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.drw-epub-chapter:last-child{border-bottom:none}
.drw-epub-chapter h1,.drw-epub-chapter h2,.drw-epub-chapter h3{margin:1.1em 0 .55em;line-height:1.35}
.drw-epub-chapter p{margin:0 0 .8em}
.drw-state{padding:22px 16px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:12px}
.drw-text{max-width:680px;margin:0 auto;padding:8px 12px 40px;font-size:15.5px;line-height:1.85;letter-spacing:.01em;user-select:text;overflow-wrap:anywhere;white-space:pre-wrap}
.drw-md{max-width:680px;margin:0 auto;padding:8px 12px 40px;font-size:15.5px;line-height:1.82;letter-spacing:.01em;user-select:text;overflow-wrap:anywhere}
.drw-md>:first-child{margin-top:0}
.drw-md p,.drw-md ul,.drw-md ol,.drw-md blockquote,.drw-md pre,.drw-md table,.drw-md hr{margin:0 0 .9em}
.drw-md h1,.drw-md h2,.drw-md h3,.drw-md h4,.drw-md h5,.drw-md h6{margin:1.4em 0 .6em;line-height:1.35;font-weight:600}
.drw-md h1{font-size:1.6em;padding-bottom:.3em;border-bottom:.5px solid var(--dsw-alias-border-l2)}
.drw-md h2{font-size:1.35em;padding-bottom:.25em;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.drw-md h3{font-size:1.18em}
.drw-md ul,.drw-md ol{padding-left:1.6em}
.drw-md pre{padding:10px 12px;border-radius:8px;overflow:auto;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);border:.5px solid var(--dsw-alias-border-l1)}
.drw-md code{font:.88em/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:.15em .4em;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-md pre code{padding:0;background:none;font-size:12px;white-space:pre}
.drw-md a{color:var(--dsw-alias-brand-primary);text-decoration:underline;text-underline-offset:2px}
.drw-md blockquote{padding:.1em 1em;border-left:3px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.drw-md table{display:block;max-width:100%;overflow:auto;border-collapse:collapse;font-size:13px}
.drw-md th,.drw-md td{border:.5px solid var(--dsw-alias-border-l2);padding:4px 10px;vertical-align:top}
.drw-table{border-collapse:collapse;font-size:12px;user-select:text}
.drw-table th,.drw-table td{border:.5px solid var(--dsw-alias-border-l2);padding:4px 8px;text-align:left;vertical-align:top;max-width:360px;overflow-wrap:anywhere}
.drw-table th{position:sticky;top:-12px;background:var(--dsw-alias-bg-overlay);font-weight:600}
.drw-tabs{flex:none;display:flex;gap:2px;padding:6px 10px 0;border-bottom:.5px solid var(--dsw-alias-border-l1);overflow-x:auto}
.drw-tab{flex:none;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:none;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;padding:4px 10px;border-radius:6px 6px 0 0;cursor:pointer}
.drw-tab[aria-selected=true]{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-drawer{position:absolute;top:0;right:0;bottom:0;z-index:4;width:min(340px,92%);overflow:auto;background:var(--dsw-alias-bg-base);border-left:.5px solid var(--dsw-alias-border-l2);box-shadow:-8px 0 24px rgba(0,0,0,.2);padding:10px;display:flex;flex-direction:column;gap:8px;animation:drw-slide-right .2s cubic-bezier(.22,1,.36,1)}
.drw-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:600;font-size:12.5px;padding:2px 2px 4px}
.drw-rail{position:absolute;top:0;right:0;bottom:0;z-index:9;width:min(300px,90%);display:flex;flex-direction:column;gap:8px;padding:9px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay,#14161b) 96%,#14161b);color:#f0f6fc;border-left:1px solid rgba(255,255,255,.12);box-shadow:-10px 0 30px rgba(0,0,0,.38);animation:drw-slide-right .2s cubic-bezier(.22,1,.36,1)}
.drw-rail-head{display:flex;align-items:center;gap:7px;min-width:0}
.drw-rail-title{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:650;white-space:nowrap}
.drw-rail-count{margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:10.5px;white-space:nowrap}
.drw-rail-tabs{display:flex;gap:2px;padding:2px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
.drw-rail-tabs button{flex:1;height:24px;border:none;border-radius:6px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;cursor:pointer}
.drw-rail-tabs button[aria-selected=true]{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);box-shadow:0 1px 2px rgba(0,0,0,.08);font-weight:600}
.drw-rail-colors{display:flex;gap:5px;align-items:center;padding:1px 2px}
.drw-rail-color{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l2);background:var(--drw-tone);cursor:pointer;padding:0;opacity:.32;transition:opacity .12s,transform .12s}
.drw-rail-color[aria-pressed=true]{opacity:1;border-color:color-mix(in srgb,var(--drw-tone) 65%,var(--dsw-alias-border-l2))}
.drw-rail-color:hover{transform:scale(1.12)}
.drw-rail-list{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px;padding-right:2px}
.drw-rail-card{display:flex;flex-direction:column;gap:5px;padding:9px 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-base);cursor:pointer;text-align:left;transition:border-color .16s ease,box-shadow .16s ease,transform .16s cubic-bezier(.22,1,.36,1)}
.drw-rail-card:hover{border-color:color-mix(in srgb,var(--drw-tone) 55%,var(--dsw-alias-border-l2));box-shadow:0 4px 12px rgba(0,0,0,.08);transform:translateY(-1px)}
.drw-rail-quote{color:var(--dsw-alias-label-primary);font-size:11.5px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.drw-rail-note{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-rail-meta{display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);font-size:10px;white-space:nowrap}
.drw-rail-color-label{margin-left:auto;display:inline-flex;align-items:center;gap:4px}
.drw-rail-color-label::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--drw-tone)}
.drw-rail-edit{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border:none;border-radius:5px;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0}
.drw-rail-edit:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.drw-rail-empty{padding:18px 10px;text-align:center;color:var(--dsw-alias-label-secondary);font-size:11px}
html[data-drw-immersive] .drw-rail{display:none!important}
.drw-search{display:flex;align-items:center;gap:7px;height:34px;margin:0 0 10px;padding:0 10px;border:.5px solid var(--dsw-alias-border-l2);border-radius:9px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary)}
.drw-search input{flex:1;min-width:0;border:none;outline:none;background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px}
.drw-search input::placeholder{color:var(--dsw-alias-label-secondary);opacity:.8}
.drw-search-clear{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border:none;border-radius:5px;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0}
.drw-search-clear:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-backup{display:flex;flex-direction:column;gap:8px;margin:0 0 12px;padding:12px 0;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);background:transparent}
.drw-backup-meta{display:flex;align-items:baseline;gap:8px;min-width:0}
.drw-backup-meta strong{flex:none;font-size:12px;font-weight:650}
.drw-backup-meta span{color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.45}
.drw-backup-actions{display:flex;flex-wrap:wrap;gap:6px}
.drw-backup-actions button{display:inline-flex;align-items:center;gap:5px;height:27px;padding:0 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:7px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:11px;cursor:pointer}
.drw-backup-actions button:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2));color:var(--dsw-alias-brand-primary)}
.drw-backup-actions button:disabled{opacity:.55;cursor:default}
.drw-backup-notice{color:var(--dsw-alias-label-secondary);font-size:10.5px;line-height:1.45;padding:2px}
.drw-flash{animation:drw-flash 1.1s ease}
@keyframes drw-flash{0%,100%{box-shadow:0 0 0 0 transparent}30%{box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent)}}

/* selection toolbar */
.drw-actions{position:fixed;z-index:1000;pointer-events:auto;box-sizing:border-box;display:flex;align-items:center;gap:2px;height:${TOOLBAR_HEIGHT}px;padding:5px 7px;max-width:calc(100vw - 16px);border:.5px solid var(--dsw-alias-border-l2);border-radius:13px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 90%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:var(--dsw-alias-label-primary);box-shadow:0 8px 28px rgba(0,0,0,.2),0 1px 3px rgba(0,0,0,.12);font-size:12.5px;line-height:1.4;user-select:none;-webkit-user-select:none;animation:drw-pop-in .16s cubic-bezier(.22,1,.36,1)}
.drw-swatch{flex:none;width:25px;height:25px;border-radius:50%;border:2px solid var(--dsw-alias-bg-overlay);cursor:pointer;padding:0;position:relative;box-shadow:0 0 0 1px color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);transition:transform .14s cubic-bezier(.22,1,.36,1)}
.drw-swatch:hover{transform:scale(1.1)}
.drw-swatch[data-color=amber]{background:#f59e0b}
.drw-swatch[data-color=emerald]{background:#10b981}
.drw-swatch[data-color=sky]{background:#0ea5e9}
.drw-swatch[data-color=rose]{background:#f43f5e}
.drw-swatch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.drw-act{flex:none;display:inline-flex;align-items:center;gap:5px;height:31px;padding:0 9px;border:none;border-radius:8px;background:none;color:inherit;font:inherit;font-size:12.5px;white-space:nowrap;cursor:pointer}
.drw-act:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-act:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.drw-act-sep{flex:none;width:1px;height:20px;margin:0 3px;background:var(--dsw-alias-border-l2)}
.drw-toast{position:fixed;z-index:1001;pointer-events:none;display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px 0 10px;border-radius:999px;font:inherit;font-size:12px;white-space:nowrap;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);border:.5px solid var(--dsw-alias-border-l2);box-shadow:0 4px 14px rgba(0,0,0,.22)}
.drw-toast[data-tone=error]{color:var(--dsw-alias-state-error-primary)}
.drw-toast svg{color:var(--dsw-alias-state-success-primary)}

/* note editor */
.drw-modal{position:fixed;inset:0;z-index:1002;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:rgba(0,0,0,.4);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.drw-dialog{box-sizing:border-box;width:100%;max-width:580px;max-height:calc(100vh - 32px);overflow:auto;display:flex;flex-direction:column;gap:13px;padding:20px;border:.5px solid var(--dsw-alias-border-l2);border-radius:16px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 92%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);color:var(--dsw-alias-label-primary);box-shadow:0 18px 52px rgba(0,0,0,.4);animation:drw-pop-in .18s cubic-bezier(.22,1,.36,1)}
.drw-dialog-title{display:flex;align-items:center;gap:8px;margin:0;font-size:16px;font-weight:650}.drw-dialog-title span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-dialog-quote{max-height:170px;overflow:auto;padding:11px 14px;border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);border-left:3px solid var(--drw-tone,#f59e0b);font-size:14px;line-height:1.65;color:var(--dsw-alias-label-secondary);white-space:pre-wrap}
.drw-dialog-quote-label{margin:2px 0 -2px;color:var(--dsw-alias-label-secondary);font-size:12px;font-weight:600;letter-spacing:.02em}
.drw-dialog-meta{color:var(--dsw-alias-label-secondary);font-size:12px;margin-top:-4px}
.drw-textarea{box-sizing:border-box;width:100%;min-height:130px;resize:vertical;padding:11px 14px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:14.5px;line-height:1.65;outline:none}
.drw-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.drw-color-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.drw-color-row>span{color:var(--dsw-alias-label-secondary);font-size:11.5px}
.drw-color-choice{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;position:relative}
.drw-color-choice[data-color=amber]{background:#f59e0b}
.drw-color-choice[data-color=emerald]{background:#10b981}
.drw-color-choice[data-color=sky]{background:#0ea5e9}
.drw-color-choice[data-color=rose]{background:#f43f5e}
.drw-color-choice[aria-pressed=true]{border-color:var(--dsw-alias-label-primary);box-shadow:0 0 0 2px var(--dsw-alias-bg-layer-1) inset}
.drw-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:7px;margin-top:1px}
.drw-btn{height:30px;padding:0 13px;display:inline-flex;align-items:center;justify-content:center;gap:5px;border-radius:9px;border:.5px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;font-weight:500;cursor:pointer}
.drw-btn:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 11%,transparent)}
.drw-btn:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.drw-btn-primary{border-color:var(--dsw-alias-label-primary);background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base)}
.drw-btn-primary:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 88%,var(--dsw-alias-bg-base))}
.drw-btn-danger{color:var(--dsw-alias-state-error-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 35%,transparent)}
.drw-btn:disabled{opacity:.45;cursor:default}
.drw-suggest{display:flex;flex-direction:column;gap:6px;padding:9px 10px;border-radius:11px;border:.5px dashed color-mix(in srgb,var(--dsw-alias-brand-primary) 38%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 5%,transparent)}
.drw-suggest-title{display:flex;align-items:center;gap:5px;font-size:11.5px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.drw-suggest-row{display:flex;align-items:flex-start;gap:8px;font-size:11.5px;line-height:1.45}
.drw-suggest-row p{flex:1;min-width:0;margin:0;color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-suggest-row b{display:block;color:var(--dsw-alias-label-primary);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:220px}
.drw-suggest-row button{flex:none}
.drw-empty-suggest{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.drw-hidden{display:none!important}
@media (max-width:340px){.drw-grid{grid-template-columns:1fr}.drw-stats{grid-template-columns:1fr 1fr}}
@media (max-width:430px){
  .drw-mode-label{display:none}
  .drw-toolbar-name{display:none}
  .drw-toolbar{padding-left:4px}
  .drw-actions{gap:1px;padding:5px 5px}
  .drw-act{padding:0 7px}
}
.drw-hl:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}

/* Reader skins: local alias tokens only, so every existing control follows. */
[data-rightbar-col]:has([data-drw-skin=paper]),[data-drw-skin=paper]{--dsw-alias-bg-base:#faf6ee;--dsw-alias-bg-layer-1:#fffdf8;--dsw-alias-bg-layer-2:#f4ede0;--dsw-alias-bg-overlay:#fffdf8;--dsw-alias-label-primary:#2f2a22;--dsw-alias-label-secondary:#7b6f5e;--dsw-alias-border-l1:#ece3d4;--dsw-alias-border-l2:#d9cbb6;--dsw-alias-brand-primary:#b45309;--dsw-alias-state-error-primary:#b91c1c;--dsw-alias-state-success-primary:#047857;--dsw-alias-state-warn-primary:#b45309;color-scheme:light}
[data-rightbar-col]:has([data-drw-skin=sepia]),[data-drw-skin=sepia]{--dsw-alias-bg-base:#f3e8d3;--dsw-alias-bg-layer-1:#fbf4e4;--dsw-alias-bg-layer-2:#ecdfc6;--dsw-alias-bg-overlay:#fbf4e4;--dsw-alias-label-primary:#3a2f22;--dsw-alias-label-secondary:#5c4d3c;--dsw-alias-border-l1:#e3d4bb;--dsw-alias-border-l2:#cdb996;--dsw-alias-brand-primary:#92400e;--dsw-alias-state-error-primary:#9f1239;--dsw-alias-state-success-primary:#3f6212;--dsw-alias-state-warn-primary:#92400e;color-scheme:light}
[data-rightbar-col]:has([data-drw-skin=ink]),[data-drw-skin=ink]{--dsw-alias-bg-base:#141416;--dsw-alias-bg-layer-1:#1d1d21;--dsw-alias-bg-layer-2:#26262b;--dsw-alias-bg-overlay:#26262b;--dsw-alias-label-primary:#ece7df;--dsw-alias-label-secondary:#a49b8e;--dsw-alias-border-l1:#2f2f35;--dsw-alias-border-l2:#414148;--dsw-alias-brand-primary:#f59e0b;--dsw-alias-state-error-primary:#fb7185;--dsw-alias-state-success-primary:#34d399;--dsw-alias-state-warn-primary:#fbbf24;color-scheme:dark}
.drw-skin-wrap{position:relative;flex:none}
.drw-skin-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:30;min-width:150px;display:flex;flex-direction:column;gap:2px;padding:5px;border:.5px solid var(--dsw-alias-border-l2);border-radius:11px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 90%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 10px 28px rgba(0,0,0,.22);animation:drw-pop-in .15s cubic-bezier(.22,1,.36,1)}
.drw-skin-option{display:flex;align-items:center;gap:8px;height:30px;padding:0 9px;border:none;border-radius:7px;background:none;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;text-align:left;cursor:pointer;white-space:nowrap}
.drw-skin-option:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}
.drw-skin-option[aria-checked=true]{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary)}
.drw-skin-dot{width:13px;height:13px;border-radius:50%;flex:none;border:.5px solid color-mix(in srgb,var(--dsw-alias-label-primary) 20%,transparent)}
.drw-skin-dot[data-skin=auto]{background:linear-gradient(135deg,#fff 50%,#222 50%)}
.drw-skin-dot[data-skin=paper]{background:#faf6ee}
.drw-skin-dot[data-skin=sepia]{background:#f3e8d3}
.drw-skin-dot[data-skin=ink]{background:#141416}

/*
 * Reader-left layout. DSH's frame is sidebar | center | rightbar; while one of
 * this plugin's panes is visible in the rightbar, put the reader on the center
 * track and the conversation on the rightbar track. Only the column assignment
 * and the panel width change; the frame's native drag still resizes the split.
 * Narrows windows never receive the attribute (see applyLayoutAttribute).
 */
html[data-drw-layout=left]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] :is([data-drw-reader],[data-drw-picker])):not([data-rightbar-collapsed]) > div:has(+ [data-rightbar-col]){grid-column:3!important;min-width:0!important;overflow:hidden!important}
html[data-drw-layout=left]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] :is([data-drw-reader],[data-drw-picker])):not([data-rightbar-collapsed]) > [data-rightbar-col]{grid-column:2!important}
html[data-drw-layout=left]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] :is([data-drw-reader],[data-drw-picker])):not([data-rightbar-collapsed]) [data-rightbar-col] [data-sidebar-right-panel=push]{width:100%!important}
/* DSH's own fullscreen button sizes the panel to 100vw but anchors it to the
   right edge of its column. In the reader-left swap that column is no longer
   the frame edge, so 100vw overflows off the left side. Re-anchor the native
   fullscreen panel to the viewport's right edge. */
html[data-drw-layout=left]:not([data-drw-immersive]) [data-rightbar-col] [data-sidebar-right-panel=fullscreen]{position:fixed!important;top:var(--dsh-frame-chrome-top,0px)!important;right:0!important;bottom:0!important;left:auto!important;width:100vw!important;max-width:100vw!important}
html[data-drw-solo]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] [data-drw-reader]):not([data-rightbar-collapsed]) > div:has(+ [data-rightbar-col]){display:none!important}
html[data-drw-solo]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] [data-drw-reader]):not([data-rightbar-collapsed]) > [data-rightbar-col]{grid-column:2/-1!important;width:100%!important;max-width:none!important;min-width:0!important}
html[data-drw-solo]:not([data-drw-immersive]) div:has(> [data-rightbar-col] [data-sidebar-right-open] [data-drw-reader]):not([data-rightbar-collapsed]) [data-rightbar-col] [data-sidebar-right-panel=push]{width:100%!important;max-width:none!important}
@media (max-width:430px){.drw-top .drw-spoiler-label{display:none}.drw-top{gap:2px}}

/* Immersive reading: full-page reader with an optional resizable chat split. */
html[data-drw-immersive]{--drw-imm-chat-width:460px;--dsh-windows-titlebar-height:0px;--dsh-frame-top-clearance:0px}
html[data-drw-immersive] [data-drw-imm-frame]{padding-top:0!important;background:var(--dsw-alias-bg-base);overflow:hidden}
html[data-drw-immersive] [data-drw-imm-sidebar],
html[data-drw-immersive] [data-drw-imm-bottom]{display:none!important}
html[data-drw-immersive] [data-drw-imm-pane]{grid-column:1/-1!important;overflow:visible!important}
html[data-drw-immersive] [data-drw-imm-pane] [data-sidebar-right-panel=push]{position:fixed!important;top:0!important;bottom:0!important;left:0!important;right:0!important;width:auto!important}
html[data-drw-immersive][data-drw-imm-chat=open] [data-drw-imm-pane] [data-sidebar-right-panel=push]{right:var(--drw-imm-chat-width,460px)!important}
html[data-drw-immersive] [data-drw-imm-chat]{display:none!important}
html[data-drw-immersive][data-drw-imm-chat=open] [data-drw-imm-chat]{display:flex!important;position:fixed;top:0;right:0;bottom:0;width:var(--drw-imm-chat-width,460px);z-index:1004;min-width:0;overflow:hidden;background:var(--dsw-alias-bg-base);border-left:.5px solid var(--dsw-alias-border-l2)}
html[data-drw-immersive] [data-drw-imm-pane] [data-dockkit-strip]{display:none!important}
html[data-drw-immersive] [data-drw-imm-pane] [data-dockkit-host=dock]{transform:none!important;visibility:visible!important}
html[data-drw-immersive] .drw-imm-top-zone{position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:1010;width:auto;min-width:min(440px,88vw);padding:0 16px;height:40px;display:flex;align-items:flex-start;justify-content:center;pointer-events:auto}
html:not([data-drw-immersive]) .drw-imm-top-zone{display:none!important}
.drw-imm-top-pill{display:inline-flex;align-items:center;gap:2px;padding:4px;border-radius:999px;border:.5px solid var(--dsw-alias-border-l2);background:color-mix(in srgb,var(--dsw-alias-bg-base) 82%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 8px 28px rgba(0,0,0,.22);opacity:0;transform:translateY(-10px);transition:opacity .22s cubic-bezier(.22,1,.36,1),transform .22s cubic-bezier(.22,1,.36,1)}
.drw-imm-top-zone:hover .drw-imm-top-pill,.drw-imm-top-zone:focus-within .drw-imm-top-pill{opacity:1;transform:translateY(10px)}
.drw-imm-top-pill button{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 10px;border:none;border-radius:999px;background:none;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11.5px;font-weight:500;cursor:pointer;white-space:nowrap}
.drw-imm-top-pill button:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-imm-top-pill button[data-tone=danger]:hover{color:var(--dsw-alias-state-error-primary)}
html[data-drw-immersive] .drw-viewer .drw-toolbar{display:none!important}
html[data-drw-immersive] .drw-viewer .drw-pager{display:none!important}
html[data-drw-immersive] [data-side],
html[data-drw-immersive] [data-shell-leading]{display:none!important}
html[data-drw-immersive] .drw-viewer{background:var(--dsw-alias-bg-base)}
.drw-immersive-exit{display:none}
html[data-drw-immersive] .drw-immersive-exit{display:inline-flex;position:fixed;top:12px;right:12px;z-index:1005;align-items:center;gap:5px;height:30px;padding:0 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 88%,transparent);backdrop-filter:blur(10px);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18);opacity:.7;transition:opacity .15s}
html[data-drw-immersive] .drw-immersive-exit:hover{opacity:1;color:var(--dsw-alias-label-primary)}
.drw-immersive-chat{display:none}
html[data-drw-immersive] .drw-immersive-chat{display:inline-flex;position:fixed;top:12px;right:136px;z-index:1005;align-items:center;gap:5px;height:30px;padding:0 11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 88%,transparent);backdrop-filter:blur(10px);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.18);opacity:.7;transition:opacity .15s}
html[data-drw-immersive] .drw-immersive-chat:hover{opacity:1;color:var(--dsw-alias-label-primary)}
html[data-drw-immersive] .drw-immersive-chat[data-open=true]{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,var(--dsw-alias-border-l2))}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-exit{right:calc(var(--drw-imm-chat-width,460px) + 12px)}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-chat{right:calc(var(--drw-imm-chat-width,460px) + 136px)}
.drw-immersive-splitter{display:none}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-splitter{display:block;position:fixed;top:0;bottom:0;right:var(--drw-imm-chat-width,460px);transform:translateX(5px);width:10px;z-index:1006;cursor:col-resize;touch-action:none}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-splitter::before{content:"";position:absolute;top:0;bottom:0;left:4px;width:1px;background:var(--dsw-alias-border-l2);opacity:.55;transition:opacity .15s}
html[data-drw-immersive][data-drw-imm-chat=open] .drw-immersive-splitter:hover::before{opacity:1;background:var(--dsw-alias-brand-primary);width:2px;left:4px}
.drw-immersive-edge{display:none}
html[data-drw-immersive]:not([data-drw-imm-chat=open]) .drw-immersive-edge{display:block;position:fixed;top:50%;right:0;transform:translateY(-50%);width:6px;height:120px;z-index:1006;cursor:col-resize;touch-action:none;border-radius:99px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);opacity:.5;transition:opacity .15s,background .15s}
html[data-drw-immersive]:not([data-drw-imm-chat=open]) .drw-immersive-edge:hover{opacity:1;background:var(--dsw-alias-brand-primary)}

/* Four-lane reading workspace */
.drw-footer-action{box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:3px;width:100%;min-width:0;height:28px;padding:0 4px;border:none;background:none;border-radius:7px;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;text-align:center;cursor:pointer;white-space:nowrap;overflow:hidden}
.drw-footer-action svg{flex:none;width:14px;height:14px}
.drw-footer-action:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-primary)}
.drw-footer-action[data-wide=false]{justify-content:center;padding:0;width:28px;margin:0 auto}
[data-sidebar-collapsed=true] .drw-footer-action{display:none!important}
.drw-composer-below{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;margin:10px auto 0;padding:0 4px;max-width:100%}
.drw-composer-pill{display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 62%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:var(--dsw-alias-label-secondary);font:12px/1 var(--drw-ui,-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif);cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease,border-color .15s ease,transform .12s ease}
.drw-composer-pill:hover{color:var(--dsw-alias-label-primary);border-color:color-mix(in srgb,var(--dsw-alias-label-primary) 26%,transparent);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 82%,transparent)}
.drw-composer-pill:active{transform:scale(.96)}
.drw-composer-pill[aria-pressed=true]{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);font-weight:500}
.drw-composer-pill svg{flex:none;width:13px;height:13px}
.drw-launcher{max-width:560px}
.drw-launcher-hint{margin:-2px 0 2px;color:var(--dsw-alias-label-secondary);font-size:11.5px;line-height:1.55}
.drw-lane-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.drw-lane-card{display:flex;align-items:flex-start;gap:9px;min-width:0;padding:11px;border:.5px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}
.drw-lane-card:hover:not(:disabled){border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 48%,var(--dsw-alias-border-l2));background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-base))}
.drw-lane-card:disabled{opacity:.55;cursor:default}
.drw-lane-icon{flex:none;width:30px;height:30px;display:inline-flex;align-items:center;justify-content:center;border-radius:9px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 11%,transparent)}
.drw-lane-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.drw-lane-main strong{font-size:12.5px;font-weight:650}
.drw-lane-main span{color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.45}
.drw-lane-state{flex:none;color:var(--dsw-alias-label-secondary);font-size:10.5px;white-space:nowrap;padding-top:2px}
@media (max-width:420px){.drw-lane-grid{grid-template-columns:1fr}}
.drw-lane-banner{display:flex;align-items:center;gap:8px;margin:0 10px 6px;padding:7px 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,var(--dsw-alias-bg-base));color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.4}
.drw-lane-banner-icon{flex:none;width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;border-radius:7px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.drw-lane-banner-text{flex:1;min-width:0;display:flex;align-items:baseline;gap:7px;overflow:hidden}
.drw-lane-banner-text strong{flex:none;font-size:12px;font-weight:650}
.drw-lane-banner-text span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-lane-banner-chip{flex:none;font-size:10px;color:var(--dsw-alias-label-secondary);border:.5px solid var(--dsw-alias-border-l2);border-radius:999px;padding:1px 7px}
.drw-lane-banner button{flex:none;border:none;background:none;color:var(--dsw-alias-brand-primary);font:inherit;font-size:11px;cursor:pointer;padding:2px 4px;border-radius:5px}
.drw-lane-banner button:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-lane-chip{display:inline-flex;align-items:center;gap:5px;height:24px;padding:0 8px;border:.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 30%,var(--dsw-alias-border-l2));border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 7%,transparent);color:var(--dsw-alias-brand-primary);font:inherit;font-size:11px;cursor:pointer;white-space:nowrap}
.drw-lane-chip:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 13%,transparent)}
.drw-lane-chip span:last-child{color:var(--dsw-alias-label-secondary);font-size:10px}

/* Editorial pass: warm book-grade typography, organic corners, and calm hierarchy. */
.drw-root{
  --drw-ink:#25241f;--drw-muted:#7d786b;--drw-accent:#4b5a44;--drw-stamp:#8b3a34;
  --drw-serif:"Source Han Serif SC","Noto Serif SC","Songti SC","STSong","SimSun",Georgia,serif;
  --drw-ui:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei UI","Segoe UI",sans-serif;
  position:relative;font-family:var(--drw-ui);color:var(--dsw-alias-label-primary);
}
.drw-root>*{position:relative;z-index:1}
body[data-ds-dark-theme] .drw-root,.drw-root[data-drw-skin=ink]{--drw-accent:#8fa184;--drw-muted:rgba(244,244,245,.58);--drw-stamp:#d48c84}
.drw-top{padding:10px 16px 0;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-top-tab{font-family:var(--drw-ui);font-size:13px;font-weight:500;letter-spacing:.02em;padding:7px 12px 9px;border-radius:8px 8px 0 0}
.drw-top-tab[aria-selected=true]::after{left:10px;right:10px;height:2px;border-radius:2px;background:var(--drw-accent)}
.drw-hero{padding:8px 2px 0}
.drw-hero h2{font-family:var(--drw-serif);font-size:26px;line-height:1.22;font-weight:600;letter-spacing:.02em;color:var(--dsw-alias-label-primary)}
.drw-hero p{font-size:12.5px;line-height:1.6;color:var(--drw-muted)}
.drw-section-title{font-family:var(--drw-ui);font-size:13px;font-weight:600;letter-spacing:.04em;color:var(--dsw-alias-label-primary)}
.drw-upload{border:1px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 2%,transparent);padding:18px 14px;gap:7px;transition:border-color .16s ease,background .16s ease}
.drw-upload-btn{height:auto;padding:4px 10px;border-radius:8px;border:none;background:color-mix(in srgb,var(--drw-accent) 12%,transparent);color:var(--drw-accent);font-size:12px;font-weight:500}
.drw-continue{padding:16px 18px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:14px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 90%,var(--drw-accent) 6%);box-shadow:0 4px 16px rgba(0,0,0,.07);transition:transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s ease,border-color .2s ease}
.drw-continue:hover{border-color:color-mix(in srgb,var(--drw-accent) 42%,transparent);transform:translateY(-2px);box-shadow:0 10px 26px rgba(0,0,0,.11)}
.drw-continue-name{font-family:var(--drw-serif);font-size:17px;font-weight:600;letter-spacing:.01em}
.drw-continue-meta{color:var(--drw-muted);font:11.5px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-cta{height:28px;padding:0 12px;border:none;border-radius:8px;background:color-mix(in srgb,var(--drw-accent) 12%,transparent);color:var(--drw-accent);font-size:12px;font-weight:500}
.drw-badge{width:34px;height:46px;border-radius:3px 7px 7px 3px;background:var(--drw-ink);color:var(--dsw-alias-bg-base);box-shadow:inset 3px 0 0 rgba(255,255,255,.12),0 2px 6px rgba(0,0,0,.14)}
.drw-badge[data-kind=epub]{--tone:var(--drw-accent)}
.drw-progress{height:3px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);overflow:hidden}
.drw-progress>span{border-radius:999px;background:var(--drw-accent)}
.drw-list{border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent);overflow:hidden}
.drw-row+.drw-row::before{left:12px;right:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-row-name{font-family:var(--drw-serif);font-size:15px;font-weight:600;letter-spacing:.01em}
.drw-row-meta{font:11.5px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums;color:var(--drw-muted)}
.drw-grid{gap:12px}
.drw-card{padding:14px 16px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 70%,transparent);transition:transform .18s cubic-bezier(.22,1,.36,1),border-color .18s ease,box-shadow .18s ease}
.drw-card:hover{background:var(--dsw-alias-bg-layer-1);border-color:color-mix(in srgb,var(--drw-accent) 36%,transparent);transform:translateY(-1px);box-shadow:0 6px 18px rgba(0,0,0,.08)}
.drw-card-title{font-family:var(--drw-serif);font-size:15px;font-weight:600;letter-spacing:.01em}
.drw-card-sub,.drw-card-foot{color:var(--drw-muted);font-size:11px;font-family:var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;border:none}
.drw-stat{padding:10px 12px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent)}
.drw-stat:first-child{border-left:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);padding-left:12px}
.drw-stat b{font-family:var(--drw-serif);font-size:22px;font-weight:600;font-variant-numeric:tabular-nums}
.drw-stat span{color:var(--drw-muted);font-size:11px}
.drw-chip{height:26px;padding:0 10px;border:1px solid transparent;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--drw-muted);font-size:11.5px;transition:all .16s ease}
.drw-chip:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-chip[aria-pressed=true]{color:var(--drw-accent);border-color:color-mix(in srgb,var(--drw-accent) 35%,transparent);background:color-mix(in srgb,var(--drw-accent) 11%,transparent)}
.drw-search{height:34px;padding:0 11px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 65%,transparent)}
.drw-search input{font-size:12px}
.drw-backup{padding:12px 14px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent)}
.drw-backup-meta strong{font-family:var(--drw-ui);font-size:13px;font-weight:600}
.drw-backup-actions button{height:28px;padding:0 10px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-bg-base) 70%,transparent);font-size:11.5px;transition:all .15s ease}
.drw-backup-actions button:hover:not(:disabled){border-color:color-mix(in srgb,var(--drw-accent) 45%,transparent);color:var(--drw-accent)}
.drw-empty{border:1px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);border-radius:12px}
.drw-spoiler-btn{border-radius:8px}

/* The shelf: a book page, then rows, then index cards. */
.drw-shelf{display:flex;flex-direction:column;gap:15px;container-type:inline-size}
.drw-shelf-hero{display:flex;flex-direction:column;gap:0;padding:4px 2px 0}
.drw-shelf-note-wrap{display:flex;flex-direction:column;width:100%;order:3;margin-top:12px}
.drw-shelf-note-label{display:none}
.drw-shelf-kicker{display:flex;align-items:center;gap:11px;margin-bottom:3px}
.drw-shelf-mini-cover{display:block;flex:none;width:34px;height:48px;padding:0;border:none;background:none;cursor:pointer}
.drw-shelf-mini-cover .drw-shelf-cover{box-shadow:inset 2px 0 0 rgba(255,255,255,.12),0 3px 8px rgba(0,0,0,.18)}
.drw-shelf-cover-wrap{position:relative;display:block;flex:0 0 132px;width:132px;height:190px;padding:0;border:none;background:none;cursor:pointer;text-align:left;box-sizing:border-box}
.drw-shelf-cover{position:relative;display:flex;flex-direction:column;width:100%;height:100%;padding:16px 14px 14px 18px;background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#465e50;color:#f3efe6;box-shadow:inset 4px 0 6px rgba(0,0,0,.16),0 4px 14px rgba(0,0,0,.16);border-radius:3px 8px 8px 3px;overflow:hidden;box-sizing:border-box}
.drw-shelf-cover.has-image{padding:0;background:#1d1f24}
.drw-shelf-cover.has-image::before{display:none}
.drw-shelf-cover-img{display:block;width:100%;height:100%;object-fit:cover;border-radius:inherit}
.drw-shelf-cover[data-palette="1"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#586e7d}
.drw-shelf-cover[data-palette="2"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#a2624c}
.drw-shelf-cover[data-palette="3"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#66546b}
.drw-shelf-cover[data-palette="4"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#b9a47e}
.drw-shelf-cover[data-palette="5"]{background:linear-gradient(180deg,rgba(255,255,255,.05),transparent 42%),#436063}
.drw-shelf-cover::before{content:"";position:absolute;left:9px;top:0;bottom:0;border-left:1px solid rgba(255,255,255,.16)}
.drw-shelf-cover-kicker{display:none}
.drw-shelf-cover-title{margin:auto 0;text-align:center;font:19px/1.35 var(--drw-serif);font-weight:500;letter-spacing:.04em;color:#f7f4ec;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.drw-shelf-cover[data-palette="4"] .drw-shelf-cover-title{color:#262118}
.drw-shelf-cover-sub{display:none}
.drw-shelf-cover.is-small{width:34px;height:48px;padding:4px 4px 4px 5px;flex:none;border-radius:2px 5px 5px 2px}
.drw-shelf-cover.is-small .drw-shelf-cover-title{margin:auto 0;font-size:7.5px;line-height:1.3;letter-spacing:0}
.drw-shelf-cover.is-small::before{left:3px}
.drw-shelf-sec-label{font:16px/1.3 var(--drw-ui);font-weight:600;color:var(--dsw-alias-label-primary);margin-bottom:16px}
.drw-shelf-stage{display:flex;align-items:flex-start;gap:28px}
.drw-shelf-copy{min-width:0;flex:1;padding-top:2px}
.drw-shelf-title{margin:0;font:26px/1.25 var(--drw-serif);font-weight:600;color:var(--dsw-alias-label-primary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.drw-shelf-byline{margin:5px 0 0;color:var(--drw-muted);font:12.5px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-shelf-quote{margin:12px 0 0;padding:0;max-width:540px;font:14.5px/1.7 var(--drw-ui);color:var(--dsw-alias-label-primary);opacity:.9;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.drw-shelf-prow{display:flex;align-items:center;gap:12px;margin:16px 0 18px;max-width:460px}
.drw-shelf-progress{flex:1;height:4px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);position:relative;overflow:hidden}
.drw-shelf-progress i{display:block;height:4px;border-radius:999px;background:var(--dsw-alias-label-primary)}
.drw-shelf-pct{font:12px/1 var(--drw-ui);color:var(--drw-muted);font-variant-numeric:tabular-nums}
.drw-shelf-actions{display:flex;align-items:center;gap:18px;margin-top:0}
.drw-shelf-primary{height:34px;padding:0 20px;border:none;border-radius:999px;background:#1c1917;color:#f7f5f0;font:13px/1 var(--drw-ui);font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:opacity .15s ease,transform .12s ease}
body[data-ds-dark-theme] .drw-shelf-primary,[data-drw-skin=ink] .drw-shelf-primary{background:#eceae4;color:#18181b}
.drw-shelf-primary:hover{opacity:.88}
.drw-shelf-primary:active{transform:scale(.97)}
.drw-shelf-link{border:none;background:none;padding:4px 2px;color:var(--dsw-alias-label-primary);font:13px/1 var(--drw-ui);opacity:.82;cursor:pointer;transition:opacity .15s ease}
.drw-shelf-link:hover{opacity:1;text-decoration:underline;text-underline-offset:4px}
.drw-shelf-note-card{flex:none;order:3;margin-top:0;box-sizing:border-box;position:relative;display:flex;flex-direction:column;gap:8px;width:100%;padding:18px 20px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 11%,transparent);border-radius:16px;background:linear-gradient(145deg,color-mix(in srgb,var(--dsw-alias-bg-layer-1) 58%,transparent),color-mix(in srgb,var(--drw-accent) 7%,transparent));backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 12px 32px rgba(0,0,0,.14),inset 0 1px 0 rgba(255,255,255,.10);color:inherit;font:inherit;text-align:left;cursor:pointer;transition:border-color .2s ease,transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s ease}
.drw-shelf-note-card:hover{border-color:color-mix(in srgb,var(--drw-accent) 38%,transparent);transform:translateY(-2px);box-shadow:0 16px 38px rgba(0,0,0,.20),inset 0 1px 0 rgba(255,255,255,.14)}
.drw-shelf-note-card .drw-shelf-tape{display:none}
.drw-index-card-head{display:flex;justify-content:space-between;align-items:center;gap:10px;color:var(--drw-muted);font:11.5px/1.3 var(--drw-ui)}
.drw-shelf-note-quote{margin-top:2px;color:var(--dsw-alias-label-primary);font:14.5px/1.72 var(--drw-serif);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.drw-shelf-note-body{color:var(--drw-muted);font:12.5px/1.68 var(--drw-ui);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.drw-shelf-note-meta{margin-top:4px;padding-top:0;border-top:none;color:var(--drw-accent);font:12px/1 var(--drw-ui);font-weight:500}
.drw-shelf-note-empty{flex:none;order:3;margin-top:0;box-sizing:border-box;padding:4px 0 4px 18px;border:none;border-left:2px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);border-radius:0;color:var(--drw-muted);display:flex;flex-direction:column;gap:4px}
.drw-shelf-note-empty span:first-child{font:14px var(--drw-serif);color:var(--dsw-alias-label-primary)}
.drw-shelf-note-empty span:last-child{font-size:11.5px}
.drw-shelf-stats{display:flex;gap:20px;padding:12px 0;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);border-bottom:none;color:var(--drw-muted);font:12px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-shelf-section{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:14px 0 4px}
.drw-shelf-section h3{margin:0;font:16px var(--drw-ui);letter-spacing:.01em;color:var(--dsw-alias-label-primary);font-weight:600}
.drw-shelf-section span{color:var(--drw-muted);font:12px var(--drw-ui);font-variant-numeric:tabular-nums}
.drw-shelf-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:26px 28px;border:none;border-radius:0;background:transparent;overflow:visible;padding:6px 0 8px}
.drw-shelf-list[data-view=spine]{display:flex;align-items:flex-end;gap:8px;flex-wrap:wrap;padding:24px 24px 16px;border-radius:16px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);box-shadow:inset 0 -10px 0 color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent),inset 0 -11px 0 color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent)}
.drw-spine-item{position:relative;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:14px 4px 12px;border-radius:4px 4px 2px 2px;background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#465e50;color:#f3efe6;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.22);transition:transform .22s cubic-bezier(.22,1,.36,1),box-shadow .22s ease;box-sizing:border-box}
.drw-spine-item[data-palette="1"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#586e7d}
.drw-spine-item[data-palette="2"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#a2624c}
.drw-spine-item[data-palette="3"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#66546b}
.drw-spine-item[data-palette="4"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#8c7d61}
.drw-spine-item[data-palette="5"]{background:linear-gradient(90deg,rgba(255,255,255,.08),transparent 26%,rgba(0,0,0,.14) 92%),#436063}
.drw-spine-item:hover{transform:translateY(-10px) rotate(-2deg);box-shadow:0 14px 28px rgba(0,0,0,.32);z-index:4}
.drw-spine-title{writing-mode:vertical-rl;text-orientation:mixed;font:13.5px/1.2 var(--drw-serif);font-weight:500;letter-spacing:.08em;overflow:hidden;max-height:118px;text-overflow:ellipsis;white-space:nowrap}
.drw-spine-pct{font:9.5px/1 var(--drw-ui);opacity:.72;font-variant-numeric:tabular-nums}
.drw-spine-pop{position:absolute;left:calc(100% + 12px);top:50%;transform:translateY(-50%) scale(.94);width:104px;height:148px;border-radius:6px;overflow:hidden;opacity:0;pointer-events:none;box-shadow:0 12px 28px rgba(0,0,0,.36);border:1px solid rgba(255,255,255,.16);transition:opacity .18s ease,transform .18s cubic-bezier(.22,1,.36,1);z-index:10}
.drw-spine-pop img{display:block;width:100%;height:100%;object-fit:cover}
.drw-spine-item:hover .drw-spine-pop{opacity:1;transform:translateY(-50%) scale(1)}
.drw-spine-add{flex:none;width:42px;height:166px;display:flex;align-items:center;justify-content:center;writing-mode:vertical-rl;border:1px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);border-radius:6px;background:transparent;color:var(--drw-muted);font:12px var(--drw-ui);letter-spacing:.08em;cursor:pointer;transition:border-color .16s ease,color .16s ease}
.drw-spine-add:hover{border-color:var(--dsw-alias-label-primary);color:var(--dsw-alias-label-primary)}
.drw-shelf-list[data-view=list]{display:flex;flex-direction:column;gap:0}
.drw-shelf-row{position:relative;display:flex;flex-direction:column;gap:9px;align-items:stretch;padding:0;border:none;background:transparent;cursor:pointer;outline:none;text-align:left}
.drw-shelf-list[data-view=list] .drw-shelf-row{display:grid;grid-template-columns:38px minmax(0,1fr) 24px;gap:14px;align-items:center;padding:11px 6px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent)}
.drw-shelf-list[data-view=list] .drw-shelf-row .drw-shelf-cover.is-small{width:38px;height:54px;padding:4px 4px 4px 5px;border-radius:2px 5px 5px 2px;box-shadow:0 2px 6px rgba(0,0,0,.14)}
.drw-shelf-list[data-view=list] .drw-shelf-row .drw-shelf-cover.is-small::before{left:3px}
.drw-shelf-list[data-view=list] .drw-shelf-row .drw-shelf-cover.is-small .drw-shelf-cover-title{font-size:7.5px}
.drw-shelf-row:hover,.drw-shelf-row:focus-visible{background:transparent}
.drw-shelf-row .drw-shelf-cover.is-small{width:100%;height:auto;aspect-ratio:132/188;padding:14px 12px 14px 16px;border-radius:3px 8px 8px 3px;box-shadow:inset 4px 0 6px rgba(0,0,0,.16),0 4px 14px rgba(0,0,0,.16);transition:transform .2s cubic-bezier(.22,1,.36,1),box-shadow .2s ease}
.drw-shelf-row:hover .drw-shelf-cover.is-small{transform:translateY(-3px);box-shadow:inset 4px 0 6px rgba(0,0,0,.16),0 10px 22px rgba(0,0,0,.22)}
.drw-shelf-row .drw-shelf-cover.is-small::before{left:8px}
.drw-shelf-row .drw-shelf-cover.is-small .drw-shelf-cover-title{margin:auto 0;font-size:17px;line-height:1.35}
.drw-shelf-row-main{display:flex;flex-direction:column;gap:2px;min-width:0;text-align:center}
.drw-shelf-list[data-view=list] .drw-shelf-row-main{text-align:left;gap:4px}
.drw-shelf-row-title{font:13.5px/1.35 var(--drw-ui);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-shelf-row-meta{color:var(--drw-muted);font:11.5px/1.4 var(--drw-ui);font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-shelf-row-progress{display:none}
.drw-shelf-list[data-view=list] .drw-shelf-row-progress{display:block;width:120px;height:2px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);overflow:hidden}
.drw-shelf-row-progress i{display:block;height:2px;border-radius:999px;background:var(--dsw-alias-label-primary)}
.drw-shelf-row-quote{display:none}
.drw-shelf-row-del{position:absolute;top:6px;right:6px;z-index:2;opacity:0;background:color-mix(in srgb,var(--dsw-alias-bg-base) 82%,transparent);backdrop-filter:blur(8px);border-radius:999px;transition:opacity .15s ease}
.drw-shelf-row:hover .drw-shelf-row-del,.drw-shelf-row:focus-within .drw-shelf-row-del{opacity:1}
.drw-shelf-cards{display:flex;flex-direction:column;gap:0;max-width:none}
.drw-index-card{display:grid;grid-template-columns:108px minmax(0,1fr);gap:16px;align-items:start;min-width:0;padding:15px 6px;border:none;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);border-radius:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;box-shadow:none;transition:background .15s ease}
.drw-index-card:last-child{border-bottom:none}
.drw-index-card:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent)}
.drw-index-card-head{display:flex;align-items:center;gap:8px;padding-top:2px;color:var(--drw-muted);font:12.5px/1.4 var(--drw-ui)}
.drw-tone-bar{display:inline-block;width:3px;height:14px;border-radius:99px;flex:none;background:#748c78}
.drw-tone-bar[data-color=emerald]{background:#628b74}
.drw-tone-bar[data-color=sky]{background:#66859b}
.drw-tone-bar[data-color=rose]{background:#9e6b6b}
.drw-index-card-ch{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-index-card-main{display:flex;flex-direction:column;gap:4px;min-width:0}
.drw-index-card-quote{color:var(--dsw-alias-label-primary);font:14.5px/1.65 var(--drw-ui);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-index-card-note{color:var(--drw-muted);font:12.5px/1.55 var(--drw-ui);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.drw-index-card-book{color:var(--drw-muted);font:11.5px/1.3 var(--drw-ui);opacity:.78;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-shelf-import-row{display:flex;justify-content:flex-start;padding:2px}
.drw-shelf-import{border:none;background:none;padding:2px 0;color:var(--drw-accent);font:11px var(--drw-ui);letter-spacing:.04em;cursor:pointer;border-bottom:1px solid color-mix(in srgb,var(--drw-accent) 55%,transparent)}
.drw-shelf-empty{display:flex;flex-direction:column;gap:8px;padding:18px 4px 22px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 15%,transparent)}
.drw-shelf-empty p{margin:0;color:var(--drw-muted);font-size:11.5px}
@container (max-width:1000px){.drw-shelf-hero{grid-template-columns:196px minmax(0,1fr)}.drw-shelf-note-card,.drw-shelf-note-empty{grid-column:1/-1;grid-row:2;margin-top:3px}}
@container (max-width:560px){.drw-shelf-hero{grid-template-columns:112px minmax(0,1fr);gap:15px}.drw-shelf-cover-wrap{width:108px;height:154px}.drw-shelf-cover-title{font-size:20px;margin-top:20px}.drw-shelf-title{font-size:26px}.drw-shelf-list{grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:18px 14px}.drw-shelf-note-card{transform:none}.drw-full-shelf .drw-shelf-hero{grid-template-columns:112px minmax(0,1fr)}.drw-full-shelf .drw-shelf-cover-wrap{width:108px;height:154px}.drw-full-shelf .drw-shelf-title{font-size:30px}}

/* Full-workspace shelf: clean Apple Books / Readest two-column reading room. */
.drw-full-shelf{position:fixed;inset:0;z-index:2000;overflow:hidden;background-color:#0f1218;background-image:linear-gradient(var(--dsw-alias-bg-base,#0f1218),var(--dsw-alias-bg-base,#0f1218));opacity:1}
body:has(.drw-full-shelf) #root>div>div:not(:has(.drw-full-shelf)),body:has(.drw-full-shelf) aside:not(:has(.drw-full-shelf)):not(.drw-shelf-rail),body:has(.drw-full-shelf) main:not(:has(.drw-full-shelf)),body:has(.drw-full-shelf) [data-drw-reader]{opacity:0!important;pointer-events:none!important}
.drw-full-shelf .drw-root{height:100vh;min-height:100vh;background-color:#0f1218;background-image:linear-gradient(var(--dsw-alias-bg-base,#0f1218),var(--dsw-alias-bg-base,#0f1218))}
.drw-shelf-shell{display:grid;grid-template-columns:210px minmax(0,1fr);height:100vh;min-height:0}
.drw-shelf-rail{display:flex;flex-direction:column;min-height:0;padding:52px 14px 20px;background-color:#141820;background-image:linear-gradient(var(--dsw-alias-bg-layer-1,#141820),var(--dsw-alias-bg-layer-1,#141820));border-right:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);box-sizing:border-box}
.drw-shelf-brand{padding:0 12px 22px;font:22px/1.2 var(--drw-serif);font-weight:600;letter-spacing:.03em;color:var(--dsw-alias-label-primary)}
.drw-shelf-nav{display:flex;flex-direction:column;gap:4px}
.drw-shelf-nav button{display:flex;align-items:center;gap:10px;height:38px;padding:0 12px;border:none;border-radius:10px;background:none;color:var(--dsw-alias-label-secondary);font:13.5px var(--drw-ui);text-align:left;cursor:pointer;transition:background .14s ease,color .14s ease}
.drw-shelf-nav button:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent)}
.drw-shelf-nav button.is-active{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);font-weight:600}
.drw-shelf-rail-foot{margin-top:auto;display:flex;flex-direction:column;gap:10px;padding:12px 4px 0}
.drw-shelf-rail-import{height:36px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 16%,transparent);border-radius:10px;background:transparent;color:var(--dsw-alias-label-primary);font:13px var(--drw-ui);font-weight:500;cursor:pointer;transition:background .15s ease}
.drw-shelf-rail-import:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent)}
.drw-shelf-rail-stat{display:flex;align-items:center;justify-content:center;gap:10px;font:11.5px var(--drw-ui);color:var(--drw-muted);font-variant-numeric:tabular-nums}
.drw-shelf-main{display:flex;flex-direction:column;min-width:0;min-height:0}
.drw-full-shelf .drw-scroll{flex:1;min-height:0;overflow:auto}
.drw-shelf-top{flex:none;display:flex;align-items:center;gap:16px;width:100%;margin:0;padding:48px 36px 12px;border-bottom:none;box-sizing:border-box}
.drw-shelf-top .drw-search{width:min(380px,100%);margin:0 auto;height:36px;border-radius:999px;padding:0 14px}
.drw-shelf-top .drw-search input{font-size:12.5px}
.drw-shelf-top-actions{display:flex;align-items:center;gap:10px;flex:none}
.drw-shelf-view-btn{flex:none;display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-primary);font:inherit;font-size:11.5px;font-weight:500;cursor:pointer;white-space:nowrap;transition:background .15s ease}
.drw-shelf-view-btn:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.is-full-shelf .drw-page-body{max-width:960px;width:100%;margin:0 auto;padding:16px 44px 56px;box-sizing:border-box;gap:28px}
.is-full-shelf .drw-shelf{gap:28px}
.is-full-shelf .drw-shelf-cover-wrap{width:132px;height:188px;flex:none}
.is-full-shelf .drw-shelf-cover-title{font-size:20px}
.is-full-shelf .drw-shelf-cards{max-width:none}
@media (max-width:760px){.drw-shelf-shell{grid-template-columns:1fr}.drw-shelf-rail{display:none}.drw-shelf-top{padding:14px 18px 8px}.is-full-shelf .drw-page-body{padding:14px 18px 40px}}

/* Motion & tactile polish (Foliate / Readest / Obsidian inspired) */
@keyframes drw-slide-right{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}
@keyframes drw-pop-in{from{opacity:0;transform:translateY(6px) scale(.96)}to{opacity:1;transform:none}}
@keyframes drw-fade-up{from{transform:translateY(8px)}to{transform:none}}
.drw-full-shelf{animation:drw-fade-up .18s cubic-bezier(.22,1,.36,1)}
.drw-shelf-cover-wrap{transition:transform .24s cubic-bezier(.22,1,.36,1)}
.drw-shelf-cover-wrap:hover{transform:translateY(-4px)}
.drw-shelf-note-card{transition:border-color .2s ease,transform .2s cubic-bezier(.22,1,.36,1)}
.drw-shelf-note-card:hover{border-left-color:var(--drw-accent);transform:translateX(3px);box-shadow:none}
.drw-shelf-row{transition:background .15s ease}
.drw-viewer ::-webkit-scrollbar,.drw-root ::-webkit-scrollbar,.drw-full-shelf ::-webkit-scrollbar{width:6px;height:6px}
.drw-viewer ::-webkit-scrollbar-track,.drw-root ::-webkit-scrollbar-track,.drw-full-shelf ::-webkit-scrollbar-track{background:transparent}
.drw-viewer ::-webkit-scrollbar-thumb,.drw-root ::-webkit-scrollbar-thumb,.drw-full-shelf ::-webkit-scrollbar-thumb{background:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);border-radius:999px}
.drw-viewer ::-webkit-scrollbar-thumb:hover,.drw-root ::-webkit-scrollbar-thumb:hover,.drw-full-shelf ::-webkit-scrollbar-thumb:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 34%,transparent)}
@media (prefers-reduced-motion:reduce){.drw-toc,.drw-rail,.drw-note-panel,.drw-drawer,.drw-actions,.drw-dialog,.drw-skin-menu,.drw-full-shelf{animation:none!important}.drw-icon-btn,.drw-lanes button,.drw-rail-card,.drw-shelf-cover-wrap,.drw-shelf-note-card,.drw-index-card,.drw-imm-top-pill{transition:none!important}}

/* NetEase Cloud Music Mini Player & Multi-Playlist Popover */
.drw-music-pill-wrap{display:inline-flex;align-items:center;gap:2px;flex:none}
.drw-music-pill{display:inline-flex;align-items:center;gap:5px;height:24px;max-width:128px;padding:0 9px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-secondary);font:11.5px/1 var(--drw-ui);cursor:pointer;white-space:nowrap;transition:all .15s ease}
.drw-music-pill:hover{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-music-pill.is-playing{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 34%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-music-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-music-quick{border:none;background:none;color:var(--dsw-alias-brand-primary);font-size:10px;width:20px;height:22px;padding:0;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.drw-music-quick:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent)}
.drw-music-popover{position:fixed;top:52px;right:18px;z-index:1020;width:316px;max-width:calc(100vw - 24px);padding:14px;border-radius:16px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 88%,#14161b);backdrop-filter:blur(20px) saturate(1.5);-webkit-backdrop-filter:blur(20px) saturate(1.5);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);box-shadow:0 20px 52px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.10);color:var(--dsw-alias-label-primary);animation:drw-pop-in .16s cubic-bezier(.22,1,.36,1);box-sizing:border-box}
.drw-music-pop-head{display:flex;align-items:center;justify-content:space-between;font-size:13px;margin-bottom:10px}
.drw-music-close{border:none;background:none;color:var(--dsw-alias-label-secondary);font-size:13px;cursor:pointer;width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center}
.drw-music-close:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);color:var(--dsw-alias-label-primary)}
.drw-music-qr{display:flex;flex-direction:column;align-items:center;gap:10px;padding:10px 0}
.drw-music-qr img{width:156px;height:156px;border-radius:12px;background:#fff;padding:6px}
.drw-music-qr-wait{width:156px;height:156px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary)}
.drw-music-qr p{margin:0;font-size:12px;color:var(--dsw-alias-label-secondary);text-align:center}
.drw-music-np{display:flex;align-items:center;gap:12px;padding-bottom:12px;border-bottom:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-music-cov{width:48px;height:48px;border-radius:10px;object-fit:cover;flex:none;background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);display:flex;align-items:center;justify-content:center;font-size:18px}
.drw-music-meta{flex:1;min-width:0}
.drw-music-name{font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drw-music-artist{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drw-music-ctrls{display:flex;align-items:center;gap:6px;margin-top:8px}
.drw-music-ctrls button{border:none;background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary);width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:11px;display:inline-flex;align-items:center;justify-content:center}
.drw-music-ctrls button.is-play{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-base);font-weight:700}
.drw-music-ctrls button.is-on{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,transparent)}
.drw-music-err{margin-top:8px;padding:6px 8px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);color:var(--dsw-alias-state-error-primary);font-size:11.5px}
.drw-music-phead{display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11.5px;color:var(--dsw-alias-label-secondary);margin:10px 0 6px}
.drw-music-back{border:none;background:none;color:var(--dsw-alias-brand-primary);font:inherit;cursor:pointer;padding:0;white-space:nowrap}
.drw-music-ptitle{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center;color:var(--dsw-alias-label-primary);font-weight:500}
.drw-music-tidx{width:22px;text-align:center;flex:none;font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.drw-music-plist{display:flex;flex-direction:column;gap:3px;max-height:220px;overflow:auto}
.drw-music-plitem{display:flex;align-items:center;gap:10px;padding:7px 8px;border-radius:10px;border:none;background:transparent;color:var(--dsw-alias-label-primary);cursor:pointer;text-align:left;font:inherit;transition:background .14s ease}
.drw-music-plitem:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent)}
.drw-music-plitem.is-active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 15%,transparent)}
.drw-music-plitem img,.drw-music-plph{width:34px;height:34px;border-radius:7px;flex:none;object-fit:cover;background:color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);display:flex;align-items:center;justify-content:center;font-size:12px}
.drw-music-plinfo{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.drw-music-plinfo strong{font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drw-music-plinfo span{font-size:11px;color:var(--dsw-alias-label-secondary)}
.drw-music-foot{margin-top:10px;padding-top:10px;border-top:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--dsw-alias-label-secondary)}
.drw-music-foot button{border:none;background:none;color:var(--dsw-alias-brand-primary);font:inherit;cursor:pointer;padding:0}
.drw-settings-btn{flex:none;height:26px;padding:0 8px;border:none;border-radius:6px;background:none;color:var(--dsw-alias-label-secondary);font:500 12px var(--drw-serif);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:background .16s ease,color .16s ease}
.drw-settings-btn:hover,.drw-settings-btn.is-active{background:color-mix(in srgb,var(--dsw-alias-label-primary) 8%,transparent);color:var(--dsw-alias-label-primary)}
.drw-settings-btn.is-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-settings-pop{position:absolute;top:8px;right:12px;width:264px;z-index:26;border-radius:14px;padding:12px;background:color-mix(in srgb,var(--dsw-alias-bg-overlay) 96%,#14161b);backdrop-filter:blur(20px) saturate(1.5);-webkit-backdrop-filter:blur(20px) saturate(1.5);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);box-shadow:0 20px 48px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.08);display:flex;flex-direction:column;gap:10px;color:var(--dsw-alias-label-primary)}
.drw-settings-row{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:28px;font-size:12px}
.drw-settings-label{color:var(--dsw-alias-label-secondary);flex:none}
.drw-settings-ctrl{display:inline-flex;align-items:center;gap:4px}
.drw-settings-pop .drw-font-select{background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);border-radius:7px;padding:0 8px;height:26px}
.drw-settings-pop .drw-font-select select{max-width:120px;font-size:11.5px;color:var(--dsw-alias-label-primary)}
.drw-settings-act{width:100%;height:28px;border:none;border-radius:7px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.drw-settings-act:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 11%,transparent);color:var(--dsw-alias-label-primary)}
.drw-settings-act.is-active{color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent)}
.drw-find-wrap{flex:none;display:inline-flex;align-items:center;border-radius:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);overflow:hidden;height:26px}
.drw-find-btn{display:inline-flex;align-items:center;gap:4px;height:100%;padding:0 8px;color:var(--dsw-alias-label-primary);text-decoration:none;font-size:11.5px;font-weight:500;white-space:nowrap;transition:background .15s ease}
.drw-find-btn:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-find-edit{border:none;border-left:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);background:none;color:var(--dsw-alias-label-secondary);height:100%;width:22px;padding:0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.drw-find-edit:hover{background:color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);color:var(--dsw-alias-label-primary)}
.drw-ai-box{margin-top:6px;padding:8px 10px;border-radius:8px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent);font-size:12.5px;line-height:1.55;color:var(--dsw-alias-label-primary)}
.drw-dialog .drw-ai-box{font-size:13.5px;line-height:1.6;padding:10px 12px}
.drw-ai-badge{font-size:11.5px;color:var(--dsw-alias-brand-primary);margin-top:4px}
.drw-ai-links{margin-top:4px;display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.drw-ai-ob{font-size:10px;padding:1px 5px;border-radius:4px;background:color-mix(in srgb,#22c55e 16%,transparent);color:#4ade80;font-weight:600}
.drw-theme-wrap{display:flex;flex-direction:column;gap:10px;margin-bottom:18px}
.drw-theme-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.drw-theme-head-left{display:flex;align-items:center;gap:8px}
.drw-theme-btn{border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 42%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary);border-radius:999px;padding:5px 12px;font-size:12px;font-weight:600;cursor:pointer;transition:background .15s ease}
.drw-theme-btn:hover:not(:disabled){background:color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent)}
.drw-theme-btn:disabled{opacity:.6;cursor:wait}
.drw-theme-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:12px}
.drw-theme-card{display:flex;flex-direction:column;gap:8px;padding:13px 14px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-theme-card-head{display:flex;align-items:center;justify-content:space-between;gap:8px}
.drw-theme-title{font-size:14px;font-weight:700;color:var(--dsw-alias-label-primary)}
.drw-theme-count{flex:none;white-space:nowrap;font-size:11px;color:var(--dsw-alias-label-secondary);background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);padding:2px 8px;border-radius:999px}
.drw-theme-summary{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-primary)}
.drw-theme-evo{margin:0;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,transparent);padding:6px 8px;border-radius:8px}
.drw-theme-items{display:flex;flex-direction:column;gap:6px;margin-top:2px}
.drw-theme-item{display:flex;flex-direction:column;gap:3px;text-align:left;padding:7px 9px;border-radius:8px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent);cursor:pointer}
.drw-theme-item:hover{border-color:var(--dsw-alias-brand-primary)}
.drw-theme-item-meta{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-label-secondary)}
.drw-theme-role{margin-left:auto;font-size:10px;opacity:.85}
.drw-theme-item-quote{font-size:12px;color:var(--dsw-alias-label-primary);line-height:1.45}
.drw-theme-item-note{font-size:11.5px;color:var(--dsw-alias-label-secondary);line-height:1.4}
.drw-theme-more{align-self:flex-start;border:0;background:transparent;color:var(--dsw-alias-brand-primary);font-size:11.5px;cursor:pointer;padding:2px 0}
.drw-theme-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.drw-theme-seg{display:inline-flex;padding:2px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-theme-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11.5px;padding:4px 10px;border-radius:999px;cursor:pointer;transition:all .15s ease}
.drw-theme-seg button.is-active{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 22%,transparent);color:var(--dsw-alias-label-primary);font-weight:600}
.drw-graph-shell{display:flex;flex-direction:column;gap:8px;border-radius:14px;padding:10px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-graph-shell.is-fullscreen{position:fixed;inset:14px;z-index:999;background:rgba(10,15,28,.96);border:1px solid rgba(255,255,255,.16);box-shadow:0 24px 64px rgba(0,0,0,.6);backdrop-filter:blur(14px)}
.drw-graph-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.drw-graph-filters,.drw-graph-zoom{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.drw-graph-pill,.drw-graph-zoom button{border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-secondary);font-size:11.5px;padding:4px 9px;border-radius:999px;cursor:pointer;transition:all .15s ease}
.drw-graph-pill.is-active,.drw-graph-zoom button.is-active{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 18%,transparent);color:var(--dsw-alias-label-primary);font-weight:600}
.drw-graph-search{position:relative;flex:1;min-width:170px;max-width:260px}
.drw-graph-search input{width:100%;box-sizing:border-box;padding:4px 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 5%,transparent);color:var(--dsw-alias-label-primary);font-size:11.5px;outline:none}
.drw-graph-search input:focus{border-color:var(--dsw-alias-brand-primary)}
.drw-graph-drop{position:absolute;top:calc(100% + 4px);left:0;right:0;z-index:20;display:flex;flex-direction:column;gap:2px;padding:4px;border-radius:10px;background:rgba(15,23,42,.96);border:1px solid rgba(255,255,255,.16);box-shadow:0 12px 28px rgba(0,0,0,.45)}
.drw-graph-drop button{display:flex;align-items:center;gap:6px;text-align:left;border:0;background:transparent;color:#e2e8f0;padding:5px 7px;border-radius:6px;font-size:11.5px;cursor:pointer;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.drw-graph-drop button:hover{background:rgba(255,255,255,.1)}
.drw-graph-drop-kind{flex:none;font-size:10px;padding:1px 5px;border-radius:4px;background:rgba(167,139,250,.22);color:#ddd6fe}
.drw-graph-stage{position:relative;flex:1;min-width:0;height:520px;min-height:380px;border-radius:10px;overflow:hidden;background:#0d1117;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent)}
.drw-graph-body{display:flex;gap:10px;align-items:stretch;min-height:0}
.drw-graph-shell.is-fullscreen .drw-graph-body{flex:1;min-height:0}
.drw-graph-shell.is-fullscreen .drw-graph-stage{height:auto}
.drw-graph-canvas{width:100%;height:100%;display:block}
.drw-graph-loading{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12.5px;color:#8b949e;pointer-events:none;text-align:center;padding:0 24px}
.drw-graph-legend-min{position:absolute;left:12px;bottom:10px;display:flex;align-items:center;gap:12px;font-size:11px;color:#8b949e;pointer-events:none}
.drw-graph-legend-min span{display:inline-flex;align-items:center;gap:5px}
.drw-graph-legend-min i{display:inline-block;width:7px;height:7px;border-radius:50%}
.drw-gdot.is-book{background:#2dd4bf}
.drw-gdot.is-theme{background:#a78bfa}
.drw-gline{width:14px!important;height:2px!important;border-radius:1px!important;background:#f472b6}
.drw-graph-side{width:265px;flex:none;overflow-y:auto;padding:12px;border-radius:10px;background:#161b22;border:1px solid rgba(240,246,252,.1);color:#f0f6fc;display:flex;flex-direction:column;gap:8px;max-height:520px}
.drw-graph-shell.is-fullscreen .drw-graph-side{max-height:none;background:rgba(22,27,34,.95);color:#f0f6fc}
.drw-graph-svg{width:100%;height:100%;display:block;cursor:grab;user-select:none;touch-action:none}
.drw-graph-svg:active{cursor:grabbing}
.drw-gedge{stroke:color-mix(in srgb,var(--dsw-alias-label-primary) 18%,transparent);stroke-width:1.1;transition:opacity .15s ease,stroke-width .15s ease}
.drw-gedge.is-book{stroke:color-mix(in srgb,#2dd4bf 24%,transparent);stroke-dasharray:3 3}
.drw-gedge.is-link{stroke:var(--dsw-alias-brand-primary);stroke-width:1.8}
.drw-gedge.is-lit{stroke:var(--dsw-alias-brand-primary);stroke-width:2.2;opacity:1}
.drw-gedge.is-dim{opacity:.12}
.drw-gnode{cursor:pointer;transition:opacity .15s ease}
.drw-gnode.is-dim{opacity:.18}
.drw-gnode.is-theme .drw-gcircle{fill:color-mix(in srgb,#a78bfa 78%,#1e1b4b);stroke:#ddd6fe;stroke-width:2;filter:drop-shadow(0 0 8px rgba(167,139,250,.45))}
.drw-gnode.is-book .drw-gcircle{fill:color-mix(in srgb,#14b8a6 75%,#0f172a);stroke:#99f6e4;stroke-width:1.6}
.drw-gnode.is-highlight .drw-gcircle{stroke:rgba(255,255,255,.55);stroke-width:1.1}
.drw-gnode.is-focus .drw-gcircle{stroke:#fff;stroke-width:2.4}
.drw-gnote-ring{fill:none;stroke:rgba(255,255,255,.65);stroke-width:1.2;stroke-dasharray:2 2}
.drw-glabel{font-size:11px;fill:var(--dsw-alias-label-primary);pointer-events:none;font-weight:500;paint-order:stroke;stroke:rgba(15,23,42,.75);stroke-width:3px;stroke-linejoin:round}
.drw-gnode.is-theme .drw-glabel{font-size:12px;font-weight:700}
.drw-graph-tip{position:absolute;left:12px;bottom:12px;max-width:320px;padding:9px 11px;border-radius:10px;background:rgba(15,23,42,.92);border:1px solid rgba(255,255,255,.14);color:#f8fafc;font-size:12px;line-height:1.45;pointer-events:none;backdrop-filter:blur(8px)}
.drw-graph-tip strong{display:block;font-size:11.5px;color:#93c5fd;margin-bottom:3px}
.drw-graph-tip p{margin:0}
.drw-graph-tip-note{margin-top:4px!important;color:#fde68a;font-size:11.5px}
.drw-graph-inspector{position:absolute;top:10px;right:10px;bottom:10px;width:280px;max-width:calc(100% - 20px);overflow-y:auto;padding:12px;border-radius:11px;background:rgba(15,23,42,.94);border:1px solid rgba(255,255,255,.16);color:#f8fafc;display:flex;flex-direction:column;gap:8px;backdrop-filter:blur(10px);box-shadow:0 12px 30px rgba(0,0,0,.35)}
.drw-graph-insp-head{display:flex;align-items:center;justify-content:space-between}
.drw-graph-insp-tag{font-size:10.5px;font-weight:600;padding:2px 7px;border-radius:999px;background:rgba(167,139,250,.22);color:#ddd6fe}
.drw-graph-insp-close{border:0;background:transparent;color:#94a3b8;cursor:pointer;font-size:14px;padding:2px 5px}
.drw-graph-insp-title{font-size:13.5px;line-height:1.4;color:#fff}
.drw-graph-insp-sub{font-size:11.5px;color:#94a3b8;margin:0;line-height:1.45}
.drw-graph-insp-quote{margin:0;padding:7px 9px;border-left:2px solid var(--dsw-alias-brand-primary);background:rgba(255,255,255,.05);border-radius:0 7px 7px 0;font-size:12px;line-height:1.5;color:#e2e8f0}
.drw-graph-insp-block{padding:7px 9px;border-radius:8px;background:rgba(255,255,255,.05);font-size:12px;line-height:1.5}
.drw-graph-insp-block strong{display:block;font-size:11px;color:#cbd5e1;margin-bottom:2px}
.drw-graph-insp-block p{margin:0}
.drw-graph-insp-block.is-ai{background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.25)}
.drw-graph-insp-list{display:flex;flex-direction:column;gap:5px}
.drw-graph-timeline{display:flex;align-items:center;gap:10px;padding:7px 12px;border-radius:10px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);flex-wrap:wrap}
.drw-graph-tl-btn{flex:none;display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 10px;border-radius:999px;border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);color:var(--dsw-alias-brand-primary);font-size:11.5px;font-weight:600;cursor:pointer;white-space:nowrap}
.drw-graph-tl-btn:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent)}
.drw-graph-tl-range{flex:1;min-width:140px;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}
.drw-graph-tl-meta{flex:none;display:inline-flex;align-items:center;gap:6px;font-size:11.5px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;white-space:nowrap}
.drw-graph-tl-date{font-weight:650;color:var(--dsw-alias-label-primary)}
.drw-tl-wrap{display:flex;flex-direction:column;gap:14px}
.drw-tl-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.drw-tl-pills{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.drw-tl-stages{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.drw-tl-stage{display:flex;flex-direction:column;gap:6px;padding:11px 12px;border-radius:11px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);text-align:left;cursor:pointer;color:inherit;font:inherit;transition:border-color .15s ease,background .15s ease}
.drw-tl-stage:hover{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent)}
.drw-tl-stage.is-active{border-color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.drw-tl-stage-head{display:flex;align-items:center;justify-content:space-between;gap:6px}
.drw-tl-stage-date{font-size:13px;font-weight:700;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.drw-tl-stage-stat{font-size:11px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.drw-tl-stage-books{font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.drw-tl-tags{display:flex;flex-wrap:wrap;gap:4px}
.drw-tl-tag{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;padding:2px 7px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary);max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drw-tl-tag.is-new{background:color-mix(in srgb,#f59e0b 16%,transparent);color:#fbbf24;border:1px solid color-mix(in srgb,#f59e0b 32%,transparent)}
.drw-tl-stream{position:relative;display:flex;flex-direction:column;gap:14px;padding-left:18px;border-left:2px solid color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent);margin-left:6px}
.drw-tl-day{position:relative;display:flex;flex-direction:column;gap:8px}
.drw-tl-day-dot{position:absolute;left:-24px;top:4px;width:10px;height:10px;border-radius:50%;background:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px var(--dsw-alias-bg-base,#0f1218)}
.drw-tl-day-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.drw-tl-day-title{font-size:13.5px;font-weight:700;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}
.drw-tl-day-sub{font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.drw-tl-items{display:flex;flex-direction:column;gap:6px}
.drw-tl-item{display:flex;flex-direction:column;gap:4px;padding:9px 11px;border-radius:10px;border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent);background:color-mix(in srgb,var(--dsw-alias-label-primary) 3%,transparent);text-align:left;cursor:pointer;color:inherit;font:inherit;transition:border-color .15s ease}
.drw-tl-item:hover{border-color:var(--dsw-alias-brand-primary)}
.drw-tl-item-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--dsw-alias-label-secondary)}
.drw-tl-item-quote{font-size:12.5px;line-height:1.5;color:var(--dsw-alias-label-primary)}
.drw-tl-item-note{font-size:12px;line-height:1.45;color:#fde68a;background:color-mix(in srgb,#f59e0b 10%,transparent);padding:5px 8px;border-radius:7px}
.drw-q-wrap{display:flex;flex-direction:column;gap:12px}
.drw-q-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.drw-q-list{display:flex;flex-direction:column;gap:12px}
.drw-q-card{display:flex;flex-direction:column;gap:9px;padding:14px 16px;border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 10%,transparent);border-left:3px solid #38bdf8}
.drw-q-card[data-status=clues]{border-left-color:#f59e0b}
.drw-q-card[data-status=resolved]{border-left-color:#10b981}
.drw-q-card[data-status=shifted]{border-left-color:#a78bfa}
.drw-q-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.drw-q-title{flex:1;min-width:220px;font-size:14.5px;font-weight:700;line-height:1.45;color:var(--dsw-alias-label-primary)}
.drw-q-status-row{display:inline-flex;gap:3px;padding:2px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 6%,transparent);flex:none}
.drw-q-status-btn{border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11px;padding:3px 8px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:all .14s ease}
.drw-q-status-btn:hover{color:var(--dsw-alias-label-primary)}
.drw-q-status-btn.is-active[data-tone=open]{background:rgba(56,189,248,.22);color:#7dd3fc;font-weight:600}
.drw-q-status-btn.is-active[data-tone=clues]{background:rgba(245,158,11,.22);color:#fcd34d;font-weight:600}
.drw-q-status-btn.is-active[data-tone=resolved]{background:rgba(16,185,129,.22);color:#6ee7b7;font-weight:600}
.drw-q-status-btn.is-active[data-tone=shifted]{background:rgba(167,139,250,.24);color:#ddd6fe;font-weight:600}
.drw-q-orig{display:flex;flex-direction:column;gap:5px}
.drw-q-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.drw-q-book{color:var(--dsw-alias-label-primary);font-weight:500}
.drw-q-link{border:0;background:color-mix(in srgb,var(--dsw-alias-label-primary) 7%,transparent);color:var(--dsw-alias-label-secondary);font-size:11px;padding:2px 8px;border-radius:999px;cursor:pointer}
.drw-q-link:hover:not(:disabled){color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent)}
.drw-q-quote{margin:0;padding:6px 10px;border-left:2px solid color-mix(in srgb,var(--dsw-alias-label-primary) 22%,transparent);font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary)}
.drw-q-clues{display:flex;flex-direction:column;gap:6px;padding-top:4px;border-top:1px dashed color-mix(in srgb,var(--dsw-alias-label-primary) 12%,transparent)}
.drw-q-clues-head{font-size:11.5px;font-weight:600;color:var(--dsw-alias-brand-primary)}
.drw-q-clue{display:flex;flex-direction:column;gap:4px;padding:8px 10px;border-radius:9px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 4%,transparent);border:1px solid color-mix(in srgb,var(--dsw-alias-label-primary) 9%,transparent)}
.drw-q-clue-meta{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--dsw-alias-label-secondary);flex-wrap:wrap}
.drw-q-stance{font-size:10.5px;font-weight:650;padding:1px 6px;border-radius:4px;background:rgba(245,158,11,.18);color:#fcd34d}
.drw-q-stance[data-stance="反驳"]{background:rgba(244,63,94,.18);color:#fda4af}
.drw-q-stance[data-stance="转向"]{background:rgba(167,139,250,.2);color:#ddd6fe}
.drw-q-stance[data-stance="补充"]{background:rgba(56,189,248,.18);color:#7dd3fc}
.drw-q-clue-rm{margin-left:auto;border:0;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;font-size:13px;padding:0 4px}
.drw-q-clue-rm:hover{color:#f43f5e}
.drw-q-clue-rel{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-primary)}
.drw-q-clue-quote{border:0;background:transparent;text-align:left;padding:0;font:inherit;font-size:11.5px;line-height:1.45;color:var(--dsw-alias-label-secondary);cursor:pointer}
.drw-q-clue-quote:hover{color:var(--dsw-alias-brand-primary)}
.drw-q-reflect{display:flex;flex-direction:column;gap:6px;padding-top:4px}
.drw-q-reflect-text{display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;font-size:12px;line-height:1.5;padding:7px 10px;border-radius:8px;background:color-mix(in srgb,#10b981 10%,transparent);color:var(--dsw-alias-label-primary)}
.drw-q-add-reflect{align-self:flex-start;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font-size:11.5px;cursor:pointer;padding:2px 0}
.drw-q-add-reflect:hover{color:var(--dsw-alias-brand-primary)}
.drw-q-textarea{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1.5;resize:vertical;outline:none}
.drw-q-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.drw-q-reflect-acts{display:flex;align-items:center;gap:8px}
.drw-reader-progress{flex:1 1 150px;min-width:110px;max-width:260px;display:flex;align-items:center;gap:8px;height:26px;padding:0 4px;color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums;user-select:none;-webkit-user-select:none}
.drw-rprog-where{flex:none;max-width:115px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-rprog-track-wrap{position:relative;flex:1;min-width:56px;height:20px;display:flex;align-items:center;cursor:pointer;touch-action:none}
.drw-rprog-track{position:relative;width:100%;height:4px;border-radius:999px;background:color-mix(in srgb,var(--dsw-alias-label-primary) 14%,transparent);transition:height .12s ease}
.drw-rprog-track-wrap:hover .drw-rprog-track,.drw-rprog-track-wrap.is-dragging .drw-rprog-track{height:6px}
.drw-rprog-fill{position:absolute;left:0;top:0;bottom:0;border-radius:999px;background:var(--dsw-alias-brand-primary);transition:width .12s ease}
.drw-rprog-track-wrap.is-dragging .drw-rprog-fill{transition:none}
.drw-rprog-thumb{position:absolute;top:50%;width:11px;height:11px;border-radius:50%;background:var(--dsw-alias-brand-primary);border:2px solid var(--dsw-alias-bg-base);box-shadow:0 1px 4px rgba(0,0,0,.28);transform:translate(-50%,-50%) scale(.85);opacity:0;transition:opacity .12s ease,transform .12s ease;pointer-events:none}
.drw-rprog-track-wrap:hover .drw-rprog-thumb,.drw-rprog-track-wrap.is-dragging .drw-rprog-thumb{opacity:1;transform:translate(-50%,-50%) scale(1)}
.drw-rprog-tip{position:absolute;top:24px;transform:translateX(-50%);padding:3px 8px;border-radius:6px;background:var(--dsw-alias-bg-overlay,#14171f);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary);font-size:11px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,.22);pointer-events:none;z-index:20}
.drw-rprog-pct{flex:none;min-width:26px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:11px}
.drw-graph-hint{font-size:11px;color:var(--dsw-alias-label-secondary);padding:0 2px}
`;


/* ---- 30-store.js ---- */
    const SYNC_BASE = '/dsh-deep-read-workbench/sync';
    async function syncFetchState() {
      try {
        const res = await fetch(SYNC_BASE + '/state', { cache: 'no-store' });
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    }
    function syncPost(sub, body) {
      return fetch(SYNC_BASE + sub, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }).catch(() => {});
    }
    function syncUploadFile(id, bytes) {
      if (!bytes) return Promise.resolve();
      return fetch(SYNC_BASE + '/file?id=' + encodeURIComponent(id), {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream' },
        body: bytes,
      }).catch(() => {});
    }
    function bookScore(b) {
      const hl = Array.isArray(b && b.highlights) ? b.highlights.length : 0;
      const notes = Array.isArray(b && b.highlights) ? b.highlights.filter((h) => h && h.note && h.note.trim()).length : 0;
      const ts = (b && b.lastOpenedAt) || (b && b.addedAt) || 0;
      return hl * 1000000 + notes * 100000 + Math.floor(ts / 1000);
    }

    /** Uploaded files and reader state live in this browser's IndexedDB, synced with local disk. */
    const DB_NAME = 'deepread';
    const DB_VERSION = 2;
    const FILES = 'pdfs';
    const BOOKS = 'library';
    const LINKS = 'links';

    const openDb = memoizeAsync(() => new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error(tr('error.storage')));
        return;
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(BOOKS)) db.createObjectStore(BOOKS, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(LINKS)) db.createObjectStore(LINKS, { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error(tr('error.storage')));
      request.onblocked = () => reject(new Error(tr('error.storage') + ' (database blocked by another page)'));
    }));

    async function withStore(name, mode, run) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const transaction = db.transaction(name, mode);
        let result;
        try {
          result = run(transaction.objectStore(name));
        } catch (error) {
          reject(error);
          return;
        }
        transaction.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error || new Error('aborted'));
      });
    }

    function normalizeBook(raw) {
      const source = raw && typeof raw === 'object' ? raw : {};
      return {
        id: String(source.id || ''),
        name: String(source.name || 'Untitled'),
        size: typeof source.size === 'number' ? source.size : 0,
        addedAt: typeof source.addedAt === 'number' ? source.addedAt : Date.now(),
        kind: fileKind(source.name) || source.kind || 'text',
        title: typeof source.title === 'string' && source.title ? source.title : baseName(source.name),
        cover: typeof source.cover === 'string' ? source.cover : '',
        totalChapters: Math.max(1, Math.trunc(source.totalChapters || 1)),
        currentChapterIndex: Math.max(0, Math.trunc(source.currentChapterIndex || 0)),
        chapterTitle: typeof source.chapterTitle === 'string' ? source.chapterTitle : '',
        percent: clamp(Math.trunc(source.percent || 0), 0, 100),
        mode: source.mode === 'paged' ? 'paged' : 'scroll',
        page: Math.max(1, Math.trunc(source.page || 1)),
        scrollRatio: clamp(Number(source.scrollRatio) || 0, 0, 1),
        cfi: typeof source.cfi === 'string' ? source.cfi : null,
        fontPct: clamp(Math.trunc(source.fontPct || 100), 60, 220),
        fontFamily: normalizeFontFamily(source.fontFamily),
        zoom: source.zoom === 'fit' || source.zoom === undefined ? 'fit' : clamp(Number(source.zoom) || 1, MIN_ZOOM, MAX_ZOOM),
        highlights: Array.isArray(source.highlights) ? source.highlights.filter(Boolean) : [],
        essence: Array.isArray(source.essence) ? source.essence.filter(Boolean) : [],
        lastOpenedAt: typeof source.lastOpenedAt === 'number' ? source.lastOpenedAt : null,
      };
    }

    function blankBook(file, kind) {
      return normalizeBook({
        id: file.id, name: file.name, size: file.size, addedAt: file.addedAt, kind,
        title: baseName(file.name), totalChapters: 1,
      });
    }

    function activityOf(book) {
      return book.lastOpenedAt || book.addedAt || 0;
    }

    /** Book state shared by the picker, the library cards and the open viewer. */
    const library = {
      ...createEmitter(),
      loaded: false,
      loading: undefined,
      books: [],
      async load() {
        if (this.loaded) return this.books;
        if (this.loading) return this.loading;
        this.loading = (async () => {
          const [rows, files] = await Promise.all([
            withStore(BOOKS, 'readonly', (store) => store.getAll()),
            withStore(FILES, 'readonly', (store) => store.getAll()),
          ]);
          const byId = new Map((rows || []).map((row) => [row.id, row]));
          const next = [];
          const writes = [];
          for (const file of files || []) {
            const kind = fileKind(file.name);
            if (!kind) continue;
            let record = byId.get(file.id);
            if (!record) {
              record = blankBook(file, kind);
              writes.push(record);
            }
            byId.delete(file.id);
            next.push(normalizeBook(record));
          }
          next.sort((left, right) => activityOf(right) - activityOf(left));
          this.books = next;
          this.loaded = true;
          if (writes.length > 0) {
            await Promise.all(writes.map((book) => withStore(BOOKS, 'readwrite', (store) => store.put(book))));
          }

          // Two-way sync with shared disk library
          const remote = await syncFetchState();
          if (remote && remote.ok) {
            const fileMap = new Map((files || []).map((f) => [f.id, f]));
            const localMap = new Map(next.map((b) => [b.id, b]));
            const remoteBooks = Array.isArray(remote.books) ? remote.books : [];
            const remoteMap = new Map(remoteBooks.map((b) => [b.id, b]));

            // 1. Push newer/missing local books to disk
            for (const lb of next) {
              const rb = remoteMap.get(lb.id);
              if (!rb || !rb.hasFile || bookScore(lb) > bookScore(rb)) {
                const lf = fileMap.get(lb.id);
                if (lf && lf.bytes && (!rb || !rb.hasFile)) {
                  await syncUploadFile(lb.id, lf.bytes);
                }
                await syncPost('/upsert-book', lb);
              }
            }

            // 2. Pull newer/missing remote books from disk into IndexedDB
            for (const rb of remoteBooks) {
              if (!rb || !rb.id) continue;
              const lb = localMap.get(rb.id);
              if (!lb && rb.hasFile) {
                try {
                  const fRes = await fetch(SYNC_BASE + '/file?id=' + encodeURIComponent(rb.id), { cache: 'no-store' });
                  if (fRes.ok) {
                    const bytes = await fRes.arrayBuffer();
                    const fileRec = { id: rb.id, name: rb.name || 'book.epub', size: rb.size || bytes.byteLength, addedAt: rb.addedAt || Date.now(), bytes };
                    await withStore(FILES, 'readwrite', (store) => store.put(fileRec));
                    const norm = normalizeBook(rb);
                    await withStore(BOOKS, 'readwrite', (store) => store.put(norm));
                    next.push(norm);
                  }
                } catch {}
              } else if (lb && bookScore(rb) > bookScore(lb)) {
                const norm = normalizeBook(rb);
                await withStore(BOOKS, 'readwrite', (store) => store.put(norm));
                const idx = next.findIndex((x) => x.id === norm.id);
                if (idx >= 0) next[idx] = norm;
              }
            }
            next.sort((left, right) => activityOf(right) - activityOf(left));
            this.books = next;
          }

          this.emit();
          return this.books;
        })().finally(() => { this.loading = undefined; });
        return this.loading;
      },
      async syncRemote() {
        this.loaded = false;
        return this.load();
      },
      get(id) {
        return this.books.find((book) => book.id === id);
      },
      sorted() {
        return this.books.slice().sort((left, right) => activityOf(right) - activityOf(left));
      },
      /** Update memory immediately and persist on a short debounce; progress emits stay cheap. */
      patch(id, partial, options) {
        const index = this.books.findIndex((book) => book.id === id);
        if (index < 0) return undefined;
        const next = normalizeBook({ ...this.books[index], ...partial });
        this.books[index] = next;
        this.emit();
        scheduleWrite(next, options && options.immediate);
        return next;
      },
      async add(file) {
        const kind = fileKind(file.name);
        if (!kind) throw new Error(tr('error.open'));
        const bytes = await file.arrayBuffer();
        const id = newId();
        const addedAt = Date.now();
        await withStore(FILES, 'readwrite', (store) => store.put({ id, name: file.name, size: file.size, addedAt, bytes }));
        const record = blankBook({ id, name: file.name, size: file.size, addedAt }, kind);
        this.books.unshift(record);
        this.emit();
        await withStore(BOOKS, 'readwrite', (store) => store.put(record));
        syncUploadFile(id, bytes).then(() => syncPost('/upsert-book', record));
        return record;
      },
      async bytes(id) {
        const row = await withStore(FILES, 'readonly', (store) => store.get(id));
        if (row && row.bytes) return row.bytes;
        try {
          const res = await fetch(SYNC_BASE + '/file?id=' + encodeURIComponent(id), { cache: 'no-store' });
          if (res.ok) {
            const bytes = await res.arrayBuffer();
            const book = this.get(id);
            const rec = { id, name: (book && book.name) || 'book', size: bytes.byteLength, addedAt: (book && book.addedAt) || Date.now(), bytes };
            withStore(FILES, 'readwrite', (store) => store.put(rec)).catch(() => {});
            return bytes;
          }
        } catch {}
        return undefined;
      },
      async remove(id) {
        this.books = this.books.filter((book) => book.id !== id);
        this.emit();
        await withStore(FILES, 'readwrite', (store) => store.delete(id));
        await withStore(BOOKS, 'readwrite', (store) => store.delete(id));
        await links.load().catch(() => {});
        await links.removeForBook(id);
        syncPost('/remove-book', { id });
      },
      async clear() {
        this.books = [];
        this.emit();
        await withStore(FILES, 'readwrite', (store) => store.clear());
        await withStore(BOOKS, 'readwrite', (store) => store.clear());
        await links.load().catch(() => {});
        await links.clear();
      },
    };

    const pendingWrites = new Map();
    let writeTimer = 0;
    function scheduleWrite(book, immediate) {
      pendingWrites.set(book.id, book);
      if (immediate) {
        flushWrites();
        return;
      }
      clearTimeout(writeTimer);
      writeTimer = setTimeout(flushWrites, 350);
    }
    function flushWrites() {
      clearTimeout(writeTimer);
      writeTimer = 0;
      const pending = [...pendingWrites.values()];
      pendingWrites.clear();
      for (const book of pending) {
        withStore(BOOKS, 'readwrite', (store) => store.put(book)).catch((error) => {
          console.error('deepread: cannot save book state', error);
        });
        syncPost('/upsert-book', book);
      }
    }
    window.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushWrites(); });
    window.addEventListener('beforeunload', flushWrites);

    /** Cross-book links between two saved highlights, stored independently of either book record. */
    const links = {
      ...createEmitter(),
      loaded: false,
      loading: undefined,
      items: [],
      async load() {
        if (this.loaded) return this.items;
        if (this.loading) return this.loading;
        this.loading = (async () => {
          const rows = await withStore(LINKS, 'readonly', (store) => store.getAll());
          const local = (rows || []).filter(Boolean);
          const byId = new Map(local.map((l) => [l.id, l]));
          const remote = await syncFetchState();
          if (remote && remote.ok && Array.isArray(remote.links)) {
            for (const rl of remote.links) {
              if (rl && rl.id && !byId.has(rl.id)) {
                byId.set(rl.id, rl);
                await withStore(LINKS, 'readwrite', (store) => store.put(rl));
              }
            }
            const remoteIds = new Set(remote.links.map((l) => l && l.id));
            for (const ll of local) {
              if (ll && ll.id && !remoteIds.has(ll.id)) {
                syncPost('/upsert-link', ll);
              }
            }
          }
          this.items = [...byId.values()];
          this.loaded = true;
          this.emit();
          return this.items;
        })().finally(() => { this.loading = undefined; });
        return this.loading;
      },
      forBook(bookId) {
        return this.items.filter((link) => link.fromBookId === bookId || link.toBookId === bookId);
      },
      async add(from, to, reason) {
        const exists = this.items.find((link) =>
          (link.fromBookId === from.bookId && link.fromHighlightId === from.highlightId
            && link.toBookId === to.bookId && link.toHighlightId === to.highlightId)
          || (link.fromBookId === to.bookId && link.fromHighlightId === to.highlightId
            && link.toBookId === from.bookId && link.toHighlightId === from.highlightId));
        if (exists) return exists;
        const record = {
          id: newId(),
          fromBookId: from.bookId,
          fromHighlightId: from.highlightId,
          toBookId: to.bookId,
          toHighlightId: to.highlightId,
          reason: reason || '',
          createdAt: Date.now(),
        };
        this.items.push(record);
        this.emit();
        await withStore(LINKS, 'readwrite', (store) => store.put(record));
        syncPost('/upsert-link', record);
        return record;
      },
      async remove(id) {
        this.items = this.items.filter((link) => link.id !== id);
        this.emit();
        await withStore(LINKS, 'readwrite', (store) => store.delete(id));
        syncPost('/remove-link', { id });
      },
      async removeForBook(bookId) {
        const doomed = this.items.filter((link) => link.fromBookId === bookId || link.toBookId === bookId);
        if (doomed.length === 0) return;
        this.items = this.items.filter((link) => !doomed.includes(link));
        this.emit();
        for (const link of doomed) await withStore(LINKS, 'readwrite', (store) => store.delete(link.id));
      },
      async clear() {
        this.items = [];
        this.emit();
        await withStore(LINKS, 'readwrite', (store) => store.clear());
      },
    };

    function findHighlight(bookId, highlightId) {
      const book = library.get(bookId);
      return book ? book.highlights.find((highlight) => highlight.id === highlightId) : undefined;
    }

    function highlightCount(book) {
      return book ? book.highlights.length : 0;
    }
    function noteCount(book) {
      return book ? book.highlights.filter((highlight) => highlight.note && highlight.note.trim()).length : 0;
    }

    /** Chinese bigrams plus latin words; a cheap local "thematic resonance" signal, no model call. */
    const STOP_WORDS = new Set([
      'the', 'and', 'for', 'that', 'this', 'with', 'from', 'are', 'was', 'were', 'have', 'has', 'had',
      'not', 'but', 'you', 'your', 'they', 'them', 'their', 'what', 'when', 'where', 'which', 'who',
      'will', 'would', 'could', 'should', 'about', 'into', 'than', 'then', 'there', 'here', 'been',
      'being', 'because', 'while', 'also', 'just', 'more', 'most', 'some', 'such', 'only', 'very',
    ]);
    const STOP_BIGRAMS = new Set([
      '我们', '你们', '他们', '这个', '那个', '一个', '一种', '一些', '这些', '那些', '自己',
      '可以', '因为', '所以', '如果', '但是', '没有', '就是', '不是', '什么', '时候', '已经',
      '还是', '这样', '那样', '以及', '并且', '而且', '不过', '然后', '其实', '只是', '一样',
      '这种', '那种', '起来', '出来', '下来', '进行', '认为', '觉得', '知道', '看到', '听到',
    ]);
    function tokensOf(text) {
      const value = String(text || '').toLowerCase();
      const tokens = new Set();
      for (const word of value.match(/[a-z][a-z0-9'-]{2,}/g) || []) {
        if (!STOP_WORDS.has(word)) tokens.add(word);
      }
      for (const run of value.match(/[\u3400-\u9fff]+/g) || []) {
        for (let index = 0; index < run.length - 1; index += 1) {
          const bigram = run.slice(index, index + 2);
          if (!STOP_BIGRAMS.has(bigram)) tokens.add(bigram);
        }
      }
      return tokens;
    }
    function resonance(left, right) {
      const a = tokensOf(left);
      const b = tokensOf(right);
      if (a.size === 0 || b.size === 0) return { score: 0, shared: [] };
      const shared = [];
      for (const token of a) if (b.has(token)) shared.push(token);
      const score = shared.length / Math.sqrt(a.size * b.size);
      shared.sort((x, y) => y.length - x.length);
      return { score, shared };
    }

    /** Ranked highlights in other books whose text or note resonates with this one. */
    function suggestLinks(book, highlight, limit) {
      if (!book || !highlight) return [];
      const query = `${highlight.text || ''} ${highlight.note || ''}`.trim();
      if (query.length < 6) return [];
      const existing = new Set();
      for (const link of links.items) {
        if (link.fromHighlightId === highlight.id) existing.add(`${link.toBookId}:${link.toHighlightId}`);
        if (link.toHighlightId === highlight.id) existing.add(`${link.fromBookId}:${link.fromHighlightId}`);
      }
      const ranked = [];
      for (const other of library.books) {
        if (other.id === book.id) continue;
        for (const candidate of other.highlights) {
          const text = `${candidate.text || ''} ${candidate.note || ''}`.trim();
          if (text.length < 6) continue;
          if (existing.has(`${other.id}:${candidate.id}`)) continue;
          const result = resonance(query, text);
          if (result.shared.length < 2 || result.score < 0.12) continue;
          ranked.push({ book: other, highlight: candidate, score: result.score, shared: result.shared });
        }
      }
      ranked.sort((left, right) => right.score - left.score || right.shared.length - left.shared.length);
      return ranked.slice(0, limit || 4);
    }

    function highlightTone(highlight) {
      return (COLORS[highlight.color] || COLORS.amber);
    }
    function chapterLabel(highlight) {
      if (highlight.kind === 'pdf' || highlight.kind === 'sheet') return tr('notes.page', { n: highlight.chapterIndex + 1 });
      if (highlight.chapterTitle && String(highlight.chapterTitle).trim()) return String(highlight.chapterTitle).trim();
      return tr('notes.chapter', { n: highlight.chapterIndex + 1 });
    }
    function whereOfBook(book) {
      if (!book) return '';
      if (book.kind === 'pdf') return tr('book.page', { page: book.page, total: book.totalChapters });
      if (book.kind === 'epub') return tr('book.progress', { current: book.currentChapterIndex + 1, total: book.totalChapters });
      return tr('book.percent', { percent: book.percent });
    }

/* ---- 40-runtime.js ---- */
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

/* ---- 45-music.js ---- */
    const MUSIC_API = '/dsh-deep-read-workbench/music';
    const MUSIC_PREF_KEY = 'deepread.ncm.v1';

    const musicStore = (() => {
      let prefs = { playlistId: '', shuffle: false };
      try {
        const saved = JSON.parse(localStorage.getItem(MUSIC_PREF_KEY) || '{}');
        if (saved && typeof saved === 'object') {
          prefs = { playlistId: String(saved.playlistId || ''), shuffle: !!saved.shuffle };
        }
      } catch (e) { /* ignore */ }

      const state = {
        inited: false,
        loggedIn: false,
        nickname: '',
        avatarUrl: '',
        playlists: [],
        activePlaylistId: prefs.playlistId,
        tracks: [],
        browsingPlaylistId: prefs.playlistId,
        browsingTracks: [],
        currentIndex: -1,
        playing: false,
        shuffle: prefs.shuffle,
        loading: false,
        error: '',
        popoverOpen: false,
        view: 'playlists',
        qrImg: '',
        qrKey: '',
        qrStatus: '',
      };

      const listeners = new Set();
      let audio = null;
      let qrTimer = 0;

      const emit = () => {
        for (const fn of listeners) {
          try { fn(); } catch (e) { /* ignore */ }
        }
      };

      const savePrefs = () => {
        try {
          localStorage.setItem(MUSIC_PREF_KEY, JSON.stringify({
            playlistId: state.activePlaylistId,
            shuffle: state.shuffle,
          }));
        } catch (e) { /* ignore */ }
      };

      const ensureAudio = () => {
        if (audio || typeof Audio === 'undefined') return audio;
        audio = new Audio();
        audio.preload = 'none';
        audio.addEventListener('play', () => { state.playing = true; emit(); });
        audio.addEventListener('pause', () => { state.playing = false; emit(); });
        audio.addEventListener('ended', () => { nextTrack(); });
        audio.addEventListener('error', () => {
          state.playing = false;
          state.error = '当前歌曲无法播放，已自动跳过';
          emit();
          if (state.tracks.length > 1) setTimeout(() => nextTrack(), 600);
        });
        return audio;
      };

      async function apiGet(path) {
        const res = await fetch(MUSIC_API + path, { credentials: 'same-origin' });
        return res.json();
      }

      async function init() {
        if (state.inited) return;
        state.inited = true;
        try {
          const st = await apiGet('/status');
          if (st && st.ok && st.loggedIn) {
            state.loggedIn = true;
            state.nickname = st.nickname || '网易云用户';
            state.avatarUrl = st.avatarUrl || '';
            emit();
            await loadPlaylists();
          }
        } catch (e) { /* server unavailable */ }
      }

      async function loadPlaylists() {
        state.loading = true;
        state.error = '';
        emit();
        try {
          const data = await apiGet('/playlists');
          if (data && data.ok && Array.isArray(data.playlists)) {
            state.playlists = data.playlists;
            const target = state.playlists.find((p) => String(p.id) === String(state.activePlaylistId)) || state.playlists[0];
            if (target) await selectPlaylist(target.id, false);
          } else {
            state.error = (data && data.error) || '加载歌单失败';
          }
        } catch (e) {
          state.error = '加载歌单失败';
        } finally {
          state.loading = false;
          emit();
        }
      }

      async function selectPlaylist(playlistId, autoPlay, openTracks) {
        state.activePlaylistId = String(playlistId || '');
        state.browsingPlaylistId = state.activePlaylistId;
        if (openTracks) state.view = 'tracks';
        savePrefs();
        state.loading = true;
        state.error = '';
        emit();
        try {
          const data = await apiGet('/tracks?id=' + encodeURIComponent(state.activePlaylistId));
          if (data && data.ok && Array.isArray(data.tracks)) {
            state.tracks = data.tracks;
            state.browsingTracks = data.tracks;
            state.currentIndex = data.tracks.length > 0 ? 0 : -1;
            if (autoPlay && state.tracks.length > 0) {
              const startIdx = state.shuffle ? Math.floor(Math.random() * state.tracks.length) : 0;
              await playIndex(startIdx);
            }
          } else {
            state.error = (data && data.error) || '加载歌曲失败';
          }
        } catch (e) {
          state.error = '加载歌曲失败';
        } finally {
          state.loading = false;
          emit();
        }
      }

      async function browsePlaylist(playlistId) {
        const pid = String(playlistId || '');
        state.browsingPlaylistId = pid;
        state.view = 'tracks';
        state.error = '';
        if (pid === String(state.activePlaylistId) && state.tracks.length > 0) {
          state.browsingTracks = state.tracks;
          emit();
          return;
        }
        state.browsingTracks = [];
        state.loading = true;
        emit();
        try {
          const data = await apiGet('/tracks?id=' + encodeURIComponent(pid));
          if (data && data.ok && Array.isArray(data.tracks)) {
            if (state.browsingPlaylistId === pid) state.browsingTracks = data.tracks;
          } else {
            state.error = (data && data.error) || '加载歌曲失败';
          }
        } catch (e) {
          state.error = '加载歌曲失败';
        } finally {
          state.loading = false;
          emit();
        }
      }

      function setView(view) {
        if (view === 'tracks') {
          state.browsingPlaylistId = state.activePlaylistId;
          state.browsingTracks = state.tracks;
          state.view = 'tracks';
        } else {
          state.view = 'playlists';
        }
        emit();
      }

      async function playBrowsingIndex(index) {
        if (index < 0 || index >= state.browsingTracks.length) return;
        if (String(state.browsingPlaylistId) !== String(state.activePlaylistId) || state.tracks !== state.browsingTracks) {
          state.activePlaylistId = String(state.browsingPlaylistId || '');
          state.tracks = state.browsingTracks;
          savePrefs();
        }
        await playIndex(index);
      }

      async function playIndex(index) {
        if (index < 0 || index >= state.tracks.length) return;
        state.currentIndex = index;
        state.error = '';
        emit();
        const track = state.tracks[index];
        const player = ensureAudio();
        if (!player || !track) return;
        try {
          const data = await apiGet('/song-url?id=' + encodeURIComponent(track.id));
          if (data && data.ok && data.url) {
            player.src = data.url;
            await player.play().catch(() => {});
          } else {
            state.error = '无法获取播放地址（可能无版权或需黑胶会员）';
            emit();
          }
        } catch (e) {
          state.error = '播放失败';
          emit();
        }
      }

      function togglePlay() {
        const player = ensureAudio();
        if (!player) return;
        if (state.playing) {
          player.pause();
        } else if (player.src) {
          player.play().catch(() => {});
        } else if (state.tracks.length > 0) {
          playIndex(state.currentIndex >= 0 ? state.currentIndex : 0);
        }
      }

      function nextTrack() {
        if (state.tracks.length === 0) return;
        let next = 0;
        if (state.shuffle && state.tracks.length > 1) {
          do { next = Math.floor(Math.random() * state.tracks.length); } while (next === state.currentIndex);
        } else {
          next = (state.currentIndex + 1) % state.tracks.length;
        }
        playIndex(next);
      }

      function prevTrack() {
        if (state.tracks.length === 0) return;
        const prev = (state.currentIndex - 1 + state.tracks.length) % state.tracks.length;
        playIndex(prev);
      }

      function toggleShuffle() {
        state.shuffle = !state.shuffle;
        savePrefs();
        emit();
      }

      function stopQrPoll() {
        if (qrTimer) { clearInterval(qrTimer); qrTimer = 0; }
      }

      async function startQrLogin() {
        stopQrPoll();
        state.qrImg = '';
        state.qrStatus = '正在生成二维码…';
        state.error = '';
        emit();
        try {
          const res = await apiGet('/qr/init');
          if (!res || !res.ok || !res.unikey) {
            state.qrStatus = '获取二维码失败';
            emit();
            return;
          }
          state.qrKey = res.unikey;
          state.qrImg = res.qrimg || '';
          state.qrStatus = '请用网易云音乐 App 扫码登录';
          emit();
          qrTimer = setInterval(async () => {
            if (!state.popoverOpen || state.loggedIn) { stopQrPoll(); return; }
            try {
              const chk = await apiGet('/qr/check?key=' + encodeURIComponent(state.qrKey));
              if (!chk || !chk.ok) return;
              if (chk.code === 800) {
                state.qrStatus = '二维码已过期，请点击刷新';
                stopQrPoll();
                emit();
              } else if (chk.code === 802) {
                state.qrStatus = '已扫码，请在手机上确认登录';
                emit();
              } else if (chk.code === 803) {
                stopQrPoll();
                state.loggedIn = true;
                state.nickname = chk.nickname || '网易云用户';
                state.avatarUrl = chk.avatarUrl || '';
                state.qrImg = '';
                state.qrStatus = '';
                emit();
                await loadPlaylists();
              }
            } catch (e) { /* retry next tick */ }
          }, 2000);
        } catch (e) {
          state.qrStatus = '二维码服务暂不可用';
          emit();
        }
      }

      async function logout() {
        stopQrPoll();
        if (audio) { try { audio.pause(); audio.src = ''; } catch (e) {} }
        state.loggedIn = false;
        state.nickname = '';
        state.playlists = [];
        state.tracks = [];
        state.browsingTracks = [];
        state.currentIndex = -1;
        state.playing = false;
        try { await fetch(MUSIC_API + '/logout', { method: 'POST', credentials: 'same-origin' }); } catch (e) {}
        emit();
        startQrLogin();
      }

      function setPopoverOpen(open) {
        state.popoverOpen = !!open;
        emit();
        if (state.popoverOpen) {
          init().then(() => {
            if (!state.loggedIn && !state.qrImg) startQrLogin();
          });
        } else {
          stopQrPoll();
        }
      }

      return {
        getState: () => state,
        subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
        init, loadPlaylists, selectPlaylist, browsePlaylist, setView, playIndex, playBrowsingIndex, togglePlay, nextTrack, prevTrack, toggleShuffle, startQrLogin, logout, setPopoverOpen,
      };
    })();

    function useMusicState() {
      const [, bump] = useState(0);
      useEffect(() => {
        musicStore.init();
        return musicStore.subscribe(() => bump((v) => v + 1));
      }, []);
      return musicStore.getState();
    }

    function MusicPill(props) {
      const st = useMusicState();
      const track = st.currentIndex >= 0 ? st.tracks[st.currentIndex] : null;
      const label = track ? track.name : (st.loggedIn ? '歌单' : '网易云');
      return h('div', { className: 'drw-music-pill-wrap' }, [
        h('button', {
          key: 'btn',
          type: 'button',
          className: 'drw-music-pill' + (st.playing ? ' is-playing' : '') + (props && props.compact ? ' is-compact' : ''),
          title: track ? track.name + (track.artist ? ' - ' + track.artist : '') : '网易云私人歌单',
          onClick: (event) => {
            event.stopPropagation();
            musicStore.setPopoverOpen(!st.popoverOpen);
          },
        }, [
          h('span', { key: 'note', className: 'drw-music-note' }, st.playing ? '♫' : '♪'),
          h('span', { key: 'txt', className: 'drw-music-label' }, label),
        ]),
        st.playing && h('button', {
          key: 'pp',
          type: 'button',
          className: 'drw-music-quick',
          title: '暂停 / 播放',
          onClick: (event) => { event.stopPropagation(); musicStore.togglePlay(); },
        }, '❚❚'),
      ]);
    }

    function MusicPopover() {
      const st = useMusicState();
      useEffect(() => {
        if (!st.popoverOpen) return undefined;
        const onKey = (event) => { if (event.key === 'Escape') musicStore.setPopoverOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [st.popoverOpen]);
      if (!st.popoverOpen) return null;

      const track = st.currentIndex >= 0 ? st.tracks[st.currentIndex] : null;
      const activePlaylist = st.playlists.find((p) => String(p.id) === String(st.activePlaylistId));
      const browsingPlaylist = st.playlists.find((p) => String(p.id) === String(st.browsingPlaylistId)) || activePlaylist;
      const isViewingActive = String(st.browsingPlaylistId) === String(st.activePlaylistId);

      return h('div', {
        className: 'drw-music-popover',
        role: 'dialog',
        'aria-label': '网易云音乐歌单',
        onClick: (event) => event.stopPropagation(),
      }, !st.loggedIn ? [
        h('div', { key: 'head', className: 'drw-music-pop-head' }, [
          h('strong', { key: 't' }, '连接网易云私人歌单'),
          h('button', { key: 'x', type: 'button', className: 'drw-music-close', onClick: () => musicStore.setPopoverOpen(false) }, '✕'),
        ]),
        h('div', { key: 'qr', className: 'drw-music-qr' }, [
          st.qrImg ? h('img', { key: 'img', src: st.qrImg, alt: '网易云扫码登录' }) : h('div', { key: 'wait', className: 'drw-music-qr-wait' }, '…'),
          h('p', { key: 'msg' }, st.qrStatus || '请用网易云音乐 App 扫码'),
          h('button', { key: 'ref', type: 'button', className: 'drw-btn', onClick: () => musicStore.startQrLogin() }, '刷新二维码'),
        ]),
      ] : [
        h('div', { key: 'np', className: 'drw-music-np' }, [
          track && track.cover
            ? h('img', { key: 'cov', className: 'drw-music-cov', src: track.cover, alt: track.name })
            : h('div', { key: 'cov', className: 'drw-music-cov is-empty' }, '♪'),
          h('div', { key: 'meta', className: 'drw-music-meta' }, [
            h('div', { key: 'n', className: 'drw-music-name' }, track ? track.name : '未选择歌曲'),
            h('div', { key: 'a', className: 'drw-music-artist' }, [track && track.artist, activePlaylist && activePlaylist.name].filter(Boolean).join(' · ') || '点击下方歌单开始播放'),
            h('div', { key: 'ctrls', className: 'drw-music-ctrls' }, [
              h('button', { key: 'sh', type: 'button', className: st.shuffle ? 'is-on' : '', title: st.shuffle ? '随机播放中' : '顺序播放', onClick: () => musicStore.toggleShuffle() }, '⇄'),
              h('button', { key: 'pr', type: 'button', title: '上一首', onClick: () => musicStore.prevTrack() }, '⏮'),
              h('button', { key: 'pl', type: 'button', className: 'is-play', title: st.playing ? '暂停' : '播放', onClick: () => musicStore.togglePlay() }, st.playing ? '❚❚' : '▶'),
              h('button', { key: 'nx', type: 'button', title: '下一首', onClick: () => musicStore.nextTrack() }, '⏭'),
              h('button', { key: 'x', type: 'button', className: 'drw-music-close', style: { marginLeft: 'auto' }, onClick: () => musicStore.setPopoverOpen(false) }, '✕'),
            ]),
          ]),
        ]),
        st.error && h('div', { key: 'err', className: 'drw-music-err' }, st.error),
        h('div', { key: 'phead', className: 'drw-music-phead' }, st.view === 'tracks' ? [
          h('button', { key: 'back', type: 'button', className: 'drw-music-back', onClick: () => musicStore.setView('playlists') }, '← 全部歌单'),
          h('span', { key: 't', className: 'drw-music-ptitle' }, (browsingPlaylist && browsingPlaylist.name) || '歌曲列表'),
          h('span', { key: 'm' }, st.loading ? '加载中…' : (st.browsingTracks.length + ' 首')),
        ] : [
          h('span', { key: 't' }, '我的私人歌单 (' + st.playlists.length + ')'),
          st.tracks.length > 0 && h('button', { key: 'cur', type: 'button', className: 'drw-music-back', onClick: () => musicStore.setView('tracks') }, '当前歌曲 (' + st.tracks.length + ') →'),
        ]),
        st.view === 'tracks'
          ? h('div', { key: 'tlist', className: 'drw-music-plist' }, st.browsingTracks.map((item, idx) => h('button', {
            key: item.id + ':' + idx,
            type: 'button',
            className: 'drw-music-plitem' + (isViewingActive && idx === st.currentIndex ? ' is-active' : ''),
            onClick: () => musicStore.playBrowsingIndex(idx),
          }, [
            h('span', { key: 'idx', className: 'drw-music-tidx' }, isViewingActive && idx === st.currentIndex && st.playing ? '♫' : String(idx + 1)),
            h('span', { key: 'info', className: 'drw-music-plinfo' }, [
              h('strong', { key: 'n' }, item.name),
              h('span', { key: 'a' }, item.artist || item.album || '未知歌手'),
            ]),
          ])))
          : h('div', { key: 'plist', className: 'drw-music-plist' }, st.playlists.map((pl) => h('button', {
            key: pl.id,
            type: 'button',
            className: 'drw-music-plitem' + (String(pl.id) === String(st.activePlaylistId) ? ' is-active' : ''),
            onClick: () => musicStore.browsePlaylist(pl.id),
          }, [
            pl.coverImgUrl ? h('img', { key: 'c', src: pl.coverImgUrl, alt: pl.name }) : h('span', { key: 'c', className: 'drw-music-plph' }, '♪'),
            h('span', { key: 'info', className: 'drw-music-plinfo' }, [
              h('strong', { key: 'n' }, pl.name),
              h('span', { key: 'cnt' }, pl.trackCount + ' 首' + (String(pl.id) === String(st.activePlaylistId) && st.playing ? ' · 播放中' : '')),
            ]),
          ]))),
        h('div', { key: 'foot', className: 'drw-music-foot' }, [
          h('span', { key: 'u' }, '已登录：' + st.nickname),
          h('button', { key: 'out', type: 'button', onClick: () => musicStore.logout() }, '切换账号'),
        ]),
      ]);
    }

/* ---- 50-common.js ---- */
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
        if (book.kind === 'pdf') return `${book.page || 1}/${total} 页`;
        if (book.kind === 'epub') return book.chapterTitle || `第 ${Math.min(total, (book.currentChapterIndex || 0) + 1)} 章`;
        return '';
      })();

      const previewLabel = (ratio) => {
        if (book.kind === 'pdf') {
          const p = clamp(Math.round(1 + ratio * Math.max(0, total - 1)), 1, total);
          return `跳至 第 ${p} / ${total} 页`;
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
        whereText && h('span', { key: 'w', className: 'drw-rprog-where', title: whereText }, whereText),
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
          (state.phase === 'ready' && ready && book && book.kind !== 'sheet' && book.kind !== 'table')
            ? h(ReadingProgressBar, { key: 'rprog', book })
            : ((status || (book && book.percent !== undefined)) && h('span', { key: 'st', className: 'drw-status' }, status || (book.percent + '%'))),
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

/* ---- 60-pdf.js ---- */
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

/* ---- 70-epub.js ---- */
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

/* ---- 75-graph.js ---- */
    const GRAPH_COLORS = {
      rose: '#f472b6',
      sky: '#38bdf8',
      emerald: '#34d399',
      amber: '#fbbf24',
    };

    const PRESET_THEME_IDS = new Set(['doubts', 'notes', 'quotes']);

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

    function dayKeyOf(ts) {
      const n = Number(ts);
      if (!Number.isFinite(n) || n <= 0) return '';
      const d = new Date(n);
      if (Number.isNaN(d.getTime())) return '';
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }

    function shortDateOf(ts) {
      const k = typeof ts === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(ts) ? ts : dayKeyOf(ts);
      return k ? k.slice(5).replace('-', '/') : '';
    }

    function cleanBookShortTitle(raw) {
      const base = String(raw || '未命名').replace(/\.[^.]+$/, '').trim();
      return base.split(/[（(]/)[0].trim() || base;
    }

    function ThemeGraph(props) {
      const { themes = [], books = [], resolvedLinks = [], onOpenHighlight } = props;
      const hostRef = useRef(null);
      const fgRef = useRef(null);
      const stateRef = useRef({ hoverId: '', selectedId: '', neighborMap: new Map(), zoom: 1 });

      const [showPlain, setShowPlain] = useState(false); // hide plain un-noted quotes by default
      const [doubtsOnly, setDoubtsOnly] = useState(false);
      const [localOnly, setLocalOnly] = useState(false);
      const [fullscreen, setFullscreen] = useState(false);
      const [search, setSearch] = useState('');
      const [selectedNode, setSelectedNode] = useState(null);
      const [hoveredNode, setHoveredNode] = useState(null);
      const [loadErr, setLoadErr] = useState('');
      const [engineReady, setEngineReady] = useState(false);
      const [timeIdx, setTimeIdx] = useState(-1); // -1 = all dates (latest)
      const [playing, setPlaying] = useState(false);

      // Collect sorted unique dates across all highlights for time-scrubber playback
      const timeSteps = useMemo(() => {
        const set = new Set();
        (Array.isArray(books) ? books : []).forEach((b) => {
          (Array.isArray(b && b.highlights) ? b.highlights : []).forEach((h) => {
            const k = dayKeyOf(h && h.createdAt);
            if (k) set.add(k);
          });
        });
        return [...set].sort();
      }, [books]);

      const activeCutoff = (timeIdx >= 0 && timeIdx < timeSteps.length) ? timeSteps[timeIdx] : '';

      useEffect(() => {
        if (!playing || timeSteps.length <= 1) return undefined;
        const timer = setInterval(() => {
          setTimeIdx((prev) => {
            const next = prev < 0 ? 0 : prev + 1;
            if (next >= timeSteps.length - 1) {
              setPlaying(false);
              return timeSteps.length - 1;
            }
            return next;
          });
        }, 1500);
        return () => clearInterval(timer);
      }, [playing, timeSteps.length]);

      // Build clean, high-signal graph: Books + Meaningful Highlights (notes/doubts/links) + real AI Themes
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

        // Collect linked highlight IDs so explicit cross-book links always appear
        const linkedHlIds = new Set();
        (Array.isArray(resolvedLinks) ? resolvedLinks : []).forEach((row) => {
          linkedHlIds.add(`${row.fromBook.id}::${row.fromHighlight.id}`);
          linkedHlIds.add(`${row.toBook.id}::${row.toHighlight.id}`);
        });

        // Index AI insights/answers from themes payload if present
        const answerMap = new Map();
        (Array.isArray(themes) ? themes : []).forEach((th) => {
          (th.items || []).forEach((it) => {
            if (it && it.bookId && it.highlightId && it.answer) {
              answerMap.set(`${it.bookId}::${it.highlightId}`, it.answer);
            }
          });
        });

        // 1. Add Books & Meaningful Highlights directly from library books
        (Array.isArray(books) ? books : []).forEach((b) => {
          if (!b || !b.id) return;
          const bookTitle = cleanBookShortTitle(b.title || b.name);
          const rawHighlights = Array.isArray(b.highlights) ? b.highlights : [];
          const bookHighlights = activeCutoff
            ? rawHighlights.filter((h) => {
              const dk = dayKeyOf(h && h.createdAt);
              return !dk || dk <= activeCutoff;
            })
            : rawHighlights;
          if (bookHighlights.length === 0) return;
          const kept = bookHighlights.filter((h) => {
            if (!h || !h.id) return false;
            const hasNote = Boolean(h.note && String(h.note).trim());
            const isDoubt = h.color === 'sky' || /[？?]/.test(h.note || '');
            const isLinked = linkedHlIds.has(`${b.id}::${h.id}`);
            if (doubtsOnly) return isDoubt;
            if (showPlain) return true;
            return hasNote || isDoubt || isLinked;
          });

          const bookNodeId = 'book:' + b.id;
          const shortTitle = bookTitle.length > 12 ? bookTitle.slice(0, 12) + '…' : bookTitle;
          const bookIsNew = Boolean(activeCutoff && bookHighlights.every((h) => dayKeyOf(h && h.createdAt) === activeCutoff));
          addNode({
            id: bookNodeId,
            kind: 'book',
            label: shortTitle,
            fullTitle: bookTitle,
            r: Math.min(13, 8 + Math.sqrt(Math.max(1, kept.length || bookHighlights.length)) * 0.8),
            bookId: b.id,
            isNewOnDay: bookIsNew,
            items: [],
          });
          const bookNode = nodeMap.get(bookNodeId);

          kept.forEach((h) => {
            const hlKey = `${b.id}::${h.id}`;
            const hlNodeId = 'hl:' + hlKey;
            const hasNote = Boolean(h.note && String(h.note).trim());
            const answer = answerMap.get(hlKey) || '';
            const dayKey = dayKeyOf(h.createdAt);
            const itemData = {
              bookId: b.id,
              bookTitle,
              highlightId: h.id,
              color: h.color || 'amber',
              text: h.text || '',
              note: h.note || '',
              answer,
              chapterTitle: h.chapterTitle || '',
              createdAt: h.createdAt || 0,
              dayKey,
            };
            bookNode.items.push(itemData);

            addNode({
              id: hlNodeId,
              kind: 'highlight',
              label: String(h.note || h.text || '').replace(/\s+/g, ' ').slice(0, 20),
              r: hasNote ? 5.5 : 4.2,
              color: GRAPH_COLORS[h.color] || GRAPH_COLORS.amber,
              hasNote,
              hasAi: Boolean(answer),
              isNewOnDay: Boolean(activeCutoff && dayKey === activeCutoff),
              data: itemData,
            });

            links.push({
              source: bookNodeId,
              target: hlNodeId,
              kind: 'book',
              curvature: 0.08,
            });
            addNeighbor(bookNodeId, hlNodeId);
          });
        });

        // 2. Attach viewpoint clusters (connect to kept highlights, and directly to books whose highlights participate)
        const realThemes = (Array.isArray(themes) ? themes : []).filter((th) => th && !PRESET_THEME_IDS.has(th.id));
        realThemes.forEach((th) => {
          const matchedNodes = [];
          const matchedBookIds = new Set();
          (th.items || []).forEach((it) => {
            if (!it || !it.bookId || !it.highlightId) return;
            const hlId = `hl:${it.bookId}::${it.highlightId}`;
            const existing = nodeMap.get(hlId);
            if (existing) matchedNodes.push(existing);
            else if (nodeMap.has('book:' + it.bookId)) matchedBookIds.add('book:' + it.bookId);
          });
          if (matchedNodes.length === 0 && matchedBookIds.size === 0) return;
          const themeNodeId = 'theme:' + (th.id || th.title);
          const rawTitle = th.title || '观点';
          const visibleThemeItems = activeCutoff
            ? (th.items || []).filter((it) => { const dk = dayKeyOf(it && it.createdAt); return !dk || dk <= activeCutoff; })
            : (th.items || []);
          const themeIsNew = Boolean(activeCutoff && visibleThemeItems.length > 0 && visibleThemeItems.every((it) => dayKeyOf(it && it.createdAt) === activeCutoff));
          addNode({
            id: themeNodeId,
            kind: 'theme',
            label: rawTitle.length > 11 ? rawTitle.slice(0, 11) + '…' : rawTitle,
            fullTitle: rawTitle,
            r: Math.min(14, 9 + Math.sqrt(Math.max(1, matchedNodes.length)) * 0.9),
            data: th,
            isNewOnDay: themeIsNew,
            count: visibleThemeItems.length || (th.items || []).length,
          });
          matchedNodes.forEach((hn) => {
            links.push({
              source: themeNodeId,
              target: hn.id,
              kind: 'theme',
              curvature: 0.14,
            });
            addNeighbor(themeNodeId, hn.id);
          });
          matchedBookIds.forEach((bNodeId) => {
            links.push({
              source: themeNodeId,
              target: bNodeId,
              kind: 'theme',
              curvature: 0.12,
            });
            addNeighbor(themeNodeId, bNodeId);
          });
        });

        // 3. Explicit cross-book / thought links
        (Array.isArray(resolvedLinks) ? resolvedLinks : []).forEach((row) => {
          const aId = 'hl:' + row.fromBook.id + '::' + row.fromHighlight.id;
          const bId = 'hl:' + row.toBook.id + '::' + row.toHighlight.id;
          if (nodeMap.has(aId) && nodeMap.has(bId)) {
            links.push({
              source: aId,
              target: bId,
              kind: 'link',
              relation: (row.link && row.link.relation) || '思想关联',
              curvature: 0.22,
            });
            addNeighbor(aId, bId);
          }
        });

        return { nodes, links, nodeMap, neighborMap };
      }, [themes, books, resolvedLinks, showPlain, doubtsOnly, activeCutoff]);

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
          fgRef.current.centerAt(node.x, node.y, 550);
          fgRef.current.zoom(node.kind === 'highlight' ? 2.1 : 1.5, 550);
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
              .d3AlphaDecay(0.028)
              .d3VelocityDecay(0.34)
              .cooldownTicks(120)
              .onEngineStop(() => {
                if (!stateRef.current.didInitialFit && fgRef.current) {
                  stateRef.current.didInitialFit = true;
                  try { fgRef.current.zoomToFit(380, 96); } catch {}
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
                  fg.centerAt(node.x, node.y, 420);
                }
              })
              .onBackgroundClick(() => {
                setSelectedNode(null);
              })
              .linkColor((link) => {
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const s = typeof link.source === 'object' ? link.source.id : link.source;
                const t = typeof link.target === 'object' ? link.target.id : link.target;
                const lit = focusId && (s === focusId || t === focusId);
                if (focusId && !lit) return 'rgba(148, 163, 184, 0.08)';
                if (link.kind === 'link') return 'rgba(244, 114, 182, 0.85)';
                if (link.kind === 'theme') return lit ? 'rgba(167, 139, 250, 0.78)' : 'rgba(167, 139, 250, 0.30)';
                return lit ? 'rgba(125, 211, 252, 0.72)' : 'rgba(148, 163, 184, 0.24)';
              })
              .linkWidth((link) => {
                const focusId = stateRef.current.hoverId || stateRef.current.selectedId;
                const s = typeof link.source === 'object' ? link.source.id : link.source;
                const t = typeof link.target === 'object' ? link.target.id : link.target;
                if (focusId && (s === focusId || t === focusId)) return 1.8;
                return link.kind === 'link' ? 1.6 : 0.9;
              })
              .linkDirectionalParticles((link) => (link.kind === 'link' ? 2 : 0))
              .linkDirectionalParticleWidth(2.2)
              .linkDirectionalParticleSpeed(0.005)
              .linkCanvasObjectMode(() => 'after')
              .linkCanvasObject((link, ctx, globalScale) => {
                // Only draw edge labels on explicit semantic thought links (not book/theme edges)
                if (link.kind !== 'link' || !link.relation) return;
                const sObj = typeof link.source === 'object' ? link.source : null;
                const tObj = typeof link.target === 'object' ? link.target : null;
                if (!sObj || !tObj || !Number.isFinite(sObj.x) || !Number.isFinite(sObj.y) || !Number.isFinite(tObj.x) || !Number.isFinite(tObj.y)) return;
                const mx = (sObj.x + tObj.x) / 2;
                const my = (sObj.y + tObj.y) / 2;
                const fontSize = Math.max(8, 10 / Math.sqrt(globalScale));
                ctx.save();
                ctx.font = `500 ${fontSize}px system-ui, sans-serif`;
                const tw = ctx.measureText(link.relation).width;
                const pw = tw + 8 / globalScale;
                const ph = fontSize + 4 / globalScale;
                drawRoundedRect(ctx, mx - pw / 2, my - ph / 2, pw, ph, 4 / globalScale);
                ctx.fillStyle = 'rgba(13, 17, 23, 0.88)';
                ctx.fill();
                ctx.fillStyle = '#f9a8d4';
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

                // Zoom-in micro-card ONLY for the focused/selected highlight node when zoomed in
                if (node.kind === 'highlight' && isFocus && globalScale >= 1.75) {
                  const w = 78;
                  const h = node.hasNote ? 36 : 28;
                  const x = node.x - w / 2;
                  const y = node.y - h / 2;
                  drawRoundedRect(ctx, x, y, w, h, 5);
                  ctx.fillStyle = 'rgba(17, 24, 39, 0.94)';
                  ctx.fill();
                  ctx.lineWidth = 1.1;
                  ctx.strokeStyle = node.color || '#38bdf8';
                  ctx.stroke();
                  ctx.fillStyle = node.color || '#38bdf8';
                  ctx.fillRect(x + 2.5, y + 4, 2, h - 8);

                  ctx.fillStyle = '#94a3b8';
                  ctx.font = '600 4.4px system-ui, sans-serif';
                  ctx.textAlign = 'left';
                  ctx.textBaseline = 'top';
                  ctx.fillText(String((node.data && node.data.bookTitle) || '').slice(0, 12), x + 7.5, y + 4);

                  ctx.fillStyle = '#f1f5f9';
                  ctx.font = '500 5px system-ui, sans-serif';
                  const txt = String((node.data && (node.data.note || node.data.text)) || '').replace(/\s+/g, ' ').slice(0, 15);
                  ctx.fillText(txt, x + 7.5, y + 12.5);
                  if (node.hasNote) {
                    ctx.fillStyle = '#fde68a';
                    ctx.font = '500 4px system-ui, sans-serif';
                    ctx.fillText('📝 笔记' + (node.hasAi ? ' · ✨AI' : ''), x + 7.5, y + 23.5);
                  }
                  ctx.restore();
                  return;
                }

                // Clean Obsidian-style circle nodes
                const r = node.r || 5;
                if (node.isNewOnDay) {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r + 5.5, 0, Math.PI * 2);
                  ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
                  ctx.fill();
                  ctx.lineWidth = 1.4 / Math.sqrt(globalScale);
                  ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
                  ctx.stroke();
                }
                if (node.kind === 'book' || node.kind === 'theme') {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r + 3, 0, Math.PI * 2);
                  ctx.fillStyle = node.kind === 'book' ? 'rgba(20, 184, 166, 0.16)' : 'rgba(167, 139, 250, 0.18)';
                  ctx.fill();
                }

                if (node.kind === 'highlight' && node.hasNote) {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, r + 2.2, 0, Math.PI * 2);
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
                  ctx.lineWidth = 1 / Math.sqrt(globalScale);
                  ctx.stroke();
                }

                ctx.beginPath();
                ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
                ctx.fillStyle = node.kind === 'book'
                  ? '#2dd4bf'
                  : node.kind === 'theme'
                    ? '#a78bfa'
                    : (node.color || '#38bdf8');
                ctx.fill();
                if (isFocus) {
                  ctx.lineWidth = 2 / Math.sqrt(globalScale);
                  ctx.strokeStyle = '#ffffff';
                  ctx.stroke();
                }

                // Clean label policy: Books & Themes always, Highlights ONLY when hovered/selected/neighbor
                const showLabel = node.kind === 'book' || node.kind === 'theme' || isFocus || isNeighbor;
                if (showLabel && node.label) {
                  const text = node.kind === 'theme' ? `${node.label} (${node.count})` : node.label;
                  const fontSize = (node.kind === 'book' ? 11.5 : node.kind === 'theme' ? 12 : 9.5) / Math.pow(globalScale, 0.72);
                  ctx.font = `${node.kind === 'highlight' ? '400' : '600'} ${fontSize}px system-ui, sans-serif`;
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'top';
                  const ly = node.y + r + 4 / Math.sqrt(globalScale);
                  ctx.lineWidth = 3 / Math.sqrt(globalScale);
                  ctx.strokeStyle = 'rgba(13, 17, 23, 0.9)';
                  ctx.strokeText(text, node.x, ly);
                  ctx.fillStyle = isFocus ? '#ffffff' : (node.kind === 'highlight' ? '#cbd5e1' : '#f1f5f9');
                  ctx.fillText(text, node.x, ly);
                }
                ctx.restore();
              })
              .nodePointerAreaPaint((node, color, ctx, globalScale) => {
                if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) return;
                ctx.fillStyle = color;
                const isFocus = (stateRef.current.hoverId || stateRef.current.selectedId) === node.id;
                if (node.kind === 'highlight' && isFocus && globalScale >= 1.75) {
                  ctx.fillRect(node.x - 39, node.y - 18, 78, 36);
                } else {
                  ctx.beginPath();
                  ctx.arc(node.x, node.y, (node.r || 5) + 5, 0, Math.PI * 2);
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
          if (charge && typeof charge.strength === 'function') charge.strength(-300);
          const linkForce = fg.d3Force('link');
          if (linkForce && typeof linkForce.distance === 'function') {
            linkForce.distance((l) => (l.kind === 'book' ? 88 : l.kind === 'link' ? 105 : 130));
          }
          fg.d3ReheatSimulation();
        } catch {}
        const fitTimer = setTimeout(() => {
          if (fgRef.current && !selectedNode) {
            try { fgRef.current.zoomToFit(360, 96); } catch {}
          }
        }, 480);
        return () => clearTimeout(fitTimer);
      }, [graphData, engineReady]);

      // Resize canvas cleanly whenever fullscreen or inspector pane opens/closes
      useEffect(() => {
        const timer = setTimeout(() => {
          if (!hostRef.current || !fgRef.current) return;
          const rect = hostRef.current.getBoundingClientRect();
          if (rect.width > 40 && rect.height > 40) {
            fgRef.current.width(rect.width).height(rect.height);
            if (!selectedNode) {
              try { fgRef.current.zoomToFit(320, 96); } catch {}
            }
          }
        }, 50);
        return () => clearTimeout(timer);
      }, [fullscreen, Boolean(selectedNode)]);

      return h('div', { className: 'drw-graph-shell' + (fullscreen ? ' is-fullscreen' : '') }, [
        h('div', { key: 'bar', className: 'drw-graph-bar' }, [
          h('div', { key: 'search', className: 'drw-graph-search' }, [
            h('input', {
              key: 'in',
              type: 'search',
              value: search,
              placeholder: '🔍 搜索书名、疑惑或笔记定位…',
              onChange: (e) => setSearch(e.target.value),
              onKeyDown: (e) => { if (e.key === 'Enter' && searchMatches[0]) flyToNode(searchMatches[0]); },
            }),
            searchMatches.length > 0 && h('div', { key: 'drop', className: 'drw-graph-drop' }, searchMatches.map((m) => h('button', {
              key: m.id, type: 'button', onClick: () => flyToNode(m),
            }, [
              h('span', { key: 'k', className: 'drw-graph-drop-kind' }, m.kind === 'theme' ? '主题' : m.kind === 'book' ? '书籍' : '笔记'),
              h('span', { key: 'l' }, m.label || (m.data && m.data.text) || ''),
            ]))),
          ]),
          h('div', { key: 'zoom', className: 'drw-graph-zoom' }, [
            h('button', {
              key: 'db', type: 'button',
              className: doubtsOnly ? 'is-active' : '',
              onClick: () => { setDoubtsOnly((v) => !v); setSelectedNode(null); },
            }, '仅看疑惑'),
            h('button', {
              key: 'pl', type: 'button',
              className: showPlain ? 'is-active' : '',
              onClick: () => { setShowPlain((v) => !v); setSelectedNode(null); },
            }, '含纯划线'),
            selectedNode && h('button', {
              key: 'loc', type: 'button',
              className: localOnly ? 'is-active' : '',
              onClick: () => setLocalOnly((v) => !v),
            }, localOnly ? '全局' : '局部 1-hop'),
            h('button', {
              key: 'fit', type: 'button',
              onClick: () => fgRef.current && fgRef.current.zoomToFit(380, 96),
            }, '适应'),
            h('button', {
              key: 'fs', type: 'button',
              className: fullscreen ? 'is-active' : '',
              onClick: () => setFullscreen((v) => !v),
            }, fullscreen ? '退出全屏' : '全屏'),
          ]),
        ]),
        h('div', { key: 'body', className: 'drw-graph-body' }, [
          h('div', { key: 'stage', className: 'drw-graph-stage' }, [
            h('div', { key: 'canvas', ref: hostRef, className: 'drw-graph-canvas' }),
            loadErr && h('div', { key: 'err', className: 'drw-error' }, `图谱引擎加载失败: ${loadErr}`),
            !engineReady && !loadErr && h('div', { key: 'ld', className: 'drw-graph-loading' }, '正在初始化星图…'),
            fullTopology.nodes.length === 0 && engineReady && h('div', { key: 'empty', className: 'drw-graph-loading' }, '暂无带笔记或疑惑的标注，可点右上角「含纯划线」或去书中写下想法。'),
            h('div', { key: 'legend', className: 'drw-graph-legend-min' }, [
              h('span', { key: 'b' }, [h('i', { className: 'drw-gdot is-book' }), '书籍']),
              h('span', { key: 't' }, [h('i', { className: 'drw-gdot is-theme' }), '观点主题']),
              h('span', { key: 's' }, [h('i', { style: { background: GRAPH_COLORS.sky } }), '疑惑']),
              h('span', { key: 'r' }, [h('i', { style: { background: GRAPH_COLORS.rose } }), '金句笔记']),
              h('span', { key: 'l' }, [h('i', { className: 'drw-gline' }), '思想关联']),
            ]),
            hoveredNode && hoveredNode.kind === 'highlight' && !selectedNode && h('div', { key: 'tip', className: 'drw-graph-tip' }, [
              h('strong', { key: 'b' }, `${hoveredNode.data.bookTitle || '未命名'}${hoveredNode.data.chapterTitle ? ` · ${hoveredNode.data.chapterTitle}` : ''}`),
              h('p', { key: 'q' }, `“${String(hoveredNode.data.text || '').slice(0, 100)}”`),
              hoveredNode.data.note && h('p', { key: 'n', className: 'drw-graph-tip-note' }, `笔记：${String(hoveredNode.data.note).slice(0, 80)}`),
            ]),
          ]),
          selectedNode && h('div', { key: 'insp', className: 'drw-graph-side' }, [
            h('div', { key: 'ih', className: 'drw-graph-insp-head' }, [
              h('span', { key: 'tag', className: 'drw-graph-insp-tag' },
                selectedNode.kind === 'theme' ? '主题线索' : selectedNode.kind === 'book' ? '书目节点' : '划线批注'),
              h('button', { key: 'x', type: 'button', className: 'drw-graph-insp-close', onClick: () => { setSelectedNode(null); setLocalOnly(false); } }, '✕'),
            ]),
            selectedNode.kind === 'highlight' && h(React.Fragment, { key: 'hl' }, [
              h('strong', { key: 'bk', className: 'drw-graph-insp-title' }, selectedNode.data.bookTitle || '未命名'),
              (selectedNode.data.chapterTitle || selectedNode.data.dayKey) && h('span', { key: 'cp', className: 'drw-graph-insp-sub' }, [selectedNode.data.chapterTitle, selectedNode.data.dayKey].filter(Boolean).join(' · ')),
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
              h('div', { key: 'ls', className: 'drw-graph-insp-list' }, (selectedNode.data.items || []).slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).slice(0, 12).map((it) => h('button', {
                key: it.key || it.highlightId, type: 'button', className: 'drw-theme-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                h('span', { key: 'm', className: 'drw-theme-item-meta' }, [
                  h('span', { key: 'd', className: 'drw-dot', 'data-color': it.color || 'amber' }),
                  h('span', { key: 'b' }, cleanBookShortTitle(it.bookTitle || '未命名')),
                  it.createdAt && h('span', { key: 'dt', style: { marginLeft: 'auto', opacity: 0.78 } }, shortDateOf(it.createdAt)),
                ]),
                h('span', { key: 't', className: 'drw-theme-item-quote' }, `“${String(it.text || it.note || '').slice(0, 65)}”`),
              ]))),
            ]),
            selectedNode.kind === 'book' && h(React.Fragment, { key: 'bk' }, [
              h('strong', { key: 'bt', className: 'drw-graph-insp-title' }, selectedNode.fullTitle || selectedNode.label),
              h('span', { key: 'bc', className: 'drw-graph-insp-sub' }, `共 ${selectedNode.items.length} 条关联想法`),
              h('div', { key: 'ls', className: 'drw-graph-insp-list' }, selectedNode.items.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).slice(0, 12).map((it) => h('button', {
                key: it.highlightId, type: 'button', className: 'drw-theme-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                it.dayKey && h('span', { key: 'dt', className: 'drw-theme-item-meta' }, shortDateOf(it.dayKey)),
                h('span', { key: 't', className: 'drw-theme-item-quote' }, `“${String(it.text || it.note || '').slice(0, 75)}”`),
                it.note && h('span', { key: 'n', className: 'drw-theme-item-note' }, `笔记：${it.note.slice(0, 50)}`),
              ]))),
            ]),
          ]),
        ]),
        timeSteps.length > 1 && h('div', { key: 'tlbar', className: 'drw-graph-timeline' }, [
          h('button', {
            key: 'play', type: 'button', className: 'drw-graph-tl-btn',
            onClick: () => {
              if (playing) { setPlaying(false); return; }
              if (timeIdx < 0 || timeIdx >= timeSteps.length - 1) setTimeIdx(0);
              setPlaying(true);
            },
          }, playing ? '⏸ 暂停回放' : '▶ 回放演变'),
          h('input', {
            key: 'rng', type: 'range', className: 'drw-graph-tl-range',
            min: 0, max: timeSteps.length - 1,
            value: timeIdx < 0 ? timeSteps.length - 1 : timeIdx,
            'aria-label': '按日期回放思维图谱演变',
            onChange: (e) => { setPlaying(false); setTimeIdx(Number(e.target.value)); },
          }),
          h('span', { key: 'meta', className: 'drw-graph-tl-meta' }, [
            h('span', { key: 'd', className: 'drw-graph-tl-date' }, activeCutoff || '全部时间'),
            h('span', { key: 'c' }, `· ${fullTopology.nodes.filter((n) => n.kind === 'highlight').length} 想法 / ${fullTopology.nodes.filter((n) => n.kind === 'theme').length} 主题`),
          ]),
          activeCutoff && h('button', {
            key: 'all', type: 'button', className: 'drw-graph-pill',
            onClick: () => { setPlaying(false); setTimeIdx(-1); },
          }, '回到全部'),
        ]),
      ]);
    }

    /** Chronological stage-evolution view: see how reading questions and focus shift over time. */
    function TimelineView(props) {
      const { themes = [], books = [], onOpenHighlight } = props;
      const [onlyDeep, setOnlyDeep] = useState(false);
      const [asc, setAsc] = useState(false);
      const [selectedDay, setSelectedDay] = useState('');

      const timelineData = useMemo(() => {
        const themeByKey = new Map();
        (Array.isArray(themes) ? themes : []).forEach((th) => {
          if (!th || PRESET_THEME_IDS.has(th.id)) return;
          (th.items || []).forEach((it) => {
            if (!it || !it.bookId || !it.highlightId) return;
            const k = `${it.bookId}::${it.highlightId}`;
            if (!themeByKey.has(k)) themeByKey.set(k, []);
            themeByKey.get(k).push({ id: th.id || th.title, title: th.title || '主题' });
          });
        });

        const byDay = new Map();
        (Array.isArray(books) ? books : []).forEach((b) => {
          if (!b || !b.id) return;
          const bookTitle = cleanBookShortTitle(b.title || b.name);
          (Array.isArray(b.highlights) ? b.highlights : []).forEach((hl) => {
            if (!hl || !hl.id) return;
            const dk = dayKeyOf(hl.createdAt) || '未记录日期';
            if (!byDay.has(dk)) byDay.set(dk, { day: dk, books: new Set(), items: [], doubts: 0, notes: 0, themeCounts: new Map() });
            const bucket = byDay.get(dk);
            bucket.books.add(bookTitle);
            const hasNote = Boolean(hl.note && String(hl.note).trim());
            const isDoubt = hl.color === 'sky' || /[？?]/.test(hl.note || '');
            if (isDoubt) bucket.doubts += 1;
            if (hasNote) bucket.notes += 1;
            const matchedThemes = themeByKey.get(`${b.id}::${hl.id}`) || [];
            matchedThemes.forEach((th) => {
              bucket.themeCounts.set(th.title, (bucket.themeCounts.get(th.title) || 0) + 1);
            });
            bucket.items.push({
              bookId: b.id,
              bookTitle,
              highlightId: hl.id,
              color: hl.color || 'amber',
              text: hl.text || '',
              note: hl.note || '',
              chapterTitle: chapterLabel(hl),
              createdAt: hl.createdAt || 0,
              hasNote,
              isDoubt,
              themes: matchedThemes,
            });
          });
        });

        // Sort chronologically ascending first to compute "newly emerged" vs "continued" themes per stage
        const orderedAsc = [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
        const seenThemes = new Set();
        const stages = orderedAsc.map((st) => {
          const themeList = [...st.themeCounts.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([title, count]) => ({ title, count, isNew: !seenThemes.has(title) }));
          themeList.forEach((t) => seenThemes.add(t.title));
          st.items.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
          return {
            day: st.day,
            books: [...st.books],
            total: st.items.length,
            doubts: st.doubts,
            notes: st.notes,
            themes: themeList,
            items: st.items,
          };
        });
        return stages;
      }, [books, themes]);

      if (timelineData.length === 0) {
        return h('div', { className: 'drw-state' }, '还没有带时间戳的划线记录，去书里划几句或写条想法后这里会自动长出时间轨迹。');
      }

      const displayStages = asc ? timelineData : timelineData.slice().reverse();
      const visibleStages = selectedDay ? displayStages.filter((st) => st.day === selectedDay) : displayStages;

      return h('div', { className: 'drw-tl-wrap' }, [
        h('div', { key: 'bar', className: 'drw-tl-bar' }, [
          h('div', { key: 'l', className: 'drw-tl-pills' }, [
            h('button', {
              key: 'deep', type: 'button',
              className: 'drw-graph-pill' + (onlyDeep ? ' is-active' : ''),
              onClick: () => setOnlyDeep((v) => !v),
            }, onlyDeep ? '仅看疑惑与笔记 ✓' : '仅看疑惑与笔记'),
            h('button', {
              key: 'ord', type: 'button',
              className: 'drw-graph-pill',
              onClick: () => setAsc((v) => !v),
            }, asc ? '↑ 正序（看演变）' : '↓ 倒序（最新在前）'),
            selectedDay && h('button', {
              key: 'clr', type: 'button', className: 'drw-graph-pill is-active',
              onClick: () => setSelectedDay(''),
            }, `已筛选：${selectedDay} ✕`),
          ]),
          h('span', { key: 'r', className: 'drw-graph-tl-meta' }, `共 ${timelineData.length} 个阅读日 · 金色标签表示当日新出现的关注点`),
        ]),
        h('div', { key: 'stages', className: 'drw-tl-stages' }, timelineData.map((st) => h('button', {
          key: st.day, type: 'button',
          className: 'drw-tl-stage' + (selectedDay === st.day ? ' is-active' : ''),
          onClick: () => setSelectedDay((prev) => (prev === st.day ? '' : st.day)),
        }, [
          h('div', { key: 'h', className: 'drw-tl-stage-head' }, [
            h('span', { key: 'd', className: 'drw-tl-stage-date' }, st.day),
            h('span', { key: 's', className: 'drw-tl-stage-stat' }, `${st.total} 划${st.doubts ? ` · ${st.doubts} 疑` : ''}${st.notes ? ` · ${st.notes} 记` : ''}`),
          ]),
          h('div', { key: 'b', className: 'drw-tl-stage-books' }, st.books.join('、')),
          st.themes.length > 0 && h('div', { key: 't', className: 'drw-tl-tags' }, st.themes.slice(0, 3).map((th) => h('span', {
            key: th.title,
            className: 'drw-tl-tag' + (th.isNew ? ' is-new' : ''),
            title: th.title,
          }, (th.isNew ? '✨ 新 · ' : '') + (th.title.length > 12 ? th.title.slice(0, 12) + '…' : th.title)))),
        ]))),
        h('div', { key: 'stream', className: 'drw-tl-stream' }, visibleStages.map((st) => {
          const rows = onlyDeep ? st.items.filter((it) => it.isDoubt || it.hasNote) : st.items;
          return h('section', { key: st.day, className: 'drw-tl-day' }, [
            h('span', { key: 'dot', className: 'drw-tl-day-dot' }),
            h('div', { key: 'hd', className: 'drw-tl-day-head' }, [
              h('span', { key: 't', className: 'drw-tl-day-title' }, st.day),
              h('span', { key: 's', className: 'drw-tl-day-sub' }, `${st.books.join(' / ')} · ${rows.length} 条记录`),
            ]),
            rows.length === 0
              ? h('div', { key: 'emp', className: 'drw-tl-day-sub' }, '当日暂无疑惑或笔记（可关闭「仅看疑惑与笔记」查看全部摘录）')
              : h('div', { key: 'its', className: 'drw-tl-items' }, rows.slice(0, 20).map((it) => h('button', {
                key: `${it.bookId}::${it.highlightId}`, type: 'button', className: 'drw-tl-item',
                onClick: () => onOpenHighlight && onOpenHighlight(it.bookId, it.highlightId),
              }, [
                h('div', { key: 'm', className: 'drw-tl-item-meta' }, [
                  h('span', { key: 'd', className: 'drw-dot', 'data-color': it.color }),
                  h('span', { key: 'b' }, it.bookTitle),
                  it.chapterTitle && h('span', { key: 'c' }, `· ${it.chapterTitle}`),
                  it.themes.length > 0 && h('span', { key: 'th', className: 'drw-tl-tag', style: { marginLeft: 'auto' } },
                    it.themes[0].title.length > 14 ? it.themes[0].title.slice(0, 14) + '…' : it.themes[0].title),
                ]),
                it.text && h('div', { key: 'q', className: 'drw-tl-item-quote' }, `“${it.text.slice(0, 110)}${it.text.length > 110 ? '…' : ''}”`),
                it.note && h('div', { key: 'n', className: 'drw-tl-item-note' }, `📝 ${it.note}`),
              ]))),
          ]);
        })),
      ]);
    }

    const Q_STATUSES = [
      { id: 'open', label: '未解决', tone: 'open' },
      { id: 'clues', label: '有线索', tone: 'clues' },
      { id: 'resolved', label: '想通了', tone: 'resolved' },
      { id: 'shifted', label: '改变了看法', tone: 'shifted' },
    ];

    /** Open Questions notebook: blue highlights & question notes as evolving inquiries with directional cross-book clues. */
    function QuestionsView(props) {
      const { data, books = [], onScan, onUpdate, onOpenHighlight } = props;
      const questions = Array.isArray(data && data.questions) ? data.questions : [];
      const [statusFilter, setStatusFilter] = useState('all');
      const [editingId, setEditingId] = useState('');
      const [draftReflect, setDraftReflect] = useState('');

      const counts = useMemo(() => {
        const map = { all: questions.length, open: 0, clues: 0, resolved: 0, shifted: 0 };
        questions.forEach((q) => {
          const st = q && q.status ? q.status : 'open';
          if (map[st] !== undefined) map[st] += 1;
        });
        return map;
      }, [questions]);

      const visible = statusFilter === 'all'
        ? questions
        : questions.filter((q) => (q.status || 'open') === statusFilter);

      return h('div', { className: 'drw-q-wrap' }, [
        h('div', { key: 'bar', className: 'drw-q-bar' }, [
          h('div', { key: 'st', className: 'drw-tl-pills' }, [
            h('button', {
              key: 'all', type: 'button',
              className: 'drw-graph-pill' + (statusFilter === 'all' ? ' is-active' : ''),
              onClick: () => setStatusFilter('all'),
            }, `全部 (${counts.all})`),
            ...Q_STATUSES.map((s) => h('button', {
              key: s.id, type: 'button',
              className: 'drw-graph-pill' + (statusFilter === s.id ? ' is-active' : ''),
              onClick: () => setStatusFilter(s.id),
            }, `${s.label} (${counts[s.id]})`)),
          ]),
          h('button', {
            key: 'scan', type: 'button', className: 'drw-theme-btn',
            disabled: !!(data && data.loading),
            onClick: () => onScan && onScan(books, ''),
          }, (data && data.loading) ? 'AI 跨书检索线索中…' : '✨ AI 跨书找线索'),
        ]),
        data && data.error && h('div', { key: 'err', className: 'drw-error', role: 'alert' }, data.error),
        visible.length === 0
          ? h('div', { key: 'emp', className: 'drw-state' }, questions.length === 0
            ? '问题本还是空的。阅读时用蓝色高亮标记疑惑，或在笔记里写下带问号的问题，它们会自动收录到这里。'
            : '当前状态下还没有问题。')
          : h('div', { key: 'list', className: 'drw-q-list' }, visible.map((q) => {
            const st = q.status || 'open';
            const clues = Array.isArray(q.clues) ? q.clues : [];
            const isEditing = editingId === q.id;
            const isScanning = data && data.scanningId === q.id;
            return h('article', { key: q.id, className: 'drw-q-card', 'data-status': st }, [
              h('div', { key: 'top', className: 'drw-q-top' }, [
                h('div', { key: 'title', className: 'drw-q-title' }, q.prompt || q.note || q.quote),
                h('div', { key: 'strow', className: 'drw-q-status-row', role: 'group', 'aria-label': '问题状态' }, Q_STATUSES.map((opt) => h('button', {
                  key: opt.id, type: 'button',
                  className: 'drw-q-status-btn' + (st === opt.id ? ' is-active' : ''),
                  'data-tone': opt.tone,
                  onClick: () => onUpdate && onUpdate(q.id, { status: opt.id }),
                }, opt.label))),
              ]),
              h('div', { key: 'orig', className: 'drw-q-orig' }, [
                h('div', { key: 'm', className: 'drw-q-meta' }, [
                  h('span', { key: 'b', className: 'drw-q-book' }, `《${cleanBookShortTitle(q.bookTitle)}》`),
                  q.chapterTitle && h('span', { key: 'c' }, `· ${q.chapterTitle}`),
                  q.createdAt && h('span', { key: 'd' }, `· ${dayKeyOf(q.createdAt)}`),
                  h('button', {
                    key: 'go', type: 'button', className: 'drw-q-link',
                    onClick: () => onOpenHighlight && onOpenHighlight(q.bookId, q.highlightId),
                  }, '📖 原文'),
                  h('button', {
                    key: 'find', type: 'button', className: 'drw-q-link',
                    disabled: Boolean(isScanning || (data && data.loading)),
                    onClick: () => onScan && onScan(books, q.id),
                  }, isScanning ? '检索中…' : '🔍 找线索'),
                ]),
                q.quote && q.quote !== q.prompt && h('blockquote', { key: 'qt', className: 'drw-q-quote' }, `“${q.quote.slice(0, 160)}${q.quote.length > 160 ? '…' : ''}”`),
              ]),
              clues.length > 0 && h('div', { key: 'clues', className: 'drw-q-clues' }, [
                h('div', { key: 'ch', className: 'drw-q-clues-head' }, `跨书 / 后续线索（${clues.length}）`),
                ...clues.map((cl) => h('div', { key: cl.id, className: 'drw-q-clue' }, [
                  h('div', { key: 'cm', className: 'drw-q-clue-meta' }, [
                    h('span', { key: 'st', className: 'drw-q-stance', 'data-stance': cl.stance || '呼应' }, cl.stance || '呼应'),
                    h('span', { key: 'bk' }, `《${cleanBookShortTitle(cl.bookTitle)}》${cl.chapterTitle ? ` · ${cl.chapterTitle}` : ''}`),
                    cl.createdAt && h('span', { key: 'dt' }, shortDateOf(cl.createdAt)),
                    h('button', {
                      key: 'rm', type: 'button', className: 'drw-q-clue-rm', title: '移除这条线索',
                      onClick: () => onUpdate && onUpdate(q.id, { removeClueId: cl.id }),
                    }, '×'),
                  ]),
                  cl.relation && h('div', { key: 'rel', className: 'drw-q-clue-rel' }, cl.relation),
                  h('button', {
                    key: 'qbtn', type: 'button', className: 'drw-q-clue-quote',
                    onClick: () => onOpenHighlight && onOpenHighlight(cl.bookId, cl.highlightId),
                  }, `“${String(cl.quote || cl.note || '').slice(0, 130)}${String(cl.quote || cl.note || '').length > 130 ? '…' : ''}”`),
                ])),
              ]),
              h('div', { key: 'ref', className: 'drw-q-reflect' }, isEditing
                ? [
                  h('textarea', {
                    key: 'ta', className: 'drw-q-textarea', rows: 2,
                    value: draftReflect,
                    placeholder: '写下你现在的理解、想通的点，或看法发生了什么变化…',
                    onChange: (e) => setDraftReflect(e.target.value),
                  }),
                  h('div', { key: 'acts', className: 'drw-q-reflect-acts' }, [
                    h('button', {
                      key: 'sv', type: 'button', className: 'drw-theme-btn',
                      onClick: () => { onUpdate && onUpdate(q.id, { reflection: draftReflect }); setEditingId(''); },
                    }, '保存思考'),
                    h('button', {
                      key: 'cc', type: 'button', className: 'drw-graph-pill',
                      onClick: () => setEditingId(''),
                    }, '取消'),
                  ]),
                ]
                : [
                  q.reflection
                    ? h('div', { key: 'rv', className: 'drw-q-reflect-text' }, [
                      h('strong', { key: 'l' }, '我的思考进展：'),
                      h('span', { key: 'v' }, q.reflection),
                      h('button', {
                        key: 'ed', type: 'button', className: 'drw-q-link',
                        onClick: () => { setEditingId(q.id); setDraftReflect(q.reflection || ''); },
                      }, '编辑'),
                    ])
                    : h('button', {
                      key: 'add', type: 'button', className: 'drw-q-add-reflect',
                      onClick: () => { setEditingId(q.id); setDraftReflect(''); },
                    }, '＋ 记录现在的想法 / 结论'),
                ]),
            ]);
          })),
      ]);
    }

/* ---- 80-library.js ---- */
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

/* ---- 85-workspace.js ---- */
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

/* ---- 90-overlay.js ---- */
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

/* ---- 99-apply.js ---- */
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
