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
