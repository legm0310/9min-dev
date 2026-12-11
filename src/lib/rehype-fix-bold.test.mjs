// 블로그 MDX의 볼드 보정과 기존 서식 보존을 검증하는 테스트
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { compileMDX } from 'next-mdx-remote/rsc';
import remarkGfm from 'remark-gfm';
import rehypeFixBold from './rehype-fix-bold.ts';

const render = async (source) => {
  const { content } = await compileMDX({
    source,
    options: {
      mdxOptions: {
        remarkPlugins: [remarkGfm],
        rehypePlugins: [rehypeFixBold],
      },
    },
  });
  return renderToStaticMarkup(content);
};

test('문장부호로 끝나는 강조 뒤의 한글을 보정한다', async () => {
  assert.equal(
    await render('**슬롯(Slot)**마다 **"증언 메시지"**를 확인한다.'),
    '<p><strong>슬롯(Slot)</strong>마다 <strong>&quot;증언 메시지&quot;</strong>를 확인한다.</p>',
  );
});

test('일반 강조와 코드의 별표는 유지한다', async () => {
  const html = await render('**포크**가 있다. `**슬롯(Slot)**마다`\n\n```txt\n**슬롯(Slot)**마다\n```');
  assert.match(html, /<strong>포크<\/strong>가 있다/);
  assert.match(html, /<code>\*\*슬롯\(Slot\)\*\*마다<\/code>/);
  assert.match(html, /<pre><code class="language-txt">\*\*슬롯\(Slot\)\*\*마다/);
});

test('문자 그대로 표시하려고 이스케이프한 별표는 유지한다', async () => {
  assert.equal(await render('\\**슬롯(Slot)**마다'), '<p>**슬롯(Slot)**마다</p>');
});

test('기존 글에서 보이지 않는 문자를 제거한 문장도 볼드로 렌더링한다', async () => {
  const post = readFileSync('src/contents/blockchain/pos-consensus-with-ethereum/content.mdx', 'utf8');
  const lines = post.split('\n');
  const samples = [
    ['**슬롯(Slot)**마다', '<strong>슬롯(Slot)</strong>마다'],
    ['**"증언 메시지"**를', '<strong>&quot;증언 메시지&quot;</strong>를'],
    ['**슬롯(Slot)과 에폭(Epoch)**이라는', '<strong>슬롯(Slot)과 에폭(Epoch)</strong>이라는'],
    ['**위원회(Committee)**를', '<strong>위원회(Committee)</strong>를'],
  ];

  for (const [source, expected] of samples) {
    const line = lines.find((item) => item.includes(source));
    assert.ok(line, `${source} 문장이 있어야 한다`);
    assert.ok((await render(line)).includes(expected), `${source} 볼드가 유지되어야 한다`);
  }

  const gethPost = readFileSync('src/contents/blockchain/geth-db-inspect-bug-fix/content.mdx', 'utf8');
  const gethLine = gethPost.split('\n').find((line) => line.includes('**geth(go-ethereum)**를'));
  assert.ok(gethLine);
  assert.ok((await render(gethLine)).includes('<strong>geth(go-ethereum)</strong>를'));

  const joinedLine = lines.find((line) => line.includes('**확정(finalize)**&#8203;에'));
  assert.ok(joinedLine);
  assert.ok((await render(joinedLine)).includes('<strong>확정(finalize)</strong>'));
});
