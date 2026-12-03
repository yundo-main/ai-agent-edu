/** 진도 데이터: 레슨 키("phase/lesson") → 시각(ms). 저장소(브라우저·서버)와 무관한 공통 형식 */
export type LessonKey = string;

export type LessonRecord = {
  completedAt?: number; // "완료" 버튼
  reflectedAt?: number; // 생각해보기 정답 확인
  viewedAt?: number; // 마지막으로 본 시각
};

export type Progress = Record<LessonKey, LessonRecord>;

export interface ProgressStore {
  load(): Promise<Progress>;
  save(key: LessonKey, record: LessonRecord): Promise<void>;
  saveAll?(progress: Progress): Promise<void>;
}

export const lessonKey = (phase: string, lesson: string): LessonKey => `${phase}/${lesson}`;

const maxOf = (a?: number, b?: number) => (a === undefined ? b : b === undefined ? a : Math.max(a, b));

/** 두 기록을 합칠 때는 항목별로 더 최근 값을 쓴다 (완료 취소는 completedAt 을 지워서 표현) */
export function mergeRecord(a: LessonRecord = {}, b: LessonRecord = {}): LessonRecord {
  return {
    completedAt: maxOf(a.completedAt, b.completedAt),
    reflectedAt: maxOf(a.reflectedAt, b.reflectedAt),
    viewedAt: maxOf(a.viewedAt, b.viewedAt),
  };
}

export function mergeProgress(a: Progress, b: Progress): Progress {
  const out: Progress = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = mergeRecord(out[k], v);
  return out;
}

/** 가장 최근에 본 레슨 */
export function lastViewed(p: Progress): { key: LessonKey; at: number } | null {
  let best: { key: LessonKey; at: number } | null = null;
  for (const [key, r] of Object.entries(p)) if (r.viewedAt && (!best || r.viewedAt > best.at)) best = { key, at: r.viewedAt };
  return best;
}

export function completedCount(p: Progress, keys: LessonKey[]): number {
  return keys.filter((k) => p[k]?.completedAt).length;
}

export function percent(p: Progress, keys: LessonKey[]): number {
  return keys.length ? Math.round((completedCount(p, keys) / keys.length) * 100) : 0;
}
