// Ảnh xem trước chung (trang chủ, mục lục, codex, bản đồ), tiếng Việt: /og/trang.png
import type { APIRoute } from 'astro';
import { renderOg, pngResponse } from '../../lib/og';
import { useT } from '../../i18n';

export const GET: APIRoute = async () => {
  const t = useT('vi');
  return pngResponse(await renderOg({ kicker: t.ogKicker, title: t.siteTitle, subtitle: t.siteSubtitle }));
};
