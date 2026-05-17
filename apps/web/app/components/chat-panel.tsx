"use client";

import { FormEvent, useState } from "react";

type ChatResponse = {
  message: string;
};

type Message = {
  role: "user" | "assistant";
  content: string;
};

export function ChatPanel() {
  const [input, setInput] = useState("여자, 월 4만원 이하, 온라인 비갱신 암보험 보고 싶어");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "성별, 월 예산, 온라인/대면 선호를 한 문장으로 알려주세요."
    }
  ]);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();
    if (!message || loading) {
      return;
    }

    setMessages((current) => [...current, { role: "user", content: message }]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message })
      });
      const data = (await response.json()) as ChatResponse;
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.message ?? "응답을 만들지 못했어요."
        }
      ]);
    } catch {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: "에이전트 서버에 연결하지 못했어요. agent-server가 켜져 있는지 확인해주세요."
        }
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="chat-panel">
      <div className="messages">
        {messages.map((message, index) => (
          <div className={`message ${message.role}`} key={`${message.role}-${index}`}>
            <div className="bubble">{message.content}</div>
          </div>
        ))}
      </div>
      <form className="composer" onSubmit={onSubmit}>
        <input
          aria-label="암보험 검색 조건"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="예: 여자, 월 4만원 이하, 온라인 비갱신"
        />
        <button disabled={loading} type="submit">
          {loading ? "검색 중" : "보내기"}
        </button>
      </form>
    </section>
  );
}
