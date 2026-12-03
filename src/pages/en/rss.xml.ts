// RSS tiếng Anh: /en/rss.xml (tên chương tiếng Anh, thân chương vẫn là tiếng Việt)
import type { APIContext } from 'astro';
import { chapterFeed } from '../../lib/rss';
export const GET = (context: APIContext) => chapterFeed(context, 'en');
