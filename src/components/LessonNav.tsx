"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useProgress } from "./ProgressProvider";
import { lessonKey } from "@/lib/progress/store";

type Item = { id: string; title: string; live: boolean };

/** 레슨 화면 왼쪽 목록: 완료 표시 + 이 레슨을 '봤음'으로 기록 */
export default function LessonNav({ phaseId, phaseLabel, current, items }: { phaseId: string; phaseLabel: string; current: string; items: Item[] }) {
  const { progress, markViewed, ready } = useProgress();

  useEffect(() => {
    if (ready) markViewed(lessonKey(phaseId, current));
    // 레슨이 바뀔 때만 기록
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, phaseId, current]);

  const done = items.filter((l) => progress[lessonKey(phaseId, l.id)]?.completedAt).length;
  const liveCount = items.filter((l) => l.live).length;

  return (
    <aside className="card" style={{ gridColumn: "span 3", padding: 16, display: "flex", flexDirection: "column", gap: 4 }}>
      <div style={{ padding: "8px 12px 12px", display: "flex", flexDirection: "column", gap: 10 }}>
        <span className="muted" style={{ fontSize: 13, fontWeight: 600 }}>{phaseLabel}</span>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div className="track" style={{ flex: 1 }}><i style={{ width: `${liveCount ? (done / liveCount) * 100 : 0}%` }} /></div>
          <span className="muted" style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>{done}/{liveCount}</span>
        </div>
      </div>
      {items.map((l) => {
        const now = l.id === current;
        const completed = Boolean(progress[lessonKey(phaseId, l.id)]?.completedAt);
        const badge: React.CSSProperties = {
          width: 24, height: 24, flexShrink: 0, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 600,
          background: completed ? "var(--ink)" : now ? "var(--accent)" : "var(--bg)",
          color: completed || now ? "#fff" : "var(--muted)",
        };
        const row = (
          <>
            <span style={badge} aria-hidden="true">{completed ? "✓" : l.id.slice(0, 2)}</span>
            <span style={{ flex: 1, fontSize: 14 }}>{l.title}</span>
            {completed && <span className="sr-only">완료</span>}
            {!l.live && <span className="muted" style={{ fontSize: 11 }}>준비중</span>}
          </>
        );
        const style: React.CSSProperties = {
          display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 14,
          background: now ? "color-mix(in srgb, var(--accent) 12%, transparent)" : undefined,
          fontWeight: now ? 600 : undefined,
          color: !l.live ? "var(--faint)" : completed && !now ? "var(--muted)" : undefined,
        };
        return l.live ? (
          <Link key={l.id} href={`/learn/${phaseId}/${l.id}`} style={style} aria-current={now ? "page" : undefined}>{row}</Link>
        ) : (
          <div key={l.id} style={style}>{row}</div>
        );
      })}
    </aside>
  );
}
