import { getCollection, type CollectionEntry } from 'astro:content';
import type { Lang } from '../i18n';

export type Chapter = CollectionEntry<'chapters'>;

/** Chương hiển thị: khi chạy dev thì gồm cả chương nháp, khi build thì ẩn chương nháp. */
export async function getVisibleChapters(): Promise<Chapter[]> {
  const all = await getCollection('chapters', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort((a, b) => a.data.number - b.data.number);
}

export const chapterUrl = (n: number) => `/chuong/${n}/`;

/** Tên chương theo ngôn ngữ giao diện: tiếng Anh nếu có titleEn, không thì tiếng Việt. */
export const chapterTitle = (c: Chapter, lang: Lang) =>
  lang === 'en' && c.data.titleEn ? c.data.titleEn : c.data.titleVi;

/** Dùng trong getStaticPaths của trang chương (cả /chuong và /en/chuong). */
export async function chapterPaths() {
  const chapters = await getVisibleChapters();
  return chapters.map((chapter, i) => ({
    params: { n: String(chapter.data.number) },
    props: { chapter, prev: chapters[i - 1], next: chapters[i + 1] },
  }));
}

/** Rút gọn một đoạn chữ tới tối đa `max` ký tự: ưu tiên cắt ở cuối câu, không thì ở khoảng trắng. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  if (sentence > max * 0.5) return cut.slice(0, sentence + 1);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
}

/** Đoạn văn đầu tiên của chương, bỏ ký hiệu Markdown: dùng làm mô tả khi chia sẻ link và trong RSS. */
export function chapterOpening(c: Chapter, max = 160): string {
  const first = (c.body ?? '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p && !/^(---|<|#)/.test(p)) ?? '';
  const plain = first
    .replace(/[*_`]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return clip(plain, max);
}

/** Đường dẫn ảnh xem trước (chưa gắn thư mục con). */
export const chapterOgImage = (n: number, lang: Lang) => `/og/${lang === 'en' ? 'en/' : ''}chuong-${n}.png`;
