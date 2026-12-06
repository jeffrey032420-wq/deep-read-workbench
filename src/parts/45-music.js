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
