// RSS tiếng Việt: /rss.xml
import type { APIContext } from 'astro';
import { chapterFeed } from '../lib/rss';
export const GET = (context: APIContext) => chapterFeed(context, 'vi');
