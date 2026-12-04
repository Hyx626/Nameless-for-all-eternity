# Tạo sách nói cho từng chương bằng Piper (đọc chữ thành giọng, chạy ngay trên máy, miễn phí).
#
# Đọc chữ của chương từ trang đã build (dist/chuong/N/index.html), nên các đoạn khớp đúng
# từng đoạn trên trang. Mỗi chương ra hai file:
#   public/audio/chuong-NN.mp3   bản đọc
#   public/audio/chuong-NN.json  mốc thời gian bắt đầu của từng đoạn, để trang làm sáng đoạn
#                                đang đọc; kèm dấu vân tay của chữ để lần sau bỏ qua chương
#                                không đổi.
#
# Không chạy trực tiếp: dùng  npm run audio  (xem scripts/audio.mjs và README, mục Sách nói).
import argparse
import hashlib
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

import lameenc
from piper_tts import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist' / 'chuong'
OUT = ROOT / 'public' / 'audio'
VOICE_NAME = 'vi_VN-vais1000-medium'
VOICE = ROOT / '.tts' / 'voices' / f'{VOICE_NAME}.onnx'

# Đọc chậm hơn mặc định một chút cho hợp giọng kể; nghỉ giữa câu và giữa các đoạn
LENGTH_SCALE = 1.08
SENTENCE_GAP = 0.3
PARAGRAPH_GAP = 0.7
TITLE_GAP = 1.4
BITRATE = 56  # kbps, một kênh: đủ cho giọng đọc, mỗi phút khoảng 0,4 MB


class ChapterParser(HTMLParser):
    """Lấy tên chương (h1 trong .chapter__head) và chữ của các đoạn có data-p."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.paragraphs: dict[int, str] = {}
        self.title = ''
        self._p = None
        self._depth = 0
        self._in_h1 = False
        self._buf: list[str] = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self._p is not None:
            if tag == 'br':
                self._buf.append(' ')
            if tag == 'p':
                self._depth += 1
            return
        if tag == 'p' and a.get('data-p'):
            self._p = int(a['data-p'])
            self._depth = 1
            self._buf = []
        elif tag == 'h1' and 'chapter__title' in (a.get('class') or '') and not self.title:
            self._in_h1 = True
            self._buf = []

    def handle_endtag(self, tag):
        if self._p is not None and tag == 'p':
            self._depth -= 1
            if self._depth == 0:
                self.paragraphs[self._p] = clean(''.join(self._buf))
                self._p = None
        elif self._in_h1 and tag == 'h1':
            self.title = clean(''.join(self._buf))
            self._in_h1 = False

    def handle_data(self, data):
        if self._p is not None or self._in_h1:
            self._buf.append(data)


def clean(text: str) -> str:
    text = html.unescape(text).replace('­', '')
    return re.sub(r'\s+', ' ', text).strip()


def read_chapter(n: int):
    page = DIST / str(n) / 'index.html'
    parser = ChapterParser()
    parser.feed(page.read_text(encoding='utf-8'))
    paras = [parser.paragraphs[k] for k in sorted(parser.paragraphs)]
    return parser.title, paras


def synth(voice: PiperVoice, text: str, rate: int) -> bytes:
    cfg = SynthesisConfig(length_scale=LENGTH_SCALE, sentence_silence=SENTENCE_GAP)
    return b''.join(chunk.audio_int16_bytes for chunk in voice.synthesize(text, syn_config=cfg))


def silence(seconds: float, rate: int) -> bytes:
    return b'\x00\x00' * int(seconds * rate)


def main():
    # cửa sổ lệnh Windows mặc định không in được chữ có dấu
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8')
        except AttributeError:
            pass
    ap = argparse.ArgumentParser()
    ap.add_argument('chapters', nargs='*', type=int, help='số chương (bỏ trống: mọi chương đã build)')
    ap.add_argument('--force', action='store_true', help='tạo lại cả chương không đổi chữ')
    args = ap.parse_args()

    if not DIST.exists():
        sys.exit('Chưa có dist/chuong. Chạy npm run build trước (npm run audio tự làm việc này).')
    if not VOICE.exists():
        sys.exit('Chưa có giọng đọc. Chạy npm run audio:setup trước.')

    numbers = args.chapters or sorted(int(d.name) for d in DIST.iterdir() if d.name.isdigit())
    OUT.mkdir(parents=True, exist_ok=True)
    voice = PiperVoice.load(str(VOICE))
    rate = voice.config.sample_rate

    for n in numbers:
        title, paras = read_chapter(n)
        if not paras:
            print(f'Chương {n}: không thấy đoạn văn nào, bỏ qua.')
            continue
        heading = f'Chương {n}. {title}.' if title else f'Chương {n}.'
        stamp = hashlib.sha1('\n'.join([VOICE_NAME, str(LENGTH_SCALE), heading, *paras]).encode()).hexdigest()
        mp3 = OUT / f'chuong-{n:02d}.mp3'
        meta = OUT / f'chuong-{n:02d}.json'
        if not args.force and mp3.exists() and meta.exists():
            try:
                if json.loads(meta.read_text(encoding='utf-8')).get('stamp') == stamp:
                    print(f'Chương {n}: chữ không đổi, giữ file cũ.')
                    continue
            except ValueError:
                pass

        pcm = bytearray()
        pcm += synth(voice, heading, rate) + silence(TITLE_GAP, rate)
        starts = []
        for i, text in enumerate(paras, 1):
            starts.append(round(len(pcm) / 2 / rate, 2))
            pcm += synth(voice, text, rate) + silence(PARAGRAPH_GAP, rate)
            print(f'\rChương {n}: đoạn {i}/{len(paras)}', end='', flush=True)

        enc = lameenc.Encoder()
        enc.set_bit_rate(BITRATE)
        enc.set_in_sample_rate(rate)
        enc.set_channels(1)
        enc.set_quality(2)
        mp3.write_bytes(enc.encode(bytes(pcm)) + enc.flush())
        meta.write_text(
            json.dumps({'voice': f'piper:{VOICE_NAME}', 'stamp': stamp, 'p': starts}, ensure_ascii=False),
            encoding='utf-8',
        )
        minutes = len(pcm) / 2 / rate / 60
        print(f'\rChương {n}: xong, {len(paras)} đoạn, {minutes:.1f} phút, {mp3.stat().st_size / 1048576:.1f} MB')


if __name__ == '__main__':
    main()
