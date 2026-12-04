// Nghe chương (sách nói). Hai cách phát, chọn tự động:
//   - Có file thu âm (public/audio/chuong-NN.mp3 …): phát file. Tắt màn hình vẫn phát tiếp,
//     điều khiển được từ màn hình khóa.
//   - Không có file: dùng giọng đọc có sẵn của máy (Web Speech API), đọc từng đoạn và làm sáng
//     đoạn đang đọc, trang tự cuộn / lật theo.
// Chỗ đang nghe dở và tốc độ được nhớ trong localStorage, không gửi đi đâu.

const fill = (s: string, vars: Record<string, number>) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

const LISTEN_KEY = 'vkvd:listen';
const SPEEDS = [1, 1.25, 1.5, 0.75];
/** Giọng đọc của Chrome hay tự dừng giữa chừng nếu một lần đọc quá dài: cắt thành từng khúc ngắn. */
const CHUNK = 200;

interface Store {
  speed: number;
  /** theo số chương: đoạn đang nghe (giọng máy, tính từ 0) hoặc giây đang nghe (bản thu) */
  ch: Record<string, { p?: number; t?: number }>;
}
function load(): Store {
  try {
    return { speed: 1, ch: {}, ...JSON.parse(localStorage.getItem(LISTEN_KEY) || '{}') };
  } catch {
    return { speed: 1, ch: {} };
  }
}
function save(s: Store) {
  try {
    localStorage.setItem(LISTEN_KEY, JSON.stringify(s));
  } catch {
    // chế độ riêng tư hoặc bộ nhớ đầy: bỏ qua
  }
}

const clock = (sec: number) => {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60) % 60;
  const h = Math.floor(sec / 3600);
  return (h ? `${h}:${String(m).padStart(2, '0')}` : String(m)) + ':' + String(s).padStart(2, '0');
};
const speedLabel = (v: number) => `${String(v).replace('.', ',')}×`;

