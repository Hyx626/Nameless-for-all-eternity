// Hiệu ứng lật trang như sách giấy (chỉ dùng ở chế độ lật trang).
//
// Cách làm: tạo các bản sao của cột chữ, mỗi bản sao chỉ để lộ một phần của một trang.
// Tờ giấy đang lật được chia thành STRIPS dải dọc nối nhau như bản lề: dải sát gáy quay theo
// góc lật, các dải phía ngoài quay thêm một chút, nên tờ giấy cong lên khi lật.
//   - trang đôi (màn hình rộng): tờ giấy quay quanh gáy sách 180°, mặt trước là trang đang
//     đọc, mặt sau là trang kế tiếp; trong lúc lật, một tờ "giữ chỗ" che trang bên kia.
//   - trang đơn (điện thoại): tờ giấy quay quanh mép trái, cong lên rồi biến mất ở mép.
// Bên dưới, cột chữ thật nhảy ngay tới trang đích, nên khi lật xong là đã đúng chỗ.
// Các bản sao bị ẩn khỏi trình đọc màn hình và không bấm được (aria-hidden, inert).
//
// Chuyển động mô phỏng một lò xo có quán tính thay vì chạy theo đồ thị thời gian cố định:
//   - kéo bằng ngón tay: tờ giấy đuổi theo ngón tay, êm chứ không giật theo từng sự kiện chạm
//   - thả tay: tờ giấy giữ đà đang có (vuốt nhanh thì lật nhanh) rồi chậm dần khi úp xuống
//   - độ cong tăng theo tốc độ: lật nhanh thì mép ngoài đi trước nhiều hơn, dừng thì phẳng lại
// Bóng đổ nằm trên các lớp riêng và chỉ đổi độ mờ (opacity), nên trình duyệt không phải vẽ
// lại chữ ở mỗi khung hình.

export interface FlipGeometry {
  spread: boolean;
  colW: number;
  gap: number;
  /** bề rộng khung trang (một hoặc hai trang) */
  width: number;
}

export interface FlipControl {
  /** đặt độ lật mong muốn từ 0 (chưa lật) tới 1 (lật xong), dùng khi kéo bằng ngón tay */
  set(t: number): void;
  progress(): number;
  /** chạy nốt tới cuối (complete = true) hoặc trả tờ giấy về chỗ cũ */
  end(complete: boolean): Promise<void>;
}

/** Số dải dọc của tờ giấy: nhiều hơn thì cong mượt hơn nhưng tốn bộ nhớ hơn. */
const STRIPS = 6;
/** Độ cong (độ) giữa mép gáy và mép ngoài do hình dáng tờ giấy, đạt ở giữa lượt lật. */
const SHAPE_BEND = 16;
/** Độ cong thêm theo tốc độ quay: độ cong / (độ/giây). */
const SPEED_BEND = 0.045;
const MAX_SPEED_BEND = 30;
/** Độ cứng lò xo (rad/s): lớn hơn thì nhanh hơn. Kéo tay cần bám sát ngón tay hơn. */
const OMEGA_AUTO = 8.5;
const OMEGA_DRAG = 22;

const rad = (deg: number) => (deg * Math.PI) / 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface Face {
  el: HTMLElement;
  /** lớp tối đều cả mặt */
  flat: HTMLElement;
  /** lớp tối dần từ cạnh phía gáy ra ngoài */
  inner: HTMLElement;
  /** lớp tối dần từ cạnh phía ngoài vào trong */
  outer: HTMLElement;
}
interface Strip {
  el: HTMLElement;
  front: Face;
  back: Face;
}

function makeFace(cls: string): Face {
  const el = document.createElement('div');
  el.className = `flip__face ${cls}`;
  const layer = (c: string) => {
    const d = document.createElement('div');
    d.className = `flip__shade ${c}`;
    el.append(d);
    return d;
  };
  return { el, flat: layer('flip__shade--flat'), inner: layer('flip__shade--in'), outer: layer('flip__shade--out') };
}

