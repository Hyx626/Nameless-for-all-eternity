// Màn mở đầu dùng chung cho Mục lục, Codex, Chương.
// Hoạt ảnh do CSS chạy (lớp phủ tự ẩn ở cuối kể cả khi JS hỏng). Ở đây chỉ:
// gỡ lớp phủ khi hết giờ, và cho bấm chuột / gõ phím để bỏ qua.
// Bỏ qua thì gắn html.pi-skip để CSS của từng trang dừng các hoạt ảnh nội dung ngay.
export function pageIntro(overlay: HTMLElement | null, ms: number): void {
  if (!overlay || !overlay.isConnected || getComputedStyle(overlay).display === 'none') return;
  const root = document.documentElement;
  let timer = 0;

  const stop = () => {
    window.clearTimeout(timer);
    overlay.hidden = true;
    removeEventListener('pointerdown', onPointer, true);
    removeEventListener('keydown', onKey, true);
  };
  const skip = () => {
    root.classList.add('pi-skip');
    stop();
  };
  const onKey = () => skip();
  const onPointer = () => {
    skip();
    // cú bấm để bỏ qua không được tính là bấm vào thứ nằm dưới lớp phủ
    const eat = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    addEventListener('click', eat, { capture: true, once: true });
    // không có cú click nào theo sau (ví dụ kéo chuột) thì thôi, để không nuốt nhầm lần bấm sau
    window.setTimeout(() => removeEventListener('click', eat, true), 700);
  };

  timer = window.setTimeout(stop, ms);
  addEventListener('pointerdown', onPointer, true);
  addEventListener('keydown', onKey, true);
}
