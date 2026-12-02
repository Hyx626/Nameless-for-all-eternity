// Mọi thứ lưu trong localStorage của trình duyệt người đọc. Không gửi đi đâu.

export const SETTINGS_KEY = 'vkvd:settings';
export const PROGRESS_KEY = 'vkvd:progress';

export type Theme = 'dark' | 'paper' | 'light';
export interface Settings {
  size: 1 | 2 | 3 | 4 | 5;
  font: 'serif' | 'sans' | 'old';
  theme: Theme;
  width: 'narrow' | 'medium' | 'wide';
  mode: 'scroll' | 'page';
  /** tiếng động khi bấm, lật trang. Mặc định tắt */
  sound: 'off' | 'on';
  /** con trỏ chuột vẽ riêng cho truyện (chỉ máy có chuột). Mặc định bật */
  cursor: 'on' | 'off';
}
export const DEFAULT_SETTINGS: Settings = { size: 3, font: 'serif', theme: 'dark', width: 'medium', mode: 'scroll', sound: 'off', cursor: 'on' };

export interface ChapterProgress {
  /** đoạn văn đang ở đầu màn hình (tính từ 1) */
  p: number;
  /** đã cuộn tới đoạn cuối */
  done: boolean;
}
export interface Progress {
  last?: { n: number; p: number };
  chapters: Record<string, ChapterProgress>;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // chế độ riêng tư hoặc bộ nhớ đầy: bỏ qua
  }
}

export const loadSettings = () => read<Settings>(SETTINGS_KEY, DEFAULT_SETTINGS);
export const saveSettings = (s: Settings) => write(SETTINGS_KEY, s);
export const loadProgress = () => read<Progress>(PROGRESS_KEY, { chapters: {} });
export const saveProgress = (p: Progress) => write(PROGRESS_KEY, p);

export const THEME_COLORS: Record<Theme, string> = { dark: '#1a1714', paper: '#e6dac1', light: '#ecebe7' };

/** Nền thật sự áp lên trang: ngoài trang đọc chương, nền "sáng" đổi thành giấy cũ. */
export function shownTheme(s: Settings): Theme {
  return s.theme === 'light' && document.documentElement.dataset.scope !== 'reader' ? 'paper' : s.theme;
}

export function applySettings(s: Settings) {
  const root = document.documentElement;
  const theme = shownTheme(s);
  if (root.dataset.theme !== theme) {
    root.classList.add('theme-switching');
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  }
  root.dataset.theme = theme;
  root.dataset.size = String(s.size);
  root.dataset.font = s.font;
  root.dataset.width = s.width;
  root.dataset.mode = s.mode;
  root.dataset.sound = s.sound;
  root.dataset.cursor = s.cursor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  document.dispatchEvent(new CustomEvent('reader:settings', { detail: s }));
}
