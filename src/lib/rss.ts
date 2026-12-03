// Nguồn RSS: mỗi chương đã đăng là một mục, mới nhất ở trên.
// Chỉ có tên chương và đoạn mở đầu, bấm vào thì sang trang đọc (để người đọc gặp cảnh báo nội dung trước).
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getVisibleChapters, chapterOpening, chapterTitle } from './chapters';
import { useT, fill, href, type Lang } from '../i18n';


export async function chapterFeed(context: APIContext, lang: Lang) {
  const t = useT(lang);
  const chapters = (await getVisibleChapters()).filter((c) => !c.data.draft).reverse();
  return rss({
    title: t.rssTitle,
    description: t.siteDescription,
    // trang chủ của đúng ngôn ngữ, có cả thư mục con (BASE_PATH)
    site: new URL(href(lang, '/'), context.site ?? 'http://localhost:4321').href,
    customData: `<language>${lang === 'en' ? 'en' : 'vi'}</language>`,
    items: chapters.map((c) => ({
      title: `${fill(t.chapter, { n: c.data.number })}: ${chapterTitle(c, lang)}`,
      link: href(lang, `/chuong/${c.data.number}/`),
      description: chapterOpening(c, 300),
      pubDate: c.data.published,
    })),
  });
}
