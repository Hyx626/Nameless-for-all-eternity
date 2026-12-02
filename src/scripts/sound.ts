// Âm thanh tự tổng hợp bằng Web Audio: không tải file nào, không lo bản quyền.
// Chỉ kêu khi người đọc bật "Âm thanh" (html[data-sound="on"]); mặc định tắt.
// AudioContext chỉ được tạo ở lần bấm đầu tiên, vì trình duyệt cấm phát tiếng trước khi người dùng tương tác.
//
//   knock  tiếng gõ gỗ trầm: bấm nút, bấm link
//   tick   tiếng tách nhỏ: chọn một ô trong bảng cài đặt
//   page   tiếng giấy sột soạt: lật trang
//   thaw   tiếng băng nứt lách tách: mục codex vừa mở khóa
//   thunder tiếng sấm rền ở xa: sét trên trang chủ

export type SoundName = 'knock' | 'tick' | 'page' | 'thaw' | 'thunder';

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

export const soundOn = () => document.documentElement.dataset.sound === 'on';

function audio() {
  if (!ctx) {
    ctx = new AudioContext();
    out = ctx.createGain();
    out.gain.value = 0.55;
    // cắt bớt tần số cao cho mọi tiếng: nghe cũ và trầm, không chói
    const soften = ctx.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 6500;
    out.connect(soften).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return { c: ctx, out: out! };
}

function noise(c: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  return src;
}

const vary = (x: number, amount = 0.06) => x * (1 + (Math.random() * 2 - 1) * amount);

/** Một đường bao âm lượng: lên nhanh tới peak rồi tắt dần theo hàm mũ */
function env(c: AudioContext, t: number, peak: number, attack: number, decay: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function tone(c: AudioContext, dest: AudioNode, t: number, type: OscillatorType, from: number, to: number, peak: number, decay: number) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + decay);
  const g = env(c, t, peak, 0.003, decay);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + decay + 0.05);
}

function burst(c: AudioContext, dest: AudioNode, t: number, filter: BiquadFilterType, freq: number, q: number, peak: number, decay: number, attack = 0.002) {
  const n = noise(c);
  const f = c.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = env(c, t, peak, attack, decay);
  n.connect(f).connect(g).connect(dest);
  n.start(t, Math.random() * 0.5);
  n.stop(t + attack + decay + 0.05);
  return f;
}

const voices: Record<SoundName, (c: AudioContext, o: AudioNode, t: number) => void> = {
  knock(c, o, t) {
    const p = vary(1);
    tone(c, o, t, 'triangle', 210 * p, 115 * p, 0.3, 0.11); // thân gỗ
    tone(c, o, t, 'sine', 540 * p, 390 * p, 0.09, 0.05); // tiếng vang của mặt gỗ
    burst(c, o, t, 'bandpass', vary(1700), 1.4, 0.22, 0.03); // tiếng chạm
  },
  tick(c, o, t) {
    burst(c, o, t, 'bandpass', vary(3000), 5, 0.75, 0.018);
    tone(c, o, t, 'sine', vary(1150), 900, 0.08, 0.035);
  },
  page(c, o, t) {
    // giấy dày lướt qua nhau: tiếng xào xạc quét từ trầm lên rồi lắng xuống
    const f = burst(c, o, t, 'bandpass', 700, 0.9, 0.45, 0.3, 0.07);
    f.frequency.setValueAtTime(vary(650), t);
    f.frequency.exponentialRampToValueAtTime(vary(2600), t + 0.14);
    f.frequency.exponentialRampToValueAtTime(1100, t + 0.36);
    // mấy tiếng sột nhỏ của mép giấy
    for (let i = 0; i < 5; i++) {
      burst(c, o, t + 0.03 + Math.random() * 0.24, 'highpass', vary(3800, 0.2), 0.7, vary(0.16, 0.5), 0.008);
    }
    // tờ giấy đáp xuống
    burst(c, o, t + 0.3, 'lowpass', 380, 0.7, 0.35, 0.08, 0.01);
  },
  thunder(c, o, t) {
    // tiếng nổ đầu: tiếng rắc khô của tia sét
    burst(c, o, t, 'lowpass', vary(900, 0.2), 0.6, vary(0.18, 0.3), 0.12, 0.004);
    // tiếng rền: tiếng ồn rất trầm, to dần rồi lăn tắt trong gần hai giây, cuộn lên xuống vài nhịp
    const f = burst(c, o, t + 0.05, 'lowpass', 140, 0.9, 0.7, 1.9, 0.18);
    f.frequency.setValueAtTime(vary(220, 0.2), t);
    f.frequency.exponentialRampToValueAtTime(70, t + 2);
    for (let i = 0; i < 3; i++) {
      burst(c, o, t + 0.25 + i * (0.35 + Math.random() * 0.3), 'lowpass', vary(160, 0.3), 0.8, vary(0.35, 0.4), 0.6, 0.12);
    }
  },
  thaw(c, o, t) {
    // băng mỏng nứt lách tách, kèm một âm trong như thủy tinh trượt xuống
    for (let i = 0; i < 7; i++) {
      burst(c, o, t + Math.random() * 0.55, 'highpass', vary(4800, 0.25), 1, vary(0.3, 0.5), 0.006);
    }
    tone(c, o, t, 'sine', 2300, 1700, 0.025, 0.6);
  },
};

const last: Partial<Record<SoundName, number>> = {};
export function play(name: SoundName) {
  if (!soundOn()) return;
  try {
    const { c, out: o } = audio();
    // cùng một tiếng lặp lại sát nhau (dưới 40ms) thì chỉ kêu một lần
    const now = c.currentTime;
    if (now - (last[name] ?? -1) < 0.04) return;
    last[name] = now;
    voices[name](c, o, now + 0.005);
  } catch {
    // trình duyệt không có Web Audio: im lặng
  }
}
