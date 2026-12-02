// Vẽ sẵn các hình SVG thành ảnh raster, để trình duyệt không phải tự vẽ lúc chạy.
//
// 1. Vân khói / vân hạt (src/assets/fx/*.svg) -> .webp
//    Vân dùng bộ lọc feTurbulence: để trình duyệt tự vẽ thì lần đầu hiện ra nó phải tính
//    trên CPU, làm hoạt ảnh mở trang bị khựng. Ảnh vẽ sẵn thì chỉ cần giải mã.
// 2. Con trỏ lưỡi đục (src/assets/cursors/*.svg) -> .png (32px) và @2x.png (64px)
//    Con trỏ bằng SVG có lúc bị trình duyệt vẽ trống khi đổi hình (rê lên chỗ bấm được),
//    nhất là trên màn hình có phóng to 125% / 150%. PNG thì hiện ngay.
//
// Chạy lại sau khi sửa một file .svg trong hai thư mục đó:  node scripts/render-fx.mjs
import { readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

const fx = fileURLToPath(new URL('../src/assets/fx/', import.meta.url));
for (const name of await readdir(fx)) {
  if (!name.endsWith('.svg')) continue;
  const src = path.join(fx, name);
  const out = src.replace(/\.svg$/, '.webp');
  // khói mờ và mềm, vẽ một nửa cỡ là đủ (trình duyệt kéo giãn ra không thấy khác); vân hạt giữ nguyên cỡ
  const img = sharp(src);
  if (name.startsWith('smoke')) img.resize(300, 300);
  const info = await img.webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(out);
  console.log(`${name} -> ${path.basename(out)} (${info.width}x${info.height}, ${kb(info.size)})`);
}

const cursors = fileURLToPath(new URL('../src/assets/cursors/', import.meta.url));
for (const name of await readdir(cursors)) {
  if (!name.endsWith('.svg')) continue;
  const src = path.join(cursors, name);
  for (const [suffix, size] of [['', 32], ['@2x', 64]]) {
    const out = src.replace(/\.svg$/, `${suffix}.png`);
    // density: vẽ SVG ở độ phân giải đủ cao rồi thu về đúng cỡ, nét mịn hơn
    const info = await sharp(src, { density: 72 * (size / 32) * 2 })
      .resize(size, size)
      .png({ compressionLevel: 9, palette: true, quality: 90 })
      .toFile(out);
    console.log(`${name} -> ${path.basename(out)} (${info.width}x${info.height}, ${kb(info.size)})`);
  }
}
