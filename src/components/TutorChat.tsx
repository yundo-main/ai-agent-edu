/** 1단계: 자리만 잡아둔 튜터 패널. 5단계에서 /api/tutor 스트리밍 연결 */
export default function TutorChat() {
  return (
    <aside className="card" style={{ gridColumn: "span 3", padding: 20, display: "flex", flexDirection: "column", gap: 14, minHeight: 560 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ width: 36, height: 36, borderRadius: 12, border: "1px solid var(--line)", display: "grid", placeItems: "center" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
        </span>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 600, fontSize: 15 }}>AI 튜터</span>
          <span className="muted" style={{ fontSize: 12 }}>이 레슨 내용을 알고 있어요</span>
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ padding: "14px 16px", borderRadius: "16px 16px 16px 4px", background: "var(--bg)", fontSize: 14, lineHeight: 1.6 }}>
          안녕하세요. 튜터는 곧 연결돼요.
        </div>
      </div>
      <form style={{ display: "flex", gap: 6, padding: 6, borderRadius: 16, background: "var(--bg)" }}>
        <label htmlFor="tutor-q" style={{ position: "absolute", left: -9999 }}>튜터에게 질문</label>
        <input id="tutor-q" disabled placeholder="준비중이에요" style={{ flex: 1, minWidth: 0, padding: 12, border: 0, background: "transparent", font: "inherit", fontSize: 14 }} />
        <button type="button" disabled aria-label="보내기" style={{ width: 44, height: 44, border: 0, borderRadius: 12, background: "var(--ink)", color: "#fff", opacity: 0.5 }}>↑</button>
      </form>
    </aside>
  );
}
