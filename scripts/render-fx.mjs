// Vẽ sẵn các vân khói / vân hạt (src/assets/fx/*.svg) thành ảnh .webp.
// Vân dùng bộ lọc feTurbulence: nếu để trình duyệt tự vẽ thì lần đầu hiện ra
// nó phải tính trên CPU, làm hoạt ảnh mở trang bị khựng. Ảnh vẽ sẵn thì chỉ cần giải mã.
// Chạy lại sau khi sửa một file .svg trong thư mục đó:  node scripts/render-fx.mjs
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const dir = fileURLToPath(new URL('../src/assets/fx/', import.meta.url));
for (const name of await readdir(dir)) {
  if (!name.endsWith('.svg')) continue;
  const src = path.join(dir, name);
  const out = src.replace(/\.svg$/, '.webp');
  // khói mờ và mềm, vẽ một nửa cỡ là đủ (trình duyệt kéo giãn ra không thấy khác); vân hạt giữ nguyên cỡ
  const img = sharp(src);
  if (name.startsWith('smoke')) img.resize(300, 300);
  const info = await img.webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(out);
  console.log(`${name} -> ${path.basename(out)} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB)`);
}
