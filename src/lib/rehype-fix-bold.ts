// 문장부호로 끝나는 볼드 뒤에 글자가 붙을 때 남은 별표를 보정하는 플러그인
type HtmlNode = {
  type: string;
  tagName?: string;
  value?: string;
  children?: HtmlNode[];
  position?: { start?: { offset?: number }; end?: { offset?: number } };
};

const boldBeforeText = /\*\*([^*\n]*[\p{P}])\*\*(?=[\p{L}\p{N}])/gu;
const excludedTags = new Set(['code', 'pre', 'script', 'style']);

const fixText = (value: string): HtmlNode[] | null => {
  const matches = [...value.matchAll(boldBeforeText)];
  if (matches.length === 0) return null;

  const nodes: HtmlNode[] = [];
  let offset = 0;
  for (const match of matches) {
    const index = match.index;
    if (index > offset) nodes.push({ type: 'text', value: value.slice(offset, index) });
    nodes.push({
      type: 'element',
      tagName: 'strong',
      children: [{ type: 'text', value: match[1] }],
    });
    offset = index + match[0].length;
  }
  if (offset < value.length) nodes.push({ type: 'text', value: value.slice(offset) });
  return nodes;
};

export default function rehypeFixBold() {
  return (tree: HtmlNode, file: { value: string | Uint8Array }) => {
    const source = String(file.value);
    const visit = (node: HtmlNode) => {
      if (!node.children || excludedTags.has(node.tagName ?? '')) return;
      for (let index = node.children.length - 1; index >= 0; index--) {
        const child = node.children[index];
        const start = child.position?.start?.offset;
        const end = child.position?.end?.offset;
        if (
          child.type === 'text' &&
          child.value &&
          start !== undefined &&
          end !== undefined &&
          source.slice(start, end) === child.value
        ) {
          const replacement = fixText(child.value);
          if (replacement) node.children.splice(index, 1, ...replacement);
        } else {
          visit(child);
        }
      }
    };
    visit(tree);
  };
}
