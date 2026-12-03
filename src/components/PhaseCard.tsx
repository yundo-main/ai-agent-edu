"use client";

import Link from "next/link";
import BentoCard from "./ui/BentoCard";
import { useProgress } from "./ProgressProvider";
import { percent } from "@/lib/progress/store";

type Props = {
  phaseId: string;
  title: string;
  desc?: string;
  no: string;
  span: number;
  firstLesson?: string;
  liveKeys: string[];
  stats: { total: number; hours: number; slides: number };
};

export default function PhaseCard({ phaseId, title, desc, no, span, firstLesson, liveKeys, stats }: Props) {
  const { progress } = useProgress();
  const ready = liveKeys.length === 0;
  const pct = percent(progress, liveKeys);
  const touched = liveKeys.some((k) => progress[k]?.viewedAt || progress[k]?.completedAt);
  const active = touched && pct < 100;
  const status = ready ? "준비중" : pct === 100 ? "완료" : active ? "학습중" : "공개";

  const body = (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span className="label" style={{ color: "inherit", opacity: 0.6 }}>Phase {no}</span>
        <span style={{ fontSize: 12, fontWeight: 500, opacity: 0.7 }}>{status}</span>
      </div>
      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
        <span style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.4, letterSpacing: "-0.01em" }}>{title}</span>
        {desc && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, opacity: 0.7 }}>{desc}</p>}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, opacity: 0.6 }}>
          <span>레슨 {stats.total}개 · {stats.hours ? `약 ${stats.hours}시간` : `슬라이드 ${stats.slides}장`}</span>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>{pct}%</span>
        </div>
        <div className="track"><i style={{ width: `${pct}%` }} /></div>
      </div>
    </>
  );
  const inner = { padding: 24, height: "100%", display: "flex", flexDirection: "column" as const, gap: 24 };
  return (
    <BentoCard span={span} tone={active ? "dark" : ready ? "ghost" : "light"} style={{ padding: 0, minHeight: active ? 224 : 192 }}>
      {ready || !firstLesson ? <div style={inner}>{body}</div> : <Link href={`/learn/${phaseId}/${firstLesson}`} style={inner}>{body}</Link>}
    </BentoCard>
  );
}
