// Ảnh xem trước khi chia sẻ link (Facebook, Discord, Zalo…), 1200 × 630.
// Vẽ lúc build bằng satori (chữ thành đường nét) rồi resvg (ra PNG): không cần máy chủ.
// satori không đọc được woff2, và không ghép chữ từ nhiều bộ phông con lại với nhau (bộ latin của
// Fontsource thiếu "ư", "ặ"... nên hiện ô vuông). Vì vậy dùng file TTF đầy đủ của Google Fonts,
// lấy từ gói @expo-google-fonts: mỗi file có đủ mọi chữ tiếng Việt.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const require = createRequire(import.meta.url);
const font = (file: string) => readFileSync(require.resolve(`@expo-google-fonts/${file}`));

const fonts = [
  { name: 'Display', data: font('grenze-gotisch/500Medium/GrenzeGotisch_500Medium.ttf'), weight: 500 as const, style: 'normal' as const },
  { name: 'Ui', data: font('eb-garamond/400Regular/EBGaramond_400Regular.ttf'), weight: 400 as const, style: 'normal' as const },
  { name: 'Ui', data: font('eb-garamond/400Regular_Italic/EBGaramond_400Regular_Italic.ttf'), weight: 400 as const, style: 'italic' as const },
];

// Bảng màu lấy từ tokens.css (nền tối)
const C = {
  bg: '#1a1714',
  text: '#d9cfbe',
  muted: '#9c9283',
  ice: '#8fa3ad',
  blood: '#a8463c',
  faint: '#3a322b',
};

// Vết nứt băng chạy từ mép trên xuống, như ở trang chủ: một nét chính gấp khúc và hai nhánh mảnh.
const crack = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="630" viewBox="0 0 360 630">
  <g fill="none" stroke="${C.ice}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M212 0 L224 58 L205 101 L231 163 L219 214 L246 279 L236 331 L262 398 L251 447" stroke-width="2.2" opacity="0.9"/>
    <path d="M205 101 L171 128 L158 171" stroke-width="1.2" opacity="0.6"/>
    <path d="M246 279 L289 301 L307 343 L331 356" stroke-width="1.2" opacity="0.55"/>
    <path d="M236 331 L214 364" stroke-width="1" opacity="0.45"/>
  </g>
</svg>`;
const crackSrc = `data:image/svg+xml;base64,${Buffer.from(crack).toString('base64')}`;

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style, children, ...extra },
});

export interface OgCard {
  /** dòng nhỏ trên cùng, ví dụ tên truyện */
  kicker: string;
  /** dòng nhỏ ngay trên tên lớn, ví dụ "Chương 1" (bỏ trống ở ảnh chung) */
  label?: string;
  /** tên lớn */
  title: string;
  /** dòng phụ dưới tên lớn, ví dụ tên tiếng Việt khi tên lớn là tiếng Anh */
  subtitle?: string;
  /** câu trích, in nghiêng */
  quote?: string;
}

export async function renderOg(card: OgCard): Promise<Uint8Array> {
  const titleSize = card.title.length > 22 ? 92 : card.title.length > 14 ? 112 : 132;
  const tree = h(
    'div',
    {
      width: '100%',
      height: '100%',
      display: 'flex',
      position: 'relative',
      backgroundColor: C.bg,
      color: C.text,
      fontFamily: 'Ui',
    },
    [
      // viền mảnh lùi vào trong, như mép một tờ hồ sơ
      h('div', { position: 'absolute', top: 28, left: 28, right: 28, bottom: 28, border: `1px solid ${C.faint}`, display: 'flex' }),
      h('img', { position: 'absolute', top: 0, right: 40, width: 360, height: 630 }, undefined, { src: crackSrc, width: 360, height: 630 }),
      h(
        'div',
        { display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '0 96px 92px 96px', width: 860 },
        [
          h('div', { fontSize: 30, color: C.muted, marginBottom: card.label ? 46 : 30, display: 'flex' }, card.kicker),
          card.label ? h('div', { fontSize: 36, color: C.muted, marginBottom: 6, display: 'flex' }, card.label) : null,
          h('div', { fontFamily: 'Display', fontSize: titleSize, lineHeight: 1.02, display: 'flex' }, card.title),
          card.subtitle ? h('div', { fontSize: 34, color: C.muted, marginTop: 10, display: 'flex' }, card.subtitle) : null,
          h('div', { width: 64, height: 2, backgroundColor: C.blood, marginTop: 30, marginBottom: card.quote ? 28 : 0, display: 'flex' }),
          card.quote
            ? h('div', { fontSize: 32, fontStyle: 'italic', lineHeight: 1.4, color: C.text, opacity: 0.88, display: 'flex' }, card.quote)
            : null,
        ].filter(Boolean),
      ),
    ],
  );

  const svg = await satori(tree as never, { width: 1200, height: 630, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

export const pngResponse = (png: Uint8Array) =>
  new Response(png as BodyInit, { headers: { 'Content-Type': 'image/png' } });
