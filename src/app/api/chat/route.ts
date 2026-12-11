import { convertToModelMessages, streamText, UIMessage } from 'ai';
import { openai } from '@ai-sdk/openai';

export async function POST(req: Request) {
  const SYETEM_INPUT =
    '너는 블로그에서 사용되는 친절하고 똑똑한 AI야. 블로그 주인의 지인들이 접속해서 필요로 할 때 도음을 줘.';
  const { messages }: { messages: UIMessage[] } = await req.json();
  if (!Array.isArray(messages)) {
    return new Response('messages가 누락되었습니다.', { status: 400 });
  }
  const result = streamText({
    model: openai('gpt-4o-mini'),
    system: SYETEM_INPUT,
    onError({ error }) {
      console.error(error);
    },
    // onFinish({ text }) {
    // console.log(text);
    // },
    messages: await convertToModelMessages(messages),
  });

  return result.toUIMessageStreamResponse();
}
