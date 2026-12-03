import type { SupabaseClient } from "@supabase/supabase-js";
import type { LessonKey, LessonRecord, Progress, ProgressStore } from "./store";

type Row = {
  lesson_key: string;
  completed_at: string | null;
  reflected_at: string | null;
  viewed_at: string | null;
};

const toMs = (s: string | null) => (s ? Date.parse(s) : undefined);
const toIso = (n?: number) => (n === undefined ? null : new Date(n).toISOString());

/** 로그인 저장소: Supabase lesson_progress 테이블 (RLS로 본인 행만 접근) */
export class RemoteProgressStore implements ProgressStore {
  constructor(private db: SupabaseClient, private userId: string) {}

  async load(): Promise<Progress> {
    const { data, error } = await this.db.from("lesson_progress").select("lesson_key, completed_at, reflected_at, viewed_at");
    if (error) throw error;
    const out: Progress = {};
    for (const r of (data ?? []) as Row[]) {
      out[r.lesson_key] = { completedAt: toMs(r.completed_at), reflectedAt: toMs(r.reflected_at), viewedAt: toMs(r.viewed_at) };
    }
    return out;
  }

  private row(key: LessonKey, r: LessonRecord) {
    return {
      user_id: this.userId,
      lesson_key: key,
      completed_at: toIso(r.completedAt),
      reflected_at: toIso(r.reflectedAt),
      viewed_at: toIso(r.viewedAt),
      updated_at: new Date().toISOString(),
    };
  }

  async save(key: LessonKey, record: LessonRecord) {
    const { error } = await this.db.from("lesson_progress").upsert(this.row(key, record), { onConflict: "user_id,lesson_key" });
    if (error) throw error;
  }

  async saveAll(p: Progress) {
    const rows = Object.entries(p).map(([k, r]) => this.row(k, r));
    if (!rows.length) return;
    const { error } = await this.db.from("lesson_progress").upsert(rows, { onConflict: "user_id,lesson_key" });
    if (error) throw error;
  }
}
