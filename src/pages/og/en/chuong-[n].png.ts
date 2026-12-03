// Ảnh xem trước của từng chương, giao diện tiếng Anh: /og/en/chuong-N.png
// Thân chương là tiếng Việt, nên ảnh tiếng Anh không trích câu mở đầu; tên tiếng Việt làm dòng phụ.
import type { APIRoute } from 'astro';
import { getVisibleChapters, type Chapter } from '../../../lib/chapters';
import { renderOg, pngResponse } from '../../../lib/og';
import { useT, fill } from '../../../i18n';

export async function getStaticPaths() {
  const chapters = await getVisibleChapters();
  return chapters.map((chapter) => ({ params: { n: String(chapter.data.number) }, props: { chapter } }));
}

export const GET: APIRoute = async ({ props }) => {
  const chapter = props.chapter as Chapter;
  const t = useT('en');
  const { titleEn, titleVi, number } = chapter.data;
  return pngResponse(
    await renderOg({
      kicker: t.siteTitle,
      label: fill(t.chapter, { n: number }),
      title: titleEn || titleVi,
      subtitle: titleEn ? titleVi : undefined,
    }),
  );
};
