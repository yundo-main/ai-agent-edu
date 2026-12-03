"use client";

import { useState } from "react";
import Quiz from "./Quiz";
import CodeRunner from "./CodeRunner";
import SlideViewer from "./SlideViewer";
import type { CodeFile, QuizQuestion } from "@/lib/content";

type Props = {
  title: string;
  subtitle?: string;
  minutes?: number;
  html: string;
  slides: string[];
  code: CodeFile[];
  run?: string;
  quiz: QuizQuestion[];
  lessonKey: string;
};

type Tab = "slides" | "read" | "code" | "quiz";

export default function LessonTabs({ title, subtitle, minutes, html, slides, code, run, quiz, lessonKey }: Props) {
  const reflectOnly = quiz.length > 0 && quiz.every((q) => q.type === "reflect");
  const tabs: [Tab, string, boolean][] = [
    ["slides", `슬라이드${slides.length ? ` ${slides.length}` : ""}`, slides.length > 0],
    ["read", "본문", true],
    ["code", "실습", code.length > 0],
    ["quiz", reflectOnly ? "생각해보기" : "퀴즈", quiz.length > 0],
  ];
  const [tab, setTab] = useState<Tab>(slides.length ? "slides" : "read");

  return (
    <>
      <div role="tablist" style={{ display: "flex", gap: 4, padding: 5, borderRadius: 16, background: "var(--bg)" }}>
        {tabs.map(([id, label, enabled]) => (
          <button key={id} role="tab" aria-selected={tab === id} disabled={!enabled} onClick={() => setTab(id)}
            style={{
              flex: 1, padding: 12, border: 0, borderRadius: 12, fontSize: 14,
              background: tab === id ? "var(--card)" : "transparent",
              fontWeight: tab === id ? 600 : 500,
              color: tab === id ? "var(--ink)" : "var(--muted)",
              boxShadow: tab === id ? "0 1px 3px rgba(20,20,30,.08)" : undefined,
              opacity: enabled ? 1 : 0.35, cursor: enabled ? "pointer" : "default",
            }}>
            {label}
          </button>
        ))}
      </div>

      {tab === "slides" && slides.length > 0 && <SlideViewer slides={slides} title={title} />}
      {tab === "read" && (
        <article style={{ padding: "32px 28px", display: "flex", flexDirection: "column", gap: 18 }}>
          {(minutes || subtitle) && (
            <span style={{ alignSelf: "flex-start", padding: "6px 12px", borderRadius: 999, background: "var(--bg)", fontSize: 12 }} className="muted">
              {minutes ? `약 ${minutes}분` : subtitle}
            </span>
          )}
          <h1 style={{ margin: 0, fontSize: 34, fontWeight: 600, lineHeight: 1.2, letterSpacing: "-0.03em" }}>{title}</h1>
          <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />
        </article>
      )}
      {tab === "code" && code.length > 0 && <CodeRunner files={code} run={run} />}
      {tab === "quiz" && <Quiz questions={quiz} lessonKey={lessonKey} />}
    </>
  );
}
