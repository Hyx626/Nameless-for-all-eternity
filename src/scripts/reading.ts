// Trang đọc chương. Hai chế độ:
//   - cuộn: đọc như trang web thường
//   - lật trang: nội dung chia cột thành từng trang (trang đôi trên màn hình rộng), lật bằng
//     nút, chạm mép trái/phải, vuốt ngang, hoặc phím.
// Cả hai đều nhớ chỗ đọc theo số đoạn văn, nên đổi chế độ hay đổi cỡ chữ vẫn giữ đúng chỗ.
import { loadProgress, saveProgress } from './storage';
import { createFlipper } from './flip';
import { play } from './sound';

// Đoạn "đang đọc" ở chế độ cuộn là đoạn nằm ở mốc 15% chiều cao màn hình;
// khi nhảy về cũng đặt đoạn đó ở mốc này.
const TOP_OFFSET = 0.15;
const SWIPE_MIN = 45;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function init(article: HTMLElement) {
  const n = Number(article.dataset.chapter);
  const paragraphs = [...article.querySelectorAll<HTMLElement>('[data-p]')];
  const pager = document.querySelector<HTMLElement>('[data-pager]')!;
  const flow = document.querySelector<HTMLElement>('[data-flow]')!;
  const bar = document.querySelector<HTMLElement>('[data-progress]');
  const count = document.querySelector<HTMLElement>('[data-page-count]')!;
  const prevBtn = document.querySelector<HTMLButtonElement>('[data-page-prev]')!;
  const nextBtn = document.querySelector<HTMLButtonElement>('[data-page-next]')!;
  const root = document.documentElement;

  const isPaged = () => root.dataset.mode === 'page';

  /** Đoạn văn người đọc đang ở (tính từ 1). Dùng để giữ đúng chỗ khi bố cục đổi. */
  let anchor = 1;
  let page = 0;
  let pageCount = 1;
  let step = 1;
  let spread = false;
  /** Tổng số trang đơn (trên màn hình rộng mỗi lần lật là hai trang đơn). */
  let singleCount = 1;
  let colW = 0;
  let gap = 0;

  // ---------- Lưu tiến độ ----------
  // Trong lúc đang hỏi "Đọc tiếp?", không lưu gì: trình duyệt hay tự phát sự kiện cuộn
  // khi tải trang, và chỗ đọc cũ sẽ bị ghi đè thành đoạn 1 trước khi người đọc kịp trả lời.
  let holdSave = false;
  let saveTimer: number | undefined;
  function scheduleSave(reachedEnd: boolean) {
    if (holdSave) return;
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => {
      const progress = loadProgress();
      const prev = progress.chapters[n] ?? { p: 1, done: false };
      progress.chapters[n] = { p: anchor, done: prev.done || reachedEnd };
      progress.last = { n, p: anchor };
      saveProgress(progress);
    }, 400);
  }

  function setBar(ratio: number) {
    if (!bar) return;
    bar.style.transform = `scaleX(${ratio})`;
    bar.parentElement?.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
  }

  // ---------- Chế độ cuộn ----------
  function scrollParagraph(): number {
    const line = window.innerHeight * TOP_OFFSET + 4;
    let current = 1;
    for (const p of paragraphs) {
      if (p.getBoundingClientRect().top <= line) current = Number(p.dataset.p);
      else break;
    }
    return current;
  }

  function onScroll() {
    if (isPaged()) return;
    const rect = article.getBoundingClientRect();
    const total = rect.height - window.innerHeight;
    setBar(total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1);
    anchor = scrollParagraph();
    const lastEl = paragraphs[paragraphs.length - 1];
    scheduleSave(!!lastEl && lastEl.getBoundingClientRect().bottom <= window.innerHeight);
  }

  function scrollToParagraph(p: number) {
    const target = paragraphs[p - 1];
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    window.scrollBy(0, -window.innerHeight * TOP_OFFSET);
  }

  // ---------- Chế độ lật trang ----------
  function layoutPages() {
    const main = pager.parentElement!;
    const cs = getComputedStyle(main);
    const avail = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const fs = parseFloat(getComputedStyle(pager).fontSize);
    const measure = parseFloat(getComputedStyle(root).getPropertyValue('--measure')) * fs;
    gap = Math.round(fs * 3);
    // Đủ chỗ cho hai trang, mỗi trang ít nhất 24em: hiện trang đôi như sách mở
    spread = (avail - gap) / 2 >= fs * 24;
    colW = Math.floor(spread ? Math.min(measure, (avail - gap) / 2) : Math.min(measure, avail));
    const width = spread ? colW * 2 + gap : colW;

    pager.style.width = `${width}px`;
    flow.style.columnWidth = `${colW}px`;
    flow.style.columnGap = `${gap}px`;
    step = width + gap;

    // Gọi khi flow đang ở vị trí 0, nên không cần trừ phần đã dịch
    const flowLeft = flow.getBoundingClientRect().left;
    const last = flow.lastElementChild as HTMLElement;
    const right = last.getBoundingClientRect().right - flowLeft;
    pageCount = Math.max(1, Math.ceil((right + gap / 2) / step));
    singleCount = spread ? Math.max(1, Math.ceil((right + gap / 2) / (colW + gap))) : pageCount;
    flipper.setGeometry({ spread, colW, gap, width });
  }

  function pageOf(el: HTMLElement): number {
    const flowLeft = flow.getBoundingClientRect().left;
    return Math.max(0, Math.floor((el.getBoundingClientRect().left - flowLeft + 1) / step));
  }

  function pagedParagraph(): number {
    let current = 1;
    for (const p of paragraphs) {
      const pp = pageOf(p);
      if (pp < page) current = Number(p.dataset.p);
      else if (pp === page) return Number(p.dataset.p);
      else break;
    }
    return current;
  }

  function goToPage(target: number) {
    page = Math.min(pageCount - 1, Math.max(0, target));
    flow.style.transform = `translateX(${-page * step}px)`;
    // Trang đôi: hiện "Trang 3–4 / 42" thay vì đếm theo lượt lật
    const first = spread ? page * 2 + 1 : page + 1;
    const second = spread ? Math.min(page * 2 + 2, singleCount) : first;
    count.textContent = (count.dataset.template ?? '')
      .replace('{p}', second > first ? `${first}–${second}` : String(first))
      .replace('{total}', String(singleCount));
    prevBtn.disabled = page === 0;
    nextBtn.disabled = page === pageCount - 1 && !document.querySelector('[data-next]');
    setBar(pageCount > 1 ? page / (pageCount - 1) : 1);
    anchor = pagedParagraph();
    scheduleSave(page === pageCount - 1);
  }

  function followLink(sel: string) {
    const link = document.querySelector<HTMLAnchorElement>(sel);
    if (link) window.location.href = link.href;
  }

  const flipper = createFlipper(pager, flow, goToPage);

  /** Nhảy thẳng tới một trang, không có hiệu ứng lật (Home/End, Tab, đọc tiếp). */
  function jump(target: number) {
    flipper.finishNow();
    goToPage(target);
  }

  function turn(delta: 1 | -1) {
    dismissPrompt();
    flipper.finishNow(); // đang lật dở mà bấm tiếp: cho tờ trước lật xong ngay
    const target = page + delta;
    // Lật quá trang cuối/đầu thì sang chương kế/trước (nếu có)
    if (target >= pageCount) return followLink('[data-next]');
    if (target < 0) return followLink('[data-prev]');
    play('page');
    if (reducedMotion()) goToPage(target);
    else flipper.run(delta, page);
  }

  // ---------- Áp chế độ hiện tại, giữ đúng đoạn đang đọc ----------
  function enterPaged() {
    const keep = anchor;
    window.scrollTo(0, 0);
    flipper.finishNow();
    flow.style.transform = 'translateX(0px)';
    layoutPages();
    const target = paragraphs[keep - 1];
    goToPage(target && keep > 1 ? pageOf(target) : 0);
    anchor = keep;
  }

  function enterScroll(restore: boolean) {
    const keep = anchor;
    flipper.clear();
    pager.style.width = '';
    flow.style.columnWidth = '';
    flow.style.columnGap = '';
    flow.style.transform = '';
    if (restore && keep > 1) scrollToParagraph(keep);
    onScroll();
  }

  // ---------- Sự kiện ----------
  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        onScroll();
        ticking = false;
      });
    },
    { passive: true },
  );

  // Đổi kích thước cửa sổ: chỉ chia lại trang ở chế độ lật trang. (Ở chế độ cuộn, thanh địa chỉ
  // trên điện thoại co giãn cũng gây resize; nếu nhảy lại chỗ đọc thì chữ sẽ giật.)
  let resizeTimer: number | undefined;
  window.addEventListener('resize', () => {
    if (!isPaged()) return;
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      // Chia lại trang vì đổi kích thước không phải là người đọc di chuyển: không lưu
      const wasHeld = holdSave;
      holdSave = true;
      enterPaged();
      holdSave = wasHeld;
    }, 150);
  });

  // Đổi cài đặt (chế độ, cỡ chữ, phông, độ rộng): bố cục lại, giữ đoạn đang đọc
  document.addEventListener('reader:settings', () => {
    requestAnimationFrame(() => (isPaged() ? enterPaged() : enterScroll(true)));
  });
  // Thanh nghe chương hiện / ẩn: ở chế độ lật trang khung trang đổi cao, phải chia trang lại
  document.addEventListener('reader:relayout', () => {
    requestAnimationFrame(() => {
      if (isPaged()) enterPaged();
    });
  });
  // Đang nghe bằng giọng máy: đưa đoạn đang đọc vào tầm mắt (lật tới trang của nó, hoặc cuộn tới)
  document.addEventListener('reader:follow', (e) => {
    const el = (e as CustomEvent<HTMLElement>).detail;
    if (!el) return;
    dismissPrompt();
    if (isPaged()) {
      const p = pageOf(el);
      if (p !== page) jump(p);
      return;
    }
    const r = el.getBoundingClientRect();
    const bottom = window.innerHeight - 80; // chừa chỗ thanh nghe ở đáy
    if (r.top < window.innerHeight * TOP_OFFSET || r.bottom > bottom) {
      window.scrollTo({
        top: window.scrollY + r.top - window.innerHeight * 0.3,
        behavior: reducedMotion() ? 'auto' : 'smooth',
      });
    }
  });


  prevBtn.addEventListener('click', () => turn(-1));
  nextBtn.addEventListener('click', () => turn(1));

  // Chạm mép trái/phải để lật (bỏ qua khi chạm vào link/nút hoặc đang chọn chữ)
  let suppressClick = false;
  pager.addEventListener('click', (e) => {
    if (!isPaged() || suppressClick) return;
    if ((e.target as HTMLElement).closest('a, button, input, label, summary')) return;
    if (String(window.getSelection() ?? '').length > 0) return;
    const rect = pager.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (x < 0.3) turn(-1);
    else if (x > 0.7) turn(1);
  });

  // Vuốt ngang để lật (chỉ với ngón tay hoặc bút). Tờ giấy đi theo ngón tay;
  // thả ra khi đã kéo quá 30% (hoặc vuốt nhanh) thì lật nốt, không thì trả về chỗ cũ.
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastT = 0;
  let vx = 0;
  let tracking = false;
  let drag: ReturnType<typeof flipper.begin> | null = null;
  let dragDir: 1 | -1 = 1;
  function blockClick() {
    suppressClick = true;
    window.setTimeout(() => (suppressClick = false), 350);
  }
  pager.addEventListener('pointerdown', (e) => {
    if (!isPaged() || e.pointerType === 'mouse') return;
    if (!e.isPrimary) {
      // ngón thứ hai chạm vào (phóng to bằng hai ngón): bỏ lật
      drag?.end(false);
      drag = null;
      tracking = false;
      return;
    }
    tracking = true;
    drag = null;
    startX = lastX = e.clientX;
    startY = e.clientY;
    lastT = e.timeStamp;
    vx = 0;
  });
  pager.addEventListener('pointermove', (e) => {
    if (!tracking || !e.isPrimary) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    const dt = e.timeStamp - lastT;
    if (dt > 0) vx = (e.clientX - lastX) / dt;
    lastX = e.clientX;
    lastT = e.timeStamp;
    if (!drag) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      const target = page + dir;
      // ở trang đầu/cuối chương hoặc đã tắt chuyển động: để lúc thả tay xử lý như vuốt thường
      if (target < 0 || target >= pageCount || reducedMotion()) return;
      dismissPrompt();
      dragDir = dir;
      drag = flipper.begin(dir, page);
      play('page');
      pager.setPointerCapture(e.pointerId);
    }
    drag.set((-dragDir * dx) / flipper.span());
  });
  pager.addEventListener('pointerup', (e) => {
    if (!tracking) return;
    tracking = false;
    if (drag) {
      const fast = -dragDir * vx > 0.45; // px/ms theo hướng lật
      drag.end(drag.progress() > 0.3 || fast);
      drag = null;
      blockClick();
      return;
    }
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.3) {
      turn(dx < 0 ? 1 : -1);
      blockClick();
    }
  });
  pager.addEventListener('pointercancel', () => {
    tracking = false;
    drag?.end(false);
    drag = null;
  });

  // Dùng Tab tới một link nằm ở trang khác thì lật tới trang đó
  flow.addEventListener('focusin', (e) => {
    if (!isPaged()) return;
    const target = e.target as HTMLElement;
    const p = pageOf(target);
    if (p !== page) jump(p);
  });

  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    const el = e.target as HTMLElement | null;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (document.querySelector('dialog[open]')) return;

    if (isPaged()) {
      const onControl = !!el?.closest('button, a');
      const space = e.key === ' ' && !onControl;
      const next = e.key === 'ArrowRight' || e.key === 'PageDown' || (space && !e.shiftKey);
      const prev = e.key === 'ArrowLeft' || e.key === 'PageUp' || (space && e.shiftKey);
      if (next || prev) {
        e.preventDefault();
        turn(next ? 1 : -1);
      } else if ((e.key === 'Home' || e.key === 'End') && !onControl) {
        e.preventDefault();
        dismissPrompt();
        jump(e.key === 'Home' ? 0 : pageCount - 1);
      }
      return;
    }

    // Chế độ cuộn: mũi tên chỉ chuyển chương khi đã ở đầu trang (←) hoặc cuối trang (→),
    // để lỡ tay bấm giữa chừng không bị đẩy sang chương khác.
    if (e.shiftKey) return;
    const atTop = window.scrollY < 8;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
    if (e.key === 'ArrowLeft' && atTop) followLink('[data-prev]');
    else if (e.key === 'ArrowRight' && atBottom) followLink('[data-next]');
  });

  // ---------- Hỏi nhảy tới chỗ cũ ----------
  const saved = loadProgress().chapters[n];
  // Tải lại trang (F5): quay về đúng chỗ đang đọc luôn, không hỏi. Chế độ cuộn thì trình duyệt
  // tự giữ vị trí cuộn; chế độ lật trang thì phải tự mở lại đúng trang (xem phần Khởi động).
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const reloaded = nav?.type === 'reload';
  const prompt = document.querySelector<HTMLElement>('[data-resume]');
  let promptShownAt = 0;
  let promptScrollY = 0;
  /** Người đọc cứ đọc tiếp mà không trả lời: coi như chọn "Từ đầu", ẩn thanh hỏi và lưu lại như thường. */
  function dismissPrompt() {
    if (!prompt || prompt.hidden) return;
    prompt.hidden = true;
    holdSave = false;
  }
  window.addEventListener(
    'scroll',
    () => {
      if (!prompt || prompt.hidden || isPaged()) return;
      if (Date.now() - promptShownAt < 1200) return; // bỏ qua lần cuộn tự động lúc tải trang
      if (Math.abs(window.scrollY - promptScrollY) > window.innerHeight * 0.5) {
        dismissPrompt();
        onScroll();
      }
    },
    { passive: true },
  );
  if (prompt && saved && !saved.done && saved.p > 2 && !location.hash && !reloaded) {
    const text = prompt.querySelector<HTMLElement>('[data-resume-text]')!;
    // Nhắc bằng mấy chữ đầu của đoạn, dễ nhận ra hơn số thứ tự đoạn
    const words = (paragraphs[saved.p - 1]?.textContent ?? '').trim().split(/\s+/);
    const snippet = words.slice(0, 8).join(' ') + (words.length > 8 ? '…' : '');
    // Đoạn trích in nghiêng, không bọc ngoặc kép (đoạn văn có thể đã mở bằng lời thoại)
    const [before, after = ''] = (text.dataset.template ?? '').split('{snippet}');
    const em = document.createElement('em');
    em.textContent = snippet;
    text.replaceChildren(before, em, after);
    prompt.hidden = false;
    holdSave = true;
    promptShownAt = Date.now();
    promptScrollY = window.scrollY;

    prompt.querySelector('[data-resume-yes]')!.addEventListener('click', () => {
      prompt.hidden = true;
      holdSave = false;
      const target = paragraphs[saved.p - 1];
      if (!target) return;
      anchor = saved.p;
      if (isPaged()) jump(pageOf(target));
      else scrollToParagraph(saved.p);
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      target.classList.add('is-resumed');
      requestAnimationFrame(() => requestAnimationFrame(() => target.classList.add('is-faded')));
    });
    prompt.querySelector('[data-resume-no]')!.addEventListener('click', () => {
      prompt.hidden = true;
      holdSave = false;
      document.getElementById('noi-dung')?.focus({ preventScroll: true });
    });
  }

  // ---------- Khởi động: chờ phông tải xong rồi mới chia trang ----------
  document.fonts.ready.then(() => {
    const wasHeld = holdSave;
    holdSave = true; // lần bố cục đầu tiên không tính là người đọc đã di chuyển
    if (isPaged()) {
      if (reloaded && saved && saved.p > 1) anchor = saved.p;
      enterPaged();
    } else enterScroll(false);
    holdSave = wasHeld;
  });
}

const article = document.querySelector<HTMLElement>('[data-chapter]');
if (article) init(article);
