// Phản hồi khi bấm, dùng chung cho mọi trang:
//   - tiếng gõ gỗ khi bấm nút / link, tiếng tách khi chọn một ô (nếu bật âm thanh)
//   - vụn gỗ bắn ra từ mũi lưỡi đục khi bấm bằng chuột (nếu đang dùng con trỏ kiểu truyện)
import { play } from './sound';

const CLICKABLE = 'a[href], button:not(:disabled), [role="button"], summary, .plaque, .btn';
// nút lật trang tự kêu tiếng giấy trong reading.ts, không gõ gỗ thêm
const OWN_SOUND = '[data-page-prev], [data-page-next]';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');

function clickable(target: EventTarget | null) {
  const el = (target as Element | null)?.closest?.(CLICKABLE);
  return el && !el.matches(OWN_SOUND) ? el : null;
}

// Màu vụn: gỗ sẫm, gỗ sáng, nắng chiều
const CHIP_COLORS = ['#6b4a2e', '#8a5a32', '#b87a45', '#d9a86c'];

function chips(x: number, y: number) {
  for (let i = 0; i < 5; i++) {
    const chip = document.createElement('span');
    const w = 1.5 + Math.random() * 1.5;
    const h = 3 + Math.random() * 4;
    chip.style.cssText =
      `position:fixed;left:${x}px;top:${y}px;width:${w}px;height:${h}px;` +
      `background:${CHIP_COLORS[i % CHIP_COLORS.length]};pointer-events:none;z-index:2147483647;` +
      'border-radius:1px;will-change:transform,opacity';
    document.body.appendChild(chip);
    // mũi đục chỉ lên trái, nên vụn văng ra phía trên và hai bên, rồi rơi xuống
    const angle = (-155 + Math.random() * 150) * (Math.PI / 180);
    const dist = 12 + Math.random() * 16;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const spin = (Math.random() * 2 - 1) * 260;
    const duration = 420 + Math.random() * 160;
    // gỡ bằng hẹn giờ thay vì chờ animation xong: tab bị ẩn thì animation có thể dừng mãi
    setTimeout(() => chip.remove(), duration + 50);
    chip.animate(
        [
          { transform: 'translate(-50%, -50%) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx * 0.75}px), calc(-50% + ${dy * 0.75}px)) rotate(${spin * 0.6}deg)`, opacity: 1, offset: 0.55 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy + 9}px)) rotate(${spin}deg)`, opacity: 0 },
        ],
        { duration, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      );
  }
}

document.addEventListener(
  'pointerdown',
  (e) => {
    if (e.button !== 0) return;
    const el = clickable(e.target);
    if (!el) return;
    play('knock');
    if (e.pointerType === 'mouse' && root.dataset.cursor === 'on' && finePointer.matches && !reduced.matches) {
      chips(e.clientX, e.clientY);
    }
  },
  { capture: true, passive: true },
);

// Bấm bằng bàn phím (Enter / Space) không có pointerdown
document.addEventListener('click', (e) => {
  if (e.detail === 0 && clickable(e.target)) play('knock');
});

// Chọn một ô (bảng cài đặt, mốc codex). Bật âm thanh cũng kêu một tiếng để nghe thử.
document.addEventListener('change', (e) => {
  const t = e.target as HTMLElement;
  if (t.matches('input[type="radio"], select')) play('tick');
});

document.addEventListener('codex:thaw', () => play('thaw'));
