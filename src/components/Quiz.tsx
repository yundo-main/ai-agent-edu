"use client";

import { useState } from "react";
import type { ChoiceQuestion, QuizQuestion, ReflectQuestion } from "@/lib/content";
import { useProgress } from "./ProgressProvider";

const STAGE = { pre: "사전 퀴즈", check: "확인 퀴즈", post: "사후 퀴즈" } as const;

export default function Quiz({ questions, lessonKey }: { questions: QuizQuestion[]; lessonKey: string }) {
  const reflect = questions.filter((q): q is ReflectQuestion => q.type === "reflect");
  const choice = questions.filter((q): q is ChoiceQuestion => q.type !== "reflect");
  if (questions.length === 0) return <p className="muted" style={{ padding: 28 }}>이 레슨에는 문항이 없어요.</p>;
  return (
    <>
      {reflect.length > 0 && <Reflect items={reflect} lessonKey={lessonKey} />}
      {choice.length > 0 && <Choice questions={choice} />}
    </>
  );
}

/** 생각해보기: 힌트 → 정답 펼치기 (채점 없음) */
function Reflect({ items, lessonKey }: { items: ReflectQuestion[]; lessonKey: string }) {
  const { markReflected } = useProgress();
  const [hint, setHint] = useState<Record<number, boolean>>({});
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return (
    <div style={{ padding: "28px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
      <span className="label" style={{ paddingLeft: 8 }}>생각해보기</span>
      {items.map((q, n) => (
        <div key={n} style={{ border: "1px solid var(--line)", borderRadius: 16, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 12, alignItems: "baseline" }}>
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, fontWeight: 500, flexShrink: 0, color: q.label === "도전" ? "var(--accent)" : "var(--muted)" }}>{q.label}</span>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, lineHeight: 1.5 }}>{q.question}</h3>
          </div>
          {hint[n] && q.hint && <p className="muted" style={{ margin: 0, fontSize: 14 }}>힌트: {q.hint}</p>}
          {open[n] && (
            <ul style={{ margin: 0, padding: "14px 16px 14px 34px", borderRadius: 12, background: "var(--bg)", fontSize: 14, lineHeight: 1.7 }}>
              {q.answer.map((a, k) => <li key={k}>{a}</li>)}
            </ul>
          )}
          <div style={{ display: "flex", gap: 6 }}>
            {q.hint && !hint[n] && <button className="btn" style={{ padding: "8px 12px", fontSize: 12 }} onClick={() => setHint({ ...hint, [n]: true })}>힌트 보기</button>}
            {q.answer.length > 0 && (
              <button className={open[n] ? "btn" : "btn primary"} style={{ padding: "8px 12px", fontSize: 12 }} onClick={() => { setOpen({ ...open, [n]: !open[n] }); markReflected(lessonKey); }} aria-expanded={!!open[n]}>
                {open[n] ? "정답 접기" : "정답 보기"}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function Choice({ questions }: { questions: ChoiceQuestion[] }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  if (i >= questions.length) {
    return (
      <div style={{ padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
        <span className="label">Result</span>
        <h2 style={{ margin: 0, fontSize: 28, fontWeight: 600 }}>{questions.length}문제 중 {score}개 정답</h2>
        <button className="btn" style={{ alignSelf: "flex-start" }} onClick={() => { setI(0); setPicked(null); setScore(0); }}>다시 풀기</button>
      </div>
    );
  }

  const q = questions[i];
  const answered = picked !== null;
  const pick = (n: number) => {
    if (answered) return;
    setPicked(n);
    if (n === q.answer) setScore((s) => s + 1);
  };

  return (
    <div style={{ padding: 28, display: "flex", flexDirection: "column", gap: 18 }}>
      <span className="muted" style={{ fontSize: 13 }}>{STAGE[q.stage] ?? "퀴즈"} · {i + 1} / {questions.length}</span>
      <h2 style={{ margin: 0, fontSize: 21, lineHeight: 1.45, fontWeight: 600 }}>{q.question}</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
        {q.options.map((o, n) => {
          const right = answered && n === q.answer;
          const wrong = answered && n === picked && n !== q.answer;
          return (
            <button key={n} onClick={() => pick(n)} aria-pressed={picked === n}
              style={{
                padding: 18, borderRadius: 16, textAlign: "left", fontSize: 15,
                border: `1px solid ${right ? "var(--ink)" : "var(--line)"}`,
                background: right ? "var(--ink)" : "var(--card)",
                color: right ? "#fff" : wrong ? "var(--faint)" : "var(--ink)",
                textDecoration: wrong ? "line-through" : undefined,
              }}>
              {String.fromCharCode(65 + n)}. {o}
            </button>
          );
        })}
      </div>
      {answered && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6 }} className="muted">{picked === q.answer ? "정답이에요. " : "아쉬워요. "}{q.explain}</p>
          <button className="btn primary" onClick={() => { setI(i + 1); setPicked(null); }}>다음 →</button>
        </div>
      )}
    </div>
  );
}
