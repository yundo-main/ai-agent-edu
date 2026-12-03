"use client";

import Link from "next/link";
import { useProgress } from "./ProgressProvider";
import { completedCount, lastViewed, percent } from "@/lib/progress/store";

type Props = {
  keys: string[]; // 공개 레슨 키 전체 (커리큘럼 순서)
  titles: Record<string, { lesson: string; phase: string }>;
};

/** 홈의 "내 진도" 카드 */
export default function ProgressCard({ keys, titles }: Props) {
  const { progress, user, authEnabled } = useProgress();
  const pct = percent(progress, keys);
  const done = completedCount(progress, keys);
  const last = lastViewed(progress);
  const next = last && keys.includes(last.key) && !progress[last.key]?.completedAt
    ? last.key
    : keys.find((k) => !progress[k]?.completedAt) ?? keys[0];
  const label = last ? "이어서 학습" : "학습 시작";

  return (
    <div className="card dark" style={{ gridColumn: "span 4", padding: 28, display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <span className="label" style={{ color: "var(--dark-muted)" }}>My progress</span>
        <span style={{ fontSize: 12, color: "var(--dark-muted)" }}>
          {user ? "계정에 저장됨" : authEnabled ? "이 브라우저에 저장 · 로그인하면 동기화" : "이 브라우저에 저장"}
        </span>
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
        <span style={{ fontSize: 48, fontWeight: 500, letterSpacing: "-0.04em", lineHeight: 1 }}>{pct}</span>
        <span style={{ fontSize: 18, color: "var(--dark-muted)" }}>%</span>
        <span style={{ marginLeft: "auto", fontSize: 13, color: "var(--dark-muted)" }}>{done} / {keys.length} 레슨</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(10, minmax(0, 1fr))", gap: 4 }} aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} style={{ height: 20, borderRadius: 4, background: i < Math.round(pct / 10) ? "var(--accent)" : "var(--dark-line)" }} />
        ))}
      </div>
      {next && (
        <Link href={`/learn/${next}`} style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", gap: 12, paddingTop: 16, borderTop: "1px solid var(--dark-line)", fontSize: 14 }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {label} <span style={{ color: "var(--dark-muted)" }}>· {titles[next]?.phase} · {titles[next]?.lesson}</span>
          </span>
          <span>→</span>
        </Link>
      )}
    </div>
  );
}
