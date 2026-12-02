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
