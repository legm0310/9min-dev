'use client';
import { useState } from 'react';
import { useChat } from '@ai-sdk/react';
import ChatWindow from './ChatWindow';
import ChatInput from './ChatInput';

export default function ChatBot() {
  const MAX_MESSAGES = 20;
  const [input, setInput] = useState('');

  const { status, messages, setMessages, sendMessage } = useChat({
    onFinish: () => {
      setMessages((prev) =>
        prev.length > MAX_MESSAGES ? prev.slice(-MAX_MESSAGES) : prev,
      );
    },
    onError: (err) => {
      console.log(err);
    },
  });

  const handleSubmit = () => {
    const text = input.trim();
    if (!text || status !== 'ready') return;
    sendMessage({ text });
    setInput('');
  };

  return (
    <div className="w-full flex flex-col gap-2 h-[70vh] p-4 mx-auto bg-gray-50 shadow-md">
      <ChatWindow messages={messages} />
      {status == 'streaming' && (
        <div className="text-center text-xs text-gray-400 mt-2">
          응답 중입니다...
        </div>
      )}
      <ChatInput
        input={input}
        onChange={(event) => setInput(event.target.value)}
        onSubmit={handleSubmit}
        disabled={status !== 'ready'}
      />
    </div>
  );
}