/** Cắt đoạn văn thành các câu, gộp lại thành khúc không quá CHUNK ký tự. */
function chunks(text: string): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*["”»’)]*\s*/g) ?? [text];
  const out: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if (cur && (cur + s).length > CHUNK) {
      out.push(cur.trim());
      cur = '';
    }
    cur += s;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

interface Engine {
  play(): void;
  pause(): void;
  setSpeed(v: number): void;
}

function init() {
  const article = document.querySelector<HTMLElement>('[data-chapter]');
  const box = document.querySelector<HTMLElement>('[data-listen]');
  const startBtn = document.querySelector<HTMLButtonElement>('[data-listen-start]');
  const kindEl = document.querySelector<HTMLElement>('[data-listen-kind]');
  const found = document.querySelector<HTMLElement>('[data-player]');
  if (!article || !box || !startBtn || !kindEl || !found) return;
  const player: HTMLElement = found;

  const n = article.dataset.chapter ?? '0';
  const src = player.dataset.src;
  const root = document.documentElement;
  const hasVoice = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  const kind = src ? 'audio' : hasVoice ? 'tts' : null;
  if (!kind) return; // trình duyệt không đọc được: không hiện nút
  player.dataset.kind = kind;
  box.hidden = false;
  // mốc thời gian bắt đầu của từng đoạn trong file (có khi file do scripts/make_audio.py tạo)
  const starts: number[] = JSON.parse(player.dataset.starts || '[]');
  if (kind === 'audio' && starts.length) player.dataset.para = '';
  const audioLabel = player.dataset.synth != null ? kindEl.dataset.synth : kindEl.dataset.recorded;
  kindEl.textContent = (kind === 'audio' ? audioLabel : kindEl.dataset.voice) ?? '';

  const q = <T extends HTMLElement>(sel: string) => player.querySelector<T>(sel)!;
  const toggle = q<HTMLButtonElement>('[data-pl-toggle]');
  const speedBtn = q<HTMLButtonElement>('[data-pl-speed]');
  const closeBtn = q<HTMLButtonElement>('[data-pl-close]');
  const pos = q<HTMLElement>('[data-pl-pos]');
  const line = q<HTMLElement>('[data-pl-line]');

  const store = load();
  const mine = () => (store.ch[n] ??= {});
  let speed = SPEEDS.includes(store.speed) ? store.speed : 1;
  speedBtn.textContent = speedLabel(speed);

  let open = false;
  let playing = false;

  // ---------- Đoạn đang đọc: làm sáng và đưa vào tầm mắt ----------
  const units = [...article.querySelectorAll<HTMLElement>('[data-p]')];
  let lastUserScroll = 0;
  for (const ev of ['wheel', 'touchmove'] as const) {
    addEventListener(ev, () => (lastUserScroll = Date.now()), { passive: true });
  }
  function highlight(i: number, follow: boolean) {
    units.forEach((u, k) => u.classList.toggle('is-spoken', k === i));
    // người đọc vừa tự cuộn thì để yên, không giành lại màn hình
    if (follow && units[i] && Date.now() - lastUserScroll > 4000) {
      document.dispatchEvent(new CustomEvent('reader:follow', { detail: units[i] }));
    }
  }

  // Chế độ lật trang: trình nghe nằm trong bố cục (trên thanh lật trang), nên phải chia trang lại
  const relayout = () => document.dispatchEvent(new Event('reader:relayout'));

  function setPlaying(v: boolean) {
    playing = v;
    toggle.setAttribute('aria-label', (v ? toggle.dataset.pause : toggle.dataset.play) ?? '');
    player.classList.toggle('is-playing', v);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = v ? 'playing' : 'paused';
  }
  function show() {
    if (open) return;
    open = true;
    player.hidden = false;
    root.classList.add('is-listening');
    relayout();
  }

  const engine: Engine = kind === 'audio' ? audioEngine(src!) : ttsEngine();

  startBtn.addEventListener('click', () => {
    show();
    engine.play();
    toggle.focus({ preventScroll: true });
  });
  toggle.addEventListener('click', () => (playing ? engine.pause() : engine.play()));
  speedBtn.addEventListener('click', () => {
    speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
    speedBtn.textContent = speedLabel(speed);
    store.speed = speed;
    save(store);
    engine.setSpeed(speed);
  });
  closeBtn.addEventListener('click', () => {
    engine.pause();
    open = false;
    player.hidden = true;
    root.classList.remove('is-listening');
    relayout();
    startBtn.focus({ preventScroll: true });
  });

  // ---------- Bản thu âm ----------
  function audioEngine(url: string): Engine {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = url;
    audio.playbackRate = speed;
    const seek = q<HTMLInputElement>('[data-pl-seek]');
    let lastSave = 0;

    const paint = () => {
      const d = audio.duration;
      const ratio = d > 0 ? audio.currentTime / d : 0;
      seek.value = String(Math.round(ratio * 1000));
      seek.style.setProperty('--pct', `${ratio * 100}%`);
      const text = `${clock(audio.currentTime)} / ${clock(d)}`;
      seek.setAttribute('aria-valuetext', text);
      pos.textContent = text;
    };
    audio.addEventListener('loadedmetadata', () => {
      const t = mine().t ?? 0;
      if (t > 0 && t < audio.duration - 5) audio.currentTime = t;
      paint();
    });
    // file có mốc từng đoạn: làm sáng đoạn đang đọc như khi dùng giọng máy
    let cur = -1;
    const syncPara = () => {
      if (!starts.length) return;
      const t = audio.currentTime + 0.05;
      let i = -1;
      while (i + 1 < starts.length && starts[i + 1] <= t) i++;
      if (i !== cur) {
        cur = i;
        highlight(i, playing);
      }
    };
    const toPara = (delta: number) => {
      if (!starts.length) return;
      const i = Math.min(Math.max(0, cur + delta), starts.length - 1);
      audio.currentTime = starts[i];
      paint();
      syncPara();
    };
    q('[data-pl-prev]').addEventListener('click', () => toPara(-1));
    q('[data-pl-next]').addEventListener('click', () => toPara(1));
    audio.addEventListener('timeupdate', () => {
      paint();
      syncPara();
      if (Date.now() - lastSave > 3000) {
        lastSave = Date.now();
        mine().t = Math.floor(audio.currentTime);
        save(store);
      }
    });
    audio.addEventListener('play', () => setPlaying(true));
    audio.addEventListener('pause', () => {
      setPlaying(false);
      mine().t = Math.floor(audio.currentTime);
      save(store);
    });
    audio.addEventListener('ended', () => {
      highlight(-1, false);
      cur = -1;
      mine().t = 0;
      save(store);
      pos.textContent = pos.dataset.end ?? '';
    });
    audio.addEventListener('ratechange', () => {
      // Safari có lúc tự đặt lại tốc độ khi tải file
      if (audio.playbackRate !== speed) audio.playbackRate = speed;
    });

    seek.addEventListener('input', () => {
      if (audio.duration > 0) audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
      paint();
    });
    const skip = (d: number) => {
      audio.currentTime = Math.min(Math.max(0, audio.currentTime + d), audio.duration || 0);
      paint();
    };
    q('[data-pl-back]').addEventListener('click', () => skip(-15));
    q('[data-pl-fwd]').addEventListener('click', () => skip(15));

    // Màn hình khóa / tai nghe
    if ('mediaSession' in navigator) {
      const ms = navigator.mediaSession;
      ms.metadata = new MediaMetadata({ title: player.dataset.title ?? '', artist: player.dataset.book ?? '' });
      const set = (a: MediaSessionAction, h: MediaSessionActionHandler) => {
        try {
          ms.setActionHandler(a, h);
        } catch {
          // trình duyệt không hỗ trợ thao tác này
        }
      };
      set('play', () => audio.play());
      set('pause', () => audio.pause());
      set('seekbackward', () => skip(-15));
      set('seekforward', () => skip(15));
      set('seekto', (d) => {
        if (d.seekTime != null) audio.currentTime = d.seekTime;
      });
    }

    return {
      play: () => {
        audio.playbackRate = speed;
        audio.play().catch(() => setPlaying(false));
      },
      pause: () => audio.pause(),
      setSpeed: (v) => (audio.playbackRate = v),
    };
  }

  // ---------- Giọng đọc của máy ----------
  function ttsEngine(): Engine {
    const synth = window.speechSynthesis;
    let idx = Math.min(Math.max(0, mine().p ?? 0), Math.max(0, units.length - 1));
    let voice: SpeechSynthesisVoice | null = null;
    /** Mỗi lần bắt đầu đọc lại thì tăng lên; các lần đọc cũ bị hủy nhận ra mình đã lỗi thời. */
    let gen = 0;
    let lock: WakeLockSentinel | null = null;

    // Chọn giọng tiếng Việt, ưu tiên giọng tự nhiên (Natural / Online / Premium / Enhanced)
    function pickVoice() {
      const all = synth.getVoices();
      const vi = all.filter((v) => /^vi([-_]|$)/i.test(v.lang));
      const score = (v: SpeechSynthesisVoice) =>
        (/natural|neural|online|premium|enhanced/i.test(v.name) ? 2 : 0) + (/google/i.test(v.name) ? 1 : 0);
      voice = vi.sort((a, b) => score(b) - score(a))[0] ?? null;
      // Danh sách giọng đã tải mà không có giọng Việt: đọc ra sẽ sai hết, nên khóa nút
      const none = all.length > 0 && !voice;
      startBtn!.disabled = none;
      kindEl!.textContent = (none ? kindEl!.dataset.novoice : kindEl!.dataset.voice) ?? '';
    }
    pickVoice();
    synth.addEventListener?.('voiceschanged', pickVoice);

    const paint = () => {
      pos.textContent = fill(pos.dataset.template ?? '', { p: idx + 1, total: units.length });
      line.style.transform = `scaleX(${units.length ? (idx + 1) / units.length : 0})`;
    };
    paint();

    function mark(i: number, follow: boolean) {
      idx = i;
      mine().p = i;
      save(store);
      paint();
      highlight(i, follow);
    }

    async function wake(on: boolean) {
      try {
        if (on && !lock && 'wakeLock' in navigator) {
          lock = await navigator.wakeLock.request('screen');
          lock.addEventListener('release', () => (lock = null));
        } else if (!on && lock) {
          await lock.release();
          lock = null;
        }
      } catch {
        // không giữ màn hình sáng được: bỏ qua
      }
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && playing) wake(true);
    });

    function speakFrom(i: number) {
      const my = ++gen;
      mark(i, true);
      const parts = chunks(units[i]?.textContent ?? '');
      let k = 0;
      const next = () => {
        if (my !== gen) return;
        if (k >= parts.length) {
          if (idx + 1 < units.length) speakFrom(idx + 1);
          else finish();
          return;
        }
        const u = new SpeechSynthesisUtterance(parts[k++]);
        u.lang = 'vi-VN';
        if (voice) u.voice = voice;
        u.rate = speed;
        u.onend = next;
        u.onerror = (e) => {
          if (my !== gen || e.error === 'interrupted' || e.error === 'canceled') return;
          next();
        };
        synth.speak(u);
      };
      next();
    }
    function stopSpeech() {
      gen++;
      synth.cancel();
    }
    function finish() {
      setPlaying(false);
      wake(false);
      highlight(-1, false);
      idx = 0;
      mine().p = 0;
      save(store);
      paint();
      pos.textContent = pos.dataset.end ?? '';
    }

    const go = (delta: number) => {
      const i = Math.min(Math.max(0, idx + delta), units.length - 1);
      if (playing) {
        stopSpeech();
        speakFrom(i);
      } else mark(i, true);
    };
    q('[data-pl-prev]').addEventListener('click', () => go(-1));
    q('[data-pl-next]').addEventListener('click', () => go(1));

    // Rời trang thì im: một số trình duyệt vẫn đọc tiếp sau khi đã sang trang khác
    addEventListener('pagehide', stopSpeech);

    return {
      play: () => {
        if (!units.length) return;
        stopSpeech();
        synth.resume(); // Chrome đôi khi kẹt ở trạng thái tạm dừng từ lần trước
        setPlaying(true);
        wake(true);
        speakFrom(idx);
      },
      pause: () => {
        stopSpeech();
        setPlaying(false);
        wake(false);
      },
      // đổi tốc độ khi đang đọc: đọc lại đoạn hiện tại với tốc độ mới
      setSpeed: () => {
        if (!playing) return;
        stopSpeech();
        speakFrom(idx);
      },
    };
  }
}

init();
