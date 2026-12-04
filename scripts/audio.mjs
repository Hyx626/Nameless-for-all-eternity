// Sách nói bằng Piper.
//   npm run audio:setup   cài Piper vào .tts/ (một lần trên mỗi máy): môi trường Python riêng
//                         và giọng tiếng Việt vi_VN-vais1000-medium (CC BY 4.0). .tts/ không lên git.
//   npm run audio         build trang rồi tạo public/audio/chuong-NN.mp3 (+ .json mốc từng đoạn)
//                         cho mọi chương. Chương không đổi chữ thì giữ file cũ.
//   npm run audio -- 3    chỉ chương 3.   npm run audio -- 3 --force   tạo lại dù không đổi.
// Cần Python 3.9 trở lên (lệnh python hoặc py).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, createWriteStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const root = fileURLToPath(new URL('..', import.meta.url));
const tts = path.join(root, '.tts');
const win = process.platform === 'win32';
const py = path.join(tts, 'venv', win ? 'Scripts/python.exe' : 'bin/python');
const VOICE = 'vi_VN-vais1000-medium';
const VOICE_URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/vi/vi_VN/vais1000/medium';

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: root, shell: false });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

async function setup() {
  if (!existsSync(py)) {
    const base = [['python', []], ['py', ['-3']], ['python3', []]].find(([c, a]) =>
      spawnSync(c, [...a, '--version'], { stdio: 'ignore' }).status === 0,
    );
    if (!base) {
      console.error('Không tìm thấy Python. Cài Python 3 từ python.org rồi chạy lại.');
      process.exit(1);
    }
    run(base[0], [...base[1], '-m', 'venv', path.join(tts, 'venv')]);
  }
  run(py, ['-m', 'pip', 'install', '-q', 'piper-tts==1.9.0', 'lameenc==1.9.0']);
  const dir = path.join(tts, 'voices');
  mkdirSync(dir, { recursive: true });
  for (const file of [`${VOICE}.onnx`, `${VOICE}.onnx.json`]) {
    const dest = path.join(dir, file);
    if (existsSync(dest)) continue;
    console.log(`Tải giọng đọc: ${file}`);
    const res = await fetch(`${VOICE_URL}/${file}`);
    if (!res.ok || !res.body) throw new Error(`Không tải được ${file}: ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
  }
  console.log('Xong. Giờ chạy: npm run audio');
}

const args = process.argv.slice(2);
if (args[0] === 'setup') await setup();
else {
  if (!existsSync(py)) {
    console.error('Chưa cài Piper. Chạy: npm run audio:setup');
    process.exit(1);
  }
  run(process.execPath, [path.join(root, 'node_modules/astro/bin/astro.mjs'), 'build']);
  run(py, [path.join(root, 'scripts/make_audio.py'), ...args]);
}
