import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

const ROOT = path.join(process.cwd(), "content");

export type LessonMeta = { id: string; title: string; minutes?: number };
export type PhaseMeta = { id: string; title: string; desc?: string; source?: string; lessons: LessonMeta[] };
export type Curriculum = { title: string; topic: string; tagline: string; phases: PhaseMeta[] };

export type ChoiceQuestion = {
  type?: "choice";
  stage: "pre" | "check" | "post";
  question: string;
  options: string[];
  answer: number;
  explain?: string;
};
export type ReflectQuestion = { type: "reflect"; label: string; question: string; hint?: string; answer: string[] };
export type QuizQuestion = ChoiceQuestion | ReflectQuestion;

export type CodeRole = "main" | "new" | "vendored";
export type CodeFile = { name: string; role: CodeRole; from?: string; source: string };

export type Lesson = LessonMeta & {
  phase: PhaseMeta;
  index: number;
  html: string;
  subtitle?: string;
  run?: string;
  slides: string[]; // /content-assets/... URL
  code: CodeFile[];
  quiz: QuizQuestion[];
  prev: { phase: string; lesson: string } | null;
  next: { phase: string; lesson: string } | null;
};

export type LessonStatus = "live" | "planned";

const lessonDir = (phaseId: string, lessonId: string) => path.join(ROOT, "phases", phaseId, lessonId);

function read(...p: string[]): string | null {
  const file = path.join(ROOT, ...p);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
}

function list(dir: string, re: RegExp): string[] {
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => re.test(f)).sort() : [];
}

/** dir 아래 모든 파일의 상대 경로 (POSIX 구분자) */
function walk(dir: string, rel = ""): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? walk(path.join(dir, e.name), r) : e.isFile() ? [r] : [];
  });
}

export function getCurriculum(): Curriculum {
  return JSON.parse(read("curriculum.json") ?? "{}");
}

/** lesson.md가 있으면 공개(live), 없으면 준비중(planned) */
export function lessonStatus(phaseId: string, lessonId: string): LessonStatus {
  return fs.existsSync(path.join(lessonDir(phaseId, lessonId), "lesson.md")) ? "live" : "planned";
}

export function slideCount(phaseId: string, lessonId: string): number {
  return list(path.join(lessonDir(phaseId, lessonId), "slides"), /\.svg$/i).length;
}

export function phaseStats(phase: PhaseMeta) {
  const live = phase.lessons.filter((l) => lessonStatus(phase.id, l.id) === "live").length;
  const minutes = phase.lessons.reduce((s, l) => s + (l.minutes ?? 0), 0);
  const slides = phase.lessons.reduce((s, l) => s + slideCount(phase.id, l.id), 0);
  return { live, total: phase.lessons.length, hours: minutes ? Math.max(1, Math.round(minutes / 60)) : 0, slides };
}

function flatLessons(c: Curriculum) {
  return c.phases.flatMap((p) => p.lessons.map((l) => ({ phase: p.id, lesson: l.id })));
}

type MetaFile = { subtitle?: string; run?: string; files?: { name: string; role: CodeRole; from?: string }[] };

export function getLesson(phaseId: string, lessonId: string): Lesson | null {
  const c = getCurriculum();
  const phase = c.phases.find((p) => p.id === phaseId);
  const meta = phase?.lessons.find((l) => l.id === lessonId);
  const md = read("phases", phaseId, lessonId, "lesson.md");
  if (!phase || !meta || md === null) return null;

  const dir = lessonDir(phaseId, lessonId);
  const m: MetaFile = JSON.parse(read("phases", phaseId, lessonId, "meta.json") ?? "{}");

  // 코드: 하위 폴더까지 전부. meta.json의 역할을 따르고, 없으면 main.py 먼저
  const names = walk(path.join(dir, "code"));
  const roleOf = new Map((m.files ?? []).map((f) => [f.name, f]));
  const code: CodeFile[] = names
    .map((name) => {
      const f = roleOf.get(name);
      return { name, role: f?.role ?? (name === "main.py" ? "main" : "new"), from: f?.from, source: fs.readFileSync(path.join(dir, "code", name), "utf8") };
    })
    .sort((a, b) => {
      const order = { main: 0, new: 1, vendored: 2 } as const;
      const depth = (n: string) => n.split("/").length;
      return order[a.role] - order[b.role] || depth(a.name) - depth(b.name) || a.name.localeCompare(b.name);
    });

  const live = flatLessons(c).filter((x) => lessonStatus(x.phase, x.lesson) === "live");
  const pos = live.findIndex((x) => x.phase === phaseId && x.lesson === lessonId);
  const quizRaw = read("phases", phaseId, lessonId, "quiz.json");

  return {
    ...meta,
    phase,
    index: phase.lessons.indexOf(meta),
    html: marked.parse(md, { async: false }) as string,
    subtitle: m.subtitle,
    run: m.run,
    slides: list(path.join(dir, "slides"), /\.svg$/i).map((f) => `/content-assets/${phaseId}/${lessonId}/slides/${f}`),
    code,
    quiz: quizRaw ? (JSON.parse(quizRaw).questions ?? []) : [],
    prev: pos > 0 ? live[pos - 1] : null,
    next: pos >= 0 && pos < live.length - 1 ? live[pos + 1] : null,
  };
}

export function allLessonParams() {
  return flatLessons(getCurriculum()).filter((x) => lessonStatus(x.phase, x.lesson) === "live");
}

/** 슬라이드 정적 경로 목록 (content-assets 라우트용) */
export function allSlideParams() {
  return allLessonParams().flatMap((x) =>
    list(path.join(lessonDir(x.phase, x.lesson), "slides"), /\.svg$/i).map((f) => ({ path: [x.phase, x.lesson, "slides", f] })),
  );
}

/** content/phases 아래 slides/*.svg 만 읽는다 (경로 탈출 방지) */
export function readSlide(parts: string[]): Buffer | null {
  if (parts.length !== 4 || parts[2] !== "slides" || !/^[\w.-]+\.svg$/i.test(parts[3])) return null;
  if (parts.some((p) => p.includes("..") || p.includes("/") || p.includes("\\"))) return null;
  const file = path.join(ROOT, "phases", ...parts);
  if (!file.startsWith(path.join(ROOT, "phases") + path.sep) || !fs.existsSync(file)) return null;
  return fs.readFileSync(file);
}

export const pad = (n: number) => String(n).padStart(2, "0");
