import GridBoard from "@/components/ui/GridBoard";
import TopBar from "@/components/TopBar";
import Dashboard, { type DashPhase } from "@/components/Dashboard";
import { getCurriculum, lessonStatus, pad } from "@/lib/content";
import { lessonKey } from "@/lib/progress/store";

export const metadata = { title: "내 학습" };

export default function DashboardPage() {
  const c = getCurriculum();
  const phases: DashPhase[] = c.phases.map((p, i) => ({
    id: p.id,
    no: pad(i + 1),
    title: p.title,
    lessons: p.lessons
      .filter((l) => lessonStatus(p.id, l.id) === "live")
      .map((l) => ({ key: lessonKey(p.id, l.id), id: l.id, title: l.title })),
  }));
  return (
    <GridBoard>
      <TopBar title={c.title} active="dashboard" />
      <Dashboard phases={phases} />
    </GridBoard>
  );
}
