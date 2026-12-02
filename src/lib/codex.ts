import { getCollection, type CollectionEntry } from 'astro:content';
import type { Dict, Lang } from '../i18n';

export type CodexEntry = CollectionEntry<'codex'>;
export type CodexGroup = 'nhan-vat' | 'dia-danh' | 'luat';

export const CODEX_GROUPS: { key: CodexGroup; label: (t: Dict) => string }[] = [
  { key: 'nhan-vat', label: (t) => t.codexGroupCharacters },
  { key: 'dia-danh', label: (t) => t.codexGroupPlaces },
  { key: 'luat', label: (t) => t.codexGroupLaws },
];

export const groupOf = (e: CodexEntry) => e.id.split('/')[0] as CodexGroup;
export const codexUrl = (e: CodexEntry) => `/codex/${e.id}/`;
export const codexTitle = (e: CodexEntry, lang: Lang) =>
  lang === 'en' && e.data.titleEn ? e.data.titleEn : e.data.titleVi;

/** Mục hiển thị: khi chạy dev thì gồm cả mục nháp, khi build thì ẩn mục nháp. */
export async function getVisibleCodex(): Promise<CodexEntry[]> {
  const all = await getCollection('codex', ({ data }) => import.meta.env.DEV || !data.draft);
  return all.sort(
    (a, b) => a.data.order - b.data.order || a.data.unlockAfter - b.data.unlockAfter || a.data.titleVi.localeCompare(b.data.titleVi, 'vi'),
  );
}

export async function codexPaths() {
  const entries = await getVisibleCodex();
  return entries.map((entry) => ({ params: { slug: entry.id }, props: { entry } }));
}
