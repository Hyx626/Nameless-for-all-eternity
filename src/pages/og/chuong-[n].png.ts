// Ảnh xem trước của từng chương, giao diện tiếng Việt: /og/chuong-N.png
import type { APIRoute } from 'astro';
import { getVisibleChapters, chapterOpening, type Chapter } from '../../lib/chapters';
import { renderOg, pngResponse } from '../../lib/og';
import { useT, fill } from '../../i18n';

export async function getStaticPaths() {
  const chapters = await getVisibleChapters();
  return chapters.map((chapter) => ({ params: { n: String(chapter.data.number) }, props: { chapter } }));
}

export const GET: APIRoute = async ({ props }) => {
  const chapter = props.chapter as Chapter;
  const t = useT('vi');
  return pngResponse(
    await renderOg({
      kicker: t.siteTitle,
      label: fill(t.chapter, { n: chapter.data.number }),
      title: chapter.data.titleVi,
      quote: chapterOpening(chapter, 130),
    }),
  );
};
