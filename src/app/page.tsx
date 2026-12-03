import Link from "next/link";
import GridBoard from "@/components/ui/GridBoard";
import BentoCard from "@/components/ui/BentoCard";
import TopBar from "@/components/TopBar";
import PhaseCard from "@/components/PhaseCard";
import ProgressCard from "@/components/ProgressCard";
import { getCurriculum, phaseStats, allLessonParams, lessonStatus, pad } from "@/lib/content";
import { lessonKey } from "@/lib/progress/store";

const FEATURES = [
  { title: "슬라이드", desc: "단계마다 정리된 16:9 슬라이드로 개념을 먼저 잡아요.", icon: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14zM20 17v4H6.5" },
  { title: "실습 코드", desc: "진입점·새 층·vendored 모듈을 나눠 보고 실행 명령을 복사해요.", icon: "M8 6l-6 6 6 6M16 6l6 6-6 6" },
  { title: "생각해보기", desc: "단계마다 질문과 힌트, 정답으로 이해도를 확인해요.", icon: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" },
  { title: "AI 튜터", desc: "지금 보는 레슨 내용을 아는 튜터에게 질문해요.", icon: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" },
];

// 벤토 배치: 6·3·3 / 4·4·4 / 6·6 반복
const SPANS = [6, 3, 3, 4, 4, 4, 6, 6];

export default function Home() {
  const c = getCurriculum();
  const lessonCount = c.phases.reduce((s, p) => s + p.lessons.length, 0);
  const live = allLessonParams();
  const liveKeys = live.map((x) => lessonKey(x.phase, x.lesson));
  const titles = Object.fromEntries(
    c.phases.flatMap((p) => p.lessons.map((l) => [lessonKey(p.id, l.id), { phase: p.title, lesson: l.title }])),
  );

  return (
    <GridBoard>
      <TopBar title={c.title} />

      <section className="bento">
        <BentoCard span={8} rows={2} style={{ padding: 48, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 48, minHeight: 384 }}>
          <span className="label">Learn by building</span>
          <div>
            <h1 style={{ margin: 0, fontWeight: 600, fontSize: "clamp(36px, 5vw, 52px)", lineHeight: 1.15, letterSpacing: "-0.035em" }}>
              {c.topic},<br /><span style={{ color: "var(--faint)" }}>처음부터 직접 만들어요</span>
            </h1>
            <p style={{ margin: "20px 0 0", maxWidth: 480, fontSize: 16, lineHeight: 1.7, color: "var(--ink-2)" }}>{c.tagline}</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Link href="#curriculum" className="btn primary">커리큘럼 보기 →</Link>
            <Link href="/dashboard" className="btn">내 학습 보기</Link>
          </div>
        </BentoCard>

        <ProgressCard keys={liveKeys} titles={titles} />

        <BentoCard span={4} style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
          {[["Phases", c.phases.length], ["Lessons", lessonCount]].map(([k, v], i) => (
            <div key={k} style={{ padding: "24px 28px", display: "flex", flexDirection: "column", gap: 8, borderRight: i === 0 ? "1px solid var(--line)" : undefined }}>
              <span className="label">{k}</span>
              <span style={{ fontSize: 36, fontWeight: 500, letterSpacing: "-0.03em" }}>{v}</span>
            </div>
          ))}
        </BentoCard>

        {FEATURES.map((f) => (
          <BentoCard key={f.title} span={3} style={{ padding: "24px 24px 28px", display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ width: 36, height: 36, borderRadius: 10, border: "1px solid var(--line)", display: "grid", placeItems: "center" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={f.icon} /></svg>
            </span>
            <h3 style={{ margin: "8px 0 0", fontSize: 16, fontWeight: 600 }}>{f.title}</h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.65 }} className="muted">{f.desc}</p>
          </BentoCard>
        ))}
      </section>

      <section id="curriculum" className="bento" style={{ marginTop: 32 }}>
        <BentoCard span={12} style={{ padding: "24px 28px", display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em" }}>커리큘럼</h2>
          <span className="muted" style={{ fontSize: 14 }}>{c.phases.length}개 페이즈 · {lessonCount}개 레슨</span>
        </BentoCard>
        {c.phases.map((p, i) => (
          <PhaseCard
            key={p.id}
            phaseId={p.id}
            title={p.title}
            desc={p.desc}
            no={pad(i + 1)}
            span={SPANS[i % SPANS.length]}
            firstLesson={p.lessons.find((l) => lessonStatus(p.id, l.id) === "live")?.id}
            liveKeys={p.lessons.filter((l) => lessonStatus(p.id, l.id) === "live").map((l) => lessonKey(p.id, l.id))}
            stats={phaseStats(p)}
          />
        ))}
      </section>

      <footer className="footer">
        <span>© {new Date().getFullYear()} {c.title}</span>
        <span>문의 · 이용약관 · 개인정보처리방침</span>
      </footer>
    </GridBoard>
  );
}
