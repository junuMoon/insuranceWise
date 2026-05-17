import { ChatPanel } from "./components/chat-panel";

export default function Page() {
  return (
    <main className="shell">
      <section className="topbar">
        <div>
          <p className="eyebrow">InsuranceWise MVP</p>
          <h1>암보험 후보 찾기</h1>
        </div>
        <div className="status">공시 데이터 기준</div>
      </section>
      <ChatPanel />
    </main>
  );
}
