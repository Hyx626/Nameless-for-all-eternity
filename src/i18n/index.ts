import { vi } from './vi';
import { en } from './en';

export type Lang = 'vi' | 'en';
export type Dict = { [K in keyof typeof vi]: string };
export const LANGS: Lang[] = ['vi', 'en'];

const dicts: Record<Lang, Dict> = { vi, en };
export const useT = (lang: Lang): Dict => dicts[lang];

/** Thay {n}, {p}… trong chuỗi bằng giá trị thật. */
export const fill = (s: string, vars: Record<string, string | number>) =>
  s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));

/** Thư mục con của trang khi lên mạng (BASE_PATH trong .env), ví dụ "/ten-repo"; ở máy em là "". */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Gắn thư mục con vào một đường dẫn trong trang, ví dụ "/muc-luc/" → "/ten-repo/muc-luc/". */
export const withBase = (path: string) => BASE + path;

/** Thêm tiền tố /en cho đường dẫn khi giao diện là tiếng Anh. */
export const href = (lang: Lang, path: string) => withBase(lang === 'en' ? `/en${path}` : path);

/** Đường dẫn cùng trang ở ngôn ngữ còn lại. */
export function alternatePath(pathname: string): { lang: Lang; path: string } {
  const p = BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname;
  if (p === '/en' || p.startsWith('/en/')) {
    return { lang: 'vi', path: withBase(p.slice(3) || '/') };
  }
  return { lang: 'en', path: withBase(`/en${p}`) };
}