export function createFlipper(pager: HTMLElement, flow: HTMLElement, go: (page: number) => void) {
  const stage = document.createElement('div');
  stage.className = 'flip';
  stage.setAttribute('aria-hidden', 'true');
  stage.inert = true;

  const keep = document.createElement('div');
  keep.className = 'flip__face flip__keep';
  const cast = document.createElement('div');
  cast.className = 'flip__cast';
  const leaf = document.createElement('div');
  leaf.className = 'flip__leaf';

  // Các dải lồng nhau: dải sau nằm trong dải trước, nên quay dải trước thì cả phần ngoài quay theo
  const strips: Strip[] = [];
  let parent: HTMLElement = leaf;
  for (let i = 0; i < STRIPS; i++) {
    const el = document.createElement('div');
    el.className = 'flip__strip';
    const front = makeFace('flip__front');
    const back = makeFace('flip__back');
    el.append(front.el, back.el);
    parent.append(el);
    parent = el;
    strips.push({ el, front, back });
  }
  stage.append(keep, cast, leaf);
  pager.append(stage);

  const faceEls = [keep, ...strips.flatMap((s) => [s.front.el, s.back.el])];

  let geo: FlipGeometry | null = null;
  let built = false;
  let buildTimer: number | undefined;
  let active: { finishNow: () => void } | null = null;

  function makeClone(g: FlipGeometry): HTMLElement {
    const c = flow.cloneNode(true) as HTMLElement;
    c.removeAttribute('data-flow');
    for (const el of c.querySelectorAll('[id]')) el.removeAttribute('id');
    for (const el of c.querySelectorAll('[data-next], [data-prev], [data-p], [data-cw]')) {
      el.removeAttribute('data-next');
      el.removeAttribute('data-prev');
      el.removeAttribute('data-p');
      el.removeAttribute('data-cw');
    }
    c.classList.add('flip__flow');
    c.style.transform = '';
    c.style.width = `${g.width}px`;
    c.style.columnWidth = `${g.colW}px`;
    c.style.columnGap = `${g.gap}px`;
    return c;
  }

  const cloneOf = (face: HTMLElement) => face.querySelector<HTMLElement>(':scope > .flip__flow');
  function removeClones() {
    for (const f of faceEls) cloneOf(f)?.remove();
  }

  function build() {
    window.clearTimeout(buildTimer);
    if (!geo || built) return;
    removeClones();
    for (const f of faceEls) f.prepend(makeClone(geo));
    keep.style.width = `${geo.colW}px`;
    leaf.style.width = `${geo.colW}px`;
    cast.style.width = `${geo.colW}px`;
    for (const s of strips) s.el.style.width = `${geo.colW / STRIPS}px`;
    built = true;
  }

  /**
   * Cho mặt giấy `face` hiện trang `col` (đếm theo trang đơn), bắt đầu từ vị trí `offset` px
   * tính từ mép trái của trang đó. `shift`: mặt giấy lệch trái bao nhiêu px so với dải chứa nó.
   * `col = null`: để trống.
   */
  function show(face: HTMLElement, col: number | null, offset = 0, shift = 0) {
    const clone = cloneOf(face);
    face.hidden = col === null;
    if (clone && col !== null && geo) {
      clone.style.transform = `translateX(${-(col * (geo.colW + geo.gap) + offset + shift)}px)`;
    }
  }

  function finishNow() {
    active?.finishNow();
  }

  /** Bố cục trang đổi (cỡ chữ, độ rộng, xoay màn hình): dựng lại các tờ giấy khi rảnh. */
  function setGeometry(g: FlipGeometry) {
    finishNow();
    geo = g;
    built = false;
    removeClones();
    window.clearTimeout(buildTimer);
    buildTimer = window.setTimeout(build, 250);
  }

  function clear() {
    finishNow();
    geo = null;
    built = false;
    window.clearTimeout(buildTimer);
    removeClones();
  }

  /** Quãng ngón tay cần kéo để lật trọn một trang. */
  function span() {
    if (!geo) return 300;
    return geo.spread ? geo.colW * 1.5 : geo.colW * 0.85;
  }

  /** Bắt đầu lật từ trang `from` theo hướng `dir` (1: tới, -1: lui). */
  function begin(dir: 1 | -1, from: number): FlipControl {
    finishNow();
    build();
    const g = geo!;
    const right = g.colW + g.gap;
    const w = g.colW / STRIPS;

    // Gáy nằm bên trái tờ giấy khi lật tới (và mọi lượt lật trên điện thoại), bên phải khi lật lui trang đôi
    const spineLeft = !g.spread || dir > 0;
    const sign = spineLeft ? -1 : 1; // chiều quay
    let frontCol: number;
    let backCol: number | null;
    let maxAngle: number;
    /** góc của dải sát gáy (độ, luôn dương) theo độ lật x, và tốc độ đổi góc theo x */
    let thetaAt: (x: number) => number;
    let dTheta: number;
    let baseAtEnd: number | null = null; // trang cột chữ thật cần nhảy tới khi lật xong
    let castX: (x: number) => number;
    let castSpineLeft: (x: number) => boolean;

    if (g.spread) {
      const L = from * 2; // trang trái đang mở (đếm theo trang đơn)
      keep.hidden = false;
      keep.style.left = dir > 0 ? '0px' : `${right}px`;
      show(keep, dir > 0 ? L : L + 1);
      leaf.style.left = dir > 0 ? `${right}px` : '0px';
      frontCol = dir > 0 ? L + 1 : L;
      backCol = dir > 0 ? L + 2 : L - 1;
      stage.style.perspectiveOrigin = `${g.colW + g.gap / 2}px 50%`;
      maxAngle = 180;
      thetaAt = (x) => 180 * x;
      dTheta = 180;
      // nửa đầu: bóng đổ lên trang vừa lộ ra; nửa sau: lên trang tờ giấy sắp úp xuống
      const revealX = dir > 0 ? right : 0;
      const keepX = dir > 0 ? 0 : right;
      castX = (x) => (x < 0.5 ? revealX : keepX);
      castSpineLeft = (x) => (x < 0.5 ? dir > 0 : dir < 0);
      go(from + dir);
    } else {
      keep.hidden = true;
      leaf.style.left = '0px';
      stage.style.perspectiveOrigin = '0px 50%';
      frontCol = dir > 0 ? from : from - 1;
      backCol = null;
      maxAngle = 95;
      // lật tới: trang hiện tại nhấc lên; lật lui: trang trước từ mép trái hạ xuống
      thetaAt = dir > 0 ? (x) => 95 * x : (x) => 95 * (1 - x);
      dTheta = dir > 0 ? 95 : -95;
      if (dir > 0) go(from + 1);
      else baseAtEnd = from - 1;
      castX = () => 0;
      castSpineLeft = () => true;
    }

    // Đặt các dải: dải 0 sát gáy, các dải sau lần lượt ra phía mép ngoài
    strips.forEach((s, i) => {
      if (spineLeft) {
        s.el.style.left = i === 0 ? '0px' : `${w}px`;
        s.el.style.transformOrigin = i === 0 ? `${g.spread ? -g.gap / 2 : 0}px 50%` : '0px 50%';
      } else {
        s.el.style.left = i === 0 ? `${g.colW - w}px` : `${-w}px`;
        s.el.style.transformOrigin = i === 0 ? `${w + g.gap / 2}px 50%` : `${w}px 50%`;
      }
      // Mỗi mặt rộng hơn dải 1px về phía mép ngoài để không lộ khe giữa hai dải
      const shift = spineLeft ? 0 : -1;
      for (const f of [s.front.el, s.back.el]) {
        f.style.left = `${shift}px`;
        f.style.width = `${w + 1}px`;
      }
      // Vị trí phần trang mà dải này hiện (tính từ mép trái trang)
      const near = i * w; // khoảng cách từ gáy tới cạnh trong của dải
      show(s.front.el, frontCol, spineLeft ? near : g.colW - near - w, shift);
      show(s.back.el, backCol, spineLeft ? g.colW - near - w : near, shift);
      // Hướng của lớp bóng trong mỗi mặt: từ cạnh phía gáy ra cạnh phía ngoài
      s.front.el.style.setProperty('--g-dir', spineLeft ? 'to right' : 'to left');
      s.back.el.style.setProperty('--g-dir', spineLeft ? 'to left' : 'to right');
    });

    // ---------- Lò xo ----------
    let x = 0; // độ lật đang hiển thị
    let v = 0; // tốc độ (độ lật / giây)
    let target = 0;
    let omega = OMEGA_DRAG;
    let raf = 0;
    let lastTime = 0;
    let ending: boolean | null = null; // null: đang kéo; true/false: đang chạy nốt tới cuối/về đầu
    let resolveEnd: (() => void) | null = null;

    const shadeFront = (a: number) => 0.42 * (1 - Math.cos(rad(a))); // tối dần khi dựng lên
    const shadeBack = (a: number) => 0.42 * (1 + Math.cos(rad(a))); // mặt sau sáng dần khi úp xuống

    function setShade(f: Face, sIn: number, sOut: number) {
      const lo = Math.min(sIn, sOut);
      f.flat.style.opacity = lo.toFixed(3);
      f.inner.style.opacity = Math.max(0, sIn - sOut).toFixed(3);
      f.outer.style.opacity = Math.max(0, sOut - sIn).toFixed(3);
    }

    function render() {
      const xc = clamp(x, 0, 1);
      const theta = thetaAt(xc);
      // Cong do hình dáng (nhiều nhất giữa lượt lật) + cong do tốc độ (mép ngoài đi trước khi lật nhanh)
      const shape = SHAPE_BEND * Math.sin(Math.PI * (theta / maxAngle));
      const speed = clamp(dTheta * v * SPEED_BEND, -MAX_SPEED_BEND, MAX_SPEED_BEND);
      const bend = shape + speed;
      const angles = strips.map((_, i) => clamp(theta + bend * Math.pow(i / (STRIPS - 1), 1.5), 0, maxAngle));
      let prev = 0;
      strips.forEach((s, i) => {
        s.el.style.transform = `rotateY(${(sign * (angles[i] - prev)).toFixed(3)}deg)`;
        prev = angles[i];
        // Bóng ở hai cạnh của dải lấy trung bình với dải bên cạnh, để chuyển tiếp liền mạch
        const aIn = i === 0 ? angles[0] : (angles[i - 1] + angles[i]) / 2;
        const aOut = i === STRIPS - 1 ? angles[i] : (angles[i] + angles[i + 1]) / 2;
        setShade(s.front, shadeFront(aIn), shadeFront(aOut));
        setShade(s.back, shadeBack(aIn), shadeBack(aOut));
      });
      const lift = Math.abs(Math.sin(rad(theta)));
      cast.style.left = `${castX(xc)}px`;
      cast.classList.toggle('spine-left', castSpineLeft(xc));
      cast.classList.toggle('spine-right', !castSpineLeft(xc));
      cast.style.opacity = (lift * 0.5).toFixed(3);
    }

    function step(now: number) {
      // Bước thời gian thật, chia nhỏ để lò xo ổn định cả khi máy chậm
      let dt = Math.min(0.05, lastTime ? (now - lastTime) / 1000 : 1 / 60);
      lastTime = now;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 240);
        // lò xo giảm chấn vừa đủ: tới đích nhanh nhất mà không vượt quá
        const a = omega * omega * (target - x) - 2 * omega * v;
        v += a * h;
        x += v * h;
        dt -= h;
      }
      // chạy nốt mà đã tới (hoặc vượt) đích: dừng hẳn, không cho tờ giấy nảy qua gáy
      if (ending !== null && ((target === 1 && x >= 1) || (target === 0 && x <= 0))) {
        x = target;
        v = 0;
      }
      render();
      if (ending !== null && Math.abs(target - x) < 0.002 && Math.abs(v) < 0.05) {
        finalize(ending);
        return;
      }
      raf = requestAnimationFrame(step);
    }

    function ensureRunning() {
      if (!raf) {
        lastTime = 0;
        raf = requestAnimationFrame(step);
      }
    }

    let finished = false;
    function finalize(complete: boolean) {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      raf = 0;
      if (complete && baseAtEnd !== null) go(baseAtEnd);
      if (!complete && baseAtEnd === null) go(from);
      stage.classList.remove('is-active');
      for (const s of strips) s.el.style.transform = '';
      active = null;
      resolveEnd?.();
    }

    stage.classList.add('is-active');
    render();
    active = { finishNow: () => finalize(ending ?? true) };

    return {
      set(next) {
        target = clamp(next, 0, 1);
        omega = OMEGA_DRAG;
        ensureRunning();
      },
      progress: () => target,
      end(complete) {
        ending = complete;
        target = complete ? 1 : 0;
        omega = OMEGA_AUTO;
        return new Promise<void>((resolve) => {
          resolveEnd = resolve;
          if (finished) return resolve();
          ensureRunning();
        });
      },
    };
  }

  /** Lật trọn một trang (bấm nút, chạm mép, phím). */
  function run(dir: 1 | -1, from: number) {
    return begin(dir, from).end(true);
  }

  return { setGeometry, clear, begin, run, finishNow, span };
}
