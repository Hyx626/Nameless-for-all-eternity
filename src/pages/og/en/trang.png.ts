// Ảnh xem trước chung, tiếng Anh: /og/en/trang.png
import type { APIRoute } from 'astro';
import { renderOg, pngResponse } from '../../../lib/og';
import { useT } from '../../../i18n';

export const GET: APIRoute = async () => {
  const t = useT('en');
  return pngResponse(await renderOg({ kicker: t.ogKicker, title: t.siteTitle, subtitle: t.siteSubtitle }));
};
