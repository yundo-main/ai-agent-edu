"use client";

import { useState } from "react";
import type { CodeFile } from "@/lib/content";

const ROLE = { main: "진입점", new: "새 층", vendored: "vendored" } as const;

/** 코드 보기 + 로컬 실행 명령. (외부 API 의존 코드라 브라우저 실행은 하지 않음) */
export default function CodeRunner({ files, run }: { files: CodeFile[]; run?: string }) {
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState(false);
  const f = files[i];

  const copy = async () => {
    if (!run) return;
    try { await navigator.clipboard.writeText(run); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* 권한 없음 */ }
  };

  return (
    <div style={{ padding: "16px 4px 4px", display: "flex", flexDirection: "column", gap: 12 }}>
      <div role="tablist" aria-label="코드 파일" style={{ display: "flex", gap: 4, flexWrap: "wrap", padding: "0 4px" }}>
        {files.map((x, n) => (
          <button key={x.name} role="tab" aria-selected={n === i} onClick={() => setI(n)}
            style={{
              display: "flex", alignItems: "center", gap: 6, padding: "8px 12px", borderRadius: 10,
              border: "1px solid var(--line)", fontFamily: "var(--font-mono)", fontSize: 12,
              background: n === i ? "var(--ink)" : "var(--card)", color: n === i ? "#fff" : x.role === "vendored" ? "var(--muted)" : "var(--ink)",
            }}>
            {x.name}
            {x.role !== "vendored" && <span style={{ fontFamily: "var(--font-sans)", fontSize: 10, opacity: 0.7 }}>{ROLE[x.role]}</span>}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "0 8px", fontSize: 12 }} className="muted">
        <span>{ROLE[f.role]}{f.from ? ` · ${f.from}에서 복사` : ""}</span>
        <span style={{ fontFamily: "var(--font-mono)" }}>{f.source.split("\n").length} lines</span>
      </div>
      <pre className="code" style={{ minHeight: 360, maxHeight: 640, borderRadius: 18 }}>{f.source}</pre>
      {run && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", borderRadius: 18, background: "var(--bg)" }}>
          <span className="label" style={{ flexShrink: 0 }}>Run</span>
          <code style={{ flex: 1, fontFamily: "var(--font-mono)", fontSize: 13, overflowX: "auto", whiteSpace: "nowrap" }}>{run}</code>
          <button className="btn" style={{ padding: "8px 12px", fontSize: 12, background: "var(--card)" }} onClick={copy}>{copied ? "복사됨" : "복사"}</button>
        </div>
      )}
      <p className="muted" style={{ margin: "0 8px", fontSize: 12 }}>로컬에서 과정 루트의 <code>.env</code>에 API 키를 넣고 실행하세요.</p>
    </div>
  );
}
