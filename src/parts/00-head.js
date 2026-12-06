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
