// npm run sync
// Copy các file Chuong_*.md từ thư mục bản thảo (đặt trong .env) vào src/content/chapters/.
// Chỉ đọc đúng các file Chuong_<số>.md nằm TRỰC TIẾP trong thư mục đó: không đệ quy,
// không đọc file nào khác.
import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

try {
  process.loadEnvFile('.env');
} catch {
  // không có .env: báo lỗi ở dưới
}

const sourceDir = process.env.CHAPTER_SOURCE_DIR?.trim();
if (!sourceDir) {
  console.error('Thiếu CHAPTER_SOURCE_DIR trong file .env. Xem .env.example.');
  process.exit(1);
}
if (!existsSync(sourceDir)) {
  console.error(`Không tìm thấy thư mục: ${sourceDir}`);
  process.exit(1);
}

const FILE_PATTERN = /^Chuong_(\d+)\.md$/;
const HEADING = /^#\s*Chương\s+(\d+)\s*[—–-]\s*(.+?)\s*$/;
const targetDir = resolve('src/content/chapters');
mkdirSync(targetDir, { recursive: true });

// Chỉ đồng bộ một số chương: npm run sync -- 2   hoặc   npm run sync -- 1-3 5
// Không ghi gì thì đồng bộ tất cả.
const wanted = [];
for (const arg of process.argv.slice(2)) {
  const m = arg.match(/^(\d+)(?:-(\d+))?$/);
  if (!m) {
    console.error(`Không hiểu "${arg}". Ví dụ: npm run sync -- 2   hoặc   npm run sync -- 1-3`);
    process.exit(1);
  }
  wanted.push([Number(m[1]), Number(m[2] ?? m[1])]);
}
const isWanted = (n) => wanted.length === 0 || wanted.some(([a, b]) => n >= a && n <= b);

const entries = readdirSync(sourceDir, { withFileTypes: true })
  .filter((e) => e.isFile() && FILE_PATTERN.test(e.name) && isWanted(Number(e.name.match(FILE_PATTERN)[1])))
  .sort((a, b) => Number(a.name.match(FILE_PATTERN)[1]) - Number(b.name.match(FILE_PATTERN)[1]));

if (entries.length === 0) {
  console.log(wanted.length ? 'Không có file Chuong_*.md nào ứng với số chương đã chọn.' : 'Không có file Chuong_*.md nào trong thư mục nguồn.');
  process.exit(0);
}

const yamlString = (s) => JSON.stringify(s); // chuỗi JSON cũng là chuỗi YAML hợp lệ

let created = 0;
let updated = 0;
let unchanged = 0;
const problems = [];

for (const entry of entries) {
  const raw = readFileSync(join(sourceDir, entry.name), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const [firstLine, ...rest] = raw.split('\n');
  const match = firstLine.match(HEADING);
  if (!match) {
    problems.push(`${entry.name}: dòng đầu không đúng mẫu "# Chương N — Tên chương", đã bỏ qua.`);
    continue;
  }
  const number = Number(match[1]);
  const titleVi = match[2];
  const body = rest.join('\n').replace(/^\n+/, '').replace(/\s*$/, '\n');

  const targetName = `chuong-${String(number).padStart(2, '0')}.md`;
  const targetPath = join(targetDir, targetName);

  let frontmatter;
  if (existsSync(targetPath)) {
    const existing = readFileSync(targetPath, 'utf8').replace(/\r\n/g, '\n');
    const fm = existing.match(/^---\n[\s\S]*?\n---\n/);
    if (fm) {
      frontmatter = fm[0]; // giữ nguyên frontmatter em đã sửa
      const next = `${frontmatter}\n${body}`;
      if (next === existing) {
        unchanged++;
        continue;
      }
      writeFileSync(targetPath, next, 'utf8');
      updated++;
      continue;
    }
  }

  frontmatter = [
    '---',
    `number: ${number}`,
    `titleVi: ${yamlString(titleVi)}`,
    'titleEn: ""',
    'draft: true',
    'warnings: []',
    '---',
    '',
  ].join('\n');
  writeFileSync(targetPath, `${frontmatter}\n${body}`, 'utf8');
  created++;
}

console.log(`Đồng bộ xong: ${created} chương mới, ${updated} chương cập nhật thân bài, ${unchanged} chương không đổi.`);
for (const p of problems) console.warn(`Cảnh báo: ${p}`);
