"use client";

import { useProgress } from "./ProgressProvider";

/** 레슨 완료 토글 */
export default function CompleteButton({ lessonKey }: { lessonKey: string }) {
  const { progress, setComplete, ready } = useProgress();
  const done = Boolean(progress[lessonKey]?.completedAt);
  return (
    <button
      type="button"
      onClick={() => setComplete(lessonKey, !done)}
      disabled={!ready}
      aria-pressed={done}
      style={{
        gridColumn: "1 / -1", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        padding: "14px 20px", borderRadius: 16, fontSize: 14, fontWeight: 600,
        border: `1px solid ${done ? "var(--line)" : "var(--accent)"}`,
        background: done ? "var(--card)" : "var(--accent)", color: done ? "var(--ink)" : "#fff",
      }}
    >
      {done ? "✓ 완료한 레슨 · 다시 표시 해제" : "이 레슨 완료로 표시"}
    </button>
  );
}
