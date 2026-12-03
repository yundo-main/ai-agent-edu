import Link from "next/link";
import { notFound } from "next/navigation";
import GridBoard from "@/components/ui/GridBoard";
import LessonTabs from "@/components/LessonTabs";
import TutorChat from "@/components/TutorChat";
import LessonNav from "@/components/LessonNav";
import CompleteButton from "@/components/CompleteButton";
import { lessonKey } from "@/lib/progress/store";
import { getLesson, getCurriculum, allLessonParams, lessonStatus, pad } from "@/lib/content";

type Params = { phase: string; lesson: string };

export function generateStaticParams(): Params[] {
  return allLessonParams().map((x) => ({ phase: x.phase, lesson: x.lesson }));
}

export const dynamicParams = false;

export default async function LessonPage({ params }: { params: Promise<Params> }) {
  const { phase: phaseId, lesson: lessonId } = await params;
  const lesson = getLesson(phaseId, lessonId);
  if (!lesson) notFound();

  const c = getCurriculum();
  const phaseNo = c.phases.findIndex((p) => p.id === phaseId) + 1;
  const { phase } = lesson;
  const key = lessonKey(phaseId, lessonId);

  return (
    <GridBoard wide>
      <header className="topbar" style={{ padding: "10px 22px 10px 10px" }}>
        <Link href="/#curriculum" aria-label="커리큘럼으로" style={{ width: 44, height: 44, borderRadius: "50%", background: "var(--bg)", display: "grid", placeItems: "center" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        </Link>
        <div style={{ display: "flex", flexDirection: "column", gap: 2, flex: 1, minWidth: 200 }}>
          <span className="muted" style={{ fontSize: 12 }}>Phase {pad(phaseNo)} · {phase.title} · Lesson {lesson.id.slice(0, 2)}</span>
          <span style={{ fontSize: 16, fontWeight: 600 }}>{lesson.title}</span>
        </div>
      </header>

      <div className="bento" style={{ alignItems: "start" }}>
        <LessonNav
          phaseId={phase.id}
          phaseLabel={`Phase ${pad(phaseNo)} · ${phase.title}`}
          current={lessonId}
          items={phase.lessons.map((l) => ({ id: l.id, title: l.title, live: lessonStatus(phase.id, l.id) === "live" }))}
        />

        <main className="card" style={{ gridColumn: "span 6", padding: 12, display: "flex", flexDirection: "column", minWidth: 0, minHeight: 760 }}>
          <LessonTabs title={lesson.title} subtitle={lesson.subtitle} minutes={lesson.minutes} html={lesson.html} slides={lesson.slides} code={lesson.code} run={lesson.run} quiz={lesson.quiz} lessonKey={key} />
          <div style={{ marginTop: "auto", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, paddingTop: 16 }}>
            <CompleteButton lessonKey={key} />
            {lesson.prev ? (
              <Link href={`/learn/${lesson.prev.phase}/${lesson.prev.lesson}`} style={{ padding: "16px 20px", borderRadius: 16, background: "var(--bg)", fontSize: 14 }}>← 이전 레슨</Link>
            ) : <span />}
            {lesson.next ? (
              <Link href={`/learn/${lesson.next.phase}/${lesson.next.lesson}`} style={{ padding: "16px 20px", borderRadius: 16, background: "var(--ink)", color: "#fff", fontSize: 14, fontWeight: 600, textAlign: "right" }}>다음 레슨 →</Link>
            ) : <span />}
          </div>
        </main>

        <TutorChat />
      </div>
    </GridBoard>
  );
}
