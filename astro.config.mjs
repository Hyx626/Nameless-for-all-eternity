// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import rehypeSceneBreaks from './src/lib/rehype-scene-breaks.mjs';

// Đọc .env (và biến môi trường của máy build như GitHub Actions/Netlify).
// SITE_URL: địa chỉ đầy đủ của trang khi lên mạng, ví dụ https://ten-ban.github.io
// BASE_PATH: thư mục con nếu trang không nằm ở gốc tên miền, ví dụ /ten-repo (để trống nếu nằm ở gốc)
const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

export default defineConfig({
  output: 'static',
  site: env.SITE_URL || undefined,
  base: env.BASE_PATH || '/',
  devToolbar: { enabled: false },
  trailingSlash: 'always',
  markdown: {
    rehypePlugins: [rehypeSceneBreaks],
  },
});
