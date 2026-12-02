// Sét trên trang chủ: cứ vài giây lại có 1–2 tia sét đánh xuống, mỗi lần một hình dạng khác.
// Tia sét vẽ bằng SVG, sinh ngẫu nhiên bằng cách gấp khúc dần từ trên xuống và tách nhánh.
// Mỗi lần đánh: tia lóe sáng, bầu trời chớp lên hai nhịp, rồi tắt dần; bật âm thanh thì có sấm.
// Không chạy khi người dùng giảm chuyển động, và tạm dừng khi tab bị ẩn.
import { play } from './sound';

const SVG = 'http://www.w3.org/2000/svg';

interface Bolt {
  main: string;
  branches: string[];
  x: number;
}

function makeBolt(w: number, h: number, x0: number): Bolt {
  const bottom = h * (0.35 + Math.random() * 0.4);
  const pts: Array<[number, number]> = [[x0, -10]];
  let x = x0;
  let y = -10;
  const drift = (Math.random() - 0.5) * 0.5; // độ nghiêng chung của tia
  const branches: string[] = [];
  while (y < bottom) {
    y += 14 + Math.random() * 26;
    x += (Math.random() - 0.5) * 34 + drift * 20;
    pts.push([x, y]);
    // tách nhánh: chạy chéo xuống, ngắn dần, mảnh hơn
    if (Math.random() < 0.22 && y < bottom * 0.85) {
      let bx = x;
      let by = y;
      const dir = Math.random() < 0.5 ? -1 : 1;
      let d = `M${bx.toFixed(1)} ${by.toFixed(1)}`;
      const steps = 3 + Math.floor(Math.random() * 5);
      for (let i = 0; i < steps; i++) {
        bx += dir * (8 + Math.random() * 18);
        by += 10 + Math.random() * 18;
        d += ` L${bx.toFixed(1)} ${by.toFixed(1)}`;
      }
      branches.push(d);
    }
  }
  const main = 'M' + pts.map(([px, py]) => `${px.toFixed(1)} ${py.toFixed(1)}`).join(' L');
  return { main, branches, x: x0 / w };
}

function addPath(g: SVGGElement, d: string, cls: string) {
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', d);
  p.setAttribute('pathLength', '1');
  p.setAttribute('class', cls);
  g.appendChild(p);
  return p;
}

export function startStorm(layer: SVGSVGElement, flash: HTMLElement, opts: { opening?: boolean } = {}) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;

  let timer = 0;

  function strike(center = false) {
    const w = layer.clientWidth;
    const h = layer.clientHeight;
    if (!w || !h) return;
    layer.setAttribute('viewBox', `0 0 ${w} ${h}`);

    const count = center ? 2 : Math.random() < 0.4 ? 2 : 1;
    let firstX = 0.5;
    for (let i = 0; i < count; i++) {
      // tia thứ hai đánh trễ một chút, ở chỗ khác
      const delay = i * (120 + Math.random() * 380);
      // tia mở màn đánh gần giữa màn hình
      const x0 = center && i === 0 ? w * (0.38 + Math.random() * 0.24) : w * (0.06 + Math.random() * 0.9);
      const bolt = makeBolt(w, h, x0);
      if (i === 0) firstX = bolt.x;
      window.setTimeout(() => drawBolt(bolt), delay);
    }

    // bầu trời chớp sáng hai nhịp quanh chỗ sét đánh
    flash.style.setProperty('--fx', `${(firstX * 100).toFixed(0)}%`);
    flash.animate(
      [
        { opacity: 0 },
        { opacity: 1, offset: 0.08 },
        { opacity: 0.25, offset: 0.2 },
        { opacity: 0.8, offset: 0.3 },
        { opacity: 0 },
      ],
      { duration: 900, easing: 'ease-out' },
    );

    // sấm: tới sau tia chớp một quãng
    window.setTimeout(() => play('thunder'), 250 + Math.random() * 900);
  }

  function drawBolt(bolt: Bolt) {
    const g = document.createElementNS(SVG, 'g');
    g.setAttribute('class', 'bolt');
    layer.appendChild(g);
    const paths = [
      addPath(g, bolt.main, 'bolt__glow'),
      addPath(g, bolt.main, 'bolt__core'),
      ...bolt.branches.flatMap((d) => [addPath(g, d, 'bolt__glow bolt__glow--branch'), addPath(g, d, 'bolt__branch')]),
    ];
    // tia vẽ xuống rất nhanh từ trên
    for (const p of paths) {
      p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 110, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'both' });
    }
    // lóe hai lần rồi tắt dần, như sét thật chớp lại trên cùng một đường
    g.animate(
      [
        { opacity: 1 },
        { opacity: 0.35, offset: 0.18 },
        { opacity: 1, offset: 0.28 },
        { opacity: 0.6, offset: 0.5 },
        { opacity: 0 },
      ],
      { duration: 850, easing: 'ease-out', fill: 'forwards' },
    );
    window.setTimeout(() => g.remove(), 950);
  }

  function schedule() {
    // mỗi 2,5–6,5 giây một lần
    timer = window.setTimeout(() => {
      if (!document.hidden) strike();
      schedule();
    }, 2500 + Math.random() * 4000);
  }

  document.addEventListener('visibilitychange', () => {
    window.clearTimeout(timer);
    if (!document.hidden) schedule();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) window.clearTimeout(timer);
  });

  // mở màn: một tia đánh ngay khi vào trang (cùng lúc màn hình lóe trắng), rồi mới tới nhịp thường
  if (opts.opening) window.setTimeout(() => strike(true), 40);
  // tia tiếp theo đánh sau khi hiệu ứng mở trang gần xong
  timer = window.setTimeout(() => {
    strike();
    schedule();
  }, opts.opening ? 3600 : 2200);
}
