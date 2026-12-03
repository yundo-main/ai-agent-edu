"use client";

import Link from "next/link";
import { useProgress } from "./ProgressProvider";
import { completedCount, lastViewed, percent } from "@/lib/progress/store";

export type DashPhase = { id: string; no: string; title: string; lessons: { key: string; id: string; title: string }[] };

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.round(h / 24)}일 전`;
};

export default function Dashboard({ phases }: { phases: DashPhase[] }) {
  const { progress, ready, user, authEnabled, syncError } = useProgress();
  const all = phases.flatMap((p) => p.lessons.map((l) => ({ ...l, phase: p })));
  const keys = all.map((l) => l.key);
  const pct = percent(progress, keys);
  const done = completedCount(progress, keys);
  const reflected = keys.filter((k) => progress[k]?.reflectedAt).length;
  const recent = all
    .filter((l) => progress[l.key]?.viewedAt)
    .sort((a, b) => (progress[b.key].viewedAt ?? 0) - (progress[a.key].viewedAt ?? 0))
    .slice(0, 5);
  // 마지막으로 본 레슨이 미완료면 그것, 아니면 첫 미완료 레슨 (홈 카드와 같은 규칙)
  const last = lastViewed(progress);
  const next = (last && !progress[last.key]?.completedAt && all.find((l) => l.key === last.key)) || all.find((l) => !progress[l.key]?.completedAt);

  return (
    <section className="bento" aria-busy={!ready}>
      <div className="card" style={{ gridColumn: "span 8", padding: 40, display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <span className="label">My learning</span>
          <span className="muted" style={{ fontSize: 13 }}>
            {user ? `${user.email ?? "계정"} · 계정에 저장됨` : authEnabled ? <>이 브라우저에 저장 · <Link href="/login" style={{ textDecoration: "underline" }}>로그인하면 동기화</Link></> : "이 브라우저에 저장"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 72, fontWeight: 500, letterSpacing: "-0.05em", lineHeight: 1 }}>{pct}</span>
          <span className="muted" style={{ fontSize: 22 }}>%</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          {[["완료한 레슨", `${done} / ${keys.length}`], ["생각해보기 확인", `${reflected}개 레슨`], ["학습한 과정", `${phases.filter((p) => p.lessons.some((l) => progress[l.key]?.viewedAt)).length} / ${phases.length}`]].map(([k, v]) => (
            <div key={k} style={{ padding: 18, borderRadius: 16, background: "var(--bg)", display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="muted" style={{ fontSize: 12 }}>{k}</span>
              <span style={{ fontSize: 22, fontWeight: 500, letterSpacing: "-0.02em" }}>{v}</span>
            </div>
          ))}
        </div>
        {syncError && <p role="alert" style={{ margin: 0, fontSize: 13, color: "#b42318" }}>서버 동기화 오류: {syncError} (진도는 이 브라우저에 계속 저장돼요)</p>}
      </div>

      <div className="card dark" style={{ gridColumn: "span 4", padding: 28, display: "flex", flexDirection: "column", gap: 14 }}>
        <span className="label" style={{ color: "var(--dark-muted)" }}>Up next</span>
        {next ? (
          <>
            <span style={{ fontSize: 13, color: "var(--dark-muted)" }}>Phase {next.phase.no} · {next.phase.title}</span>
            <span style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.35 }}>{next.title}</span>
            <Link href={`/learn/${next.key}`} className="btn" style={{ marginTop: "auto", alignSelf: "flex-start", background: "#fff", color: "var(--ink)", borderColor: "#fff" }}>이어서 학습 →</Link>
          </>
        ) : (
          <span style={{ fontSize: 22, fontWeight: 600 }}>모든 레슨을 완료했어요</span>
        )}
      </div>

      <div className="card" style={{ gridColumn: "span 7", padding: 28, display: "flex", flexDirection: "column", gap: 16 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>과정별 진도</h2>
        {phases.map((p) => {
          const pk = p.lessons.map((l) => l.key);
          const pp = percent(progress, pk);
          return (
            <Link key={p.id} href={`/learn/${p.id}/${p.lessons[0]?.id ?? ""}`} style={{ display: "grid", gridTemplateColumns: "56px 1fr 72px", alignItems: "center", gap: 14, padding: "12px 4px", borderTop: "1px solid var(--line)" }}>
              <span className="label">P{p.no}</span>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
                <span style={{ fontSize: 15, fontWeight: 500 }}>{p.title}</span>
                <div className="track"><i style={{ width: `${pp}%` }} /></div>
              </div>
              <span className="muted" style={{ fontFamily: "var(--font-mono)", fontSize: 12, textAlign: "right" }}>{completedCount(progress, pk)}/{pk.length}</span>
            </Link>
          );
        })}
      </div>

      <div className="card" style={{ gridColumn: "span 5", padding: 28, display: "flex", flexDirection: "column", gap: 12 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>최근 학습</h2>
        {recent.length === 0 && <p className="muted" style={{ margin: 0, fontSize: 14 }}>아직 본 레슨이 없어요.</p>}
        {recent.map((l) => (
          <Link key={l.key} href={`/learn/${l.key}`} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 14px", borderRadius: 14, background: "var(--bg)" }}>
            <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
              <span className="muted" style={{ fontSize: 12 }}>{l.phase.title}</span>
              <span style={{ fontSize: 14, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{progress[l.key]?.completedAt ? "✓ " : ""}{l.title}</span>
            </span>
            <span className="muted" style={{ fontSize: 12, flexShrink: 0 }}>{ago(progress[l.key].viewedAt!)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
