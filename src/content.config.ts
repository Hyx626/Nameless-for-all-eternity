import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const chapters = defineCollection({
  loader: glob({ pattern: 'chuong-*.md', base: './src/content/chapters' }),
  schema: z.object({
    number: z.number().int().positive(),
    titleVi: z.string(),
    titleEn: z.string().default(''),
    draft: z.boolean().default(true),
    /** Ngày đăng, dạng 2026-12-02. Dùng cho RSS để app đọc tin biết chương nào mới. */
    published: z.coerce.date().optional(),
  }),
});

// Codex: mỗi mục là một file .md nằm trong một trong ba thư mục
//   nhan-vat/  dia-danh/  luat/
// Thư mục quyết định nhóm; tên file là đường dẫn của mục.
const codex = defineCollection({
  loader: glob({ pattern: '{nhan-vat,dia-danh,luat}/*.md', base: './src/content/codex' }),
  schema: z.object({
    titleVi: z.string(),
    titleEn: z.string().default(''),
    /** Mở khóa sau khi người đọc đọc xong chương này. 0 = luôn mở. */
    unlockAfter: z.number().int().min(0).default(0),
    /** Bản tiếng Anh của phần thân (tùy chọn). Các đoạn cách nhau bằng một dòng trống. */
    bodyEn: z.string().optional(),
    /** Thứ tự trong nhóm (số nhỏ đứng trước). */
    order: z.number().default(100),
    draft: z.boolean().default(false),
  }),
});

export const collections = { chapters, codex };
