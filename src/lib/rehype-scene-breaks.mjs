// Đổi dấu ngắt cảnh trong bản thảo thành phần tử riêng để trang trí bằng CSS.
//   ---                              -> ngắt cảnh nhỏ  (.scene-break)
//   <p align="center">* * *</p>      -> ngắt phần lớn  (.part-break)
// Đồng thời đánh số các đoạn văn (data-p) để sau này nhớ chỗ đọc theo đoạn.

const MAJOR_RAW = /^\s*<p\s+align=["']?center["']?\s*>\s*\*\s*\*\s*\*\s*<\/p>\s*$/i;

const breakNode = (kind) => ({
  type: 'element',
  tagName: 'div',
  properties: { className: [kind], role: 'separator' },
  children: [],
});

const textOf = (node) =>
  node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join('');

export default function rehypeSceneBreaks() {
  return (tree) => {
    let paragraph = 0;
    tree.children = tree.children.map((node) => {
      if (node.type === 'element' && node.tagName === 'hr') return breakNode('scene-break');
      if (node.type === 'raw' && MAJOR_RAW.test(node.value)) return breakNode('part-break');
      if (node.type === 'element' && node.tagName === 'p') {
        const align = node.properties?.align;
        if (align === 'center' && textOf(node).replace(/\s/g, '') === '***') return breakNode('part-break');
        paragraph += 1;
        node.properties = { ...node.properties, dataP: String(paragraph) };
      }
      return node;
    });
  };
}
