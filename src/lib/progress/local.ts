import type { LessonKey, LessonRecord, Progress, ProgressStore } from "./store";

const KEY = "aee.progress.v1";

/** 비로그인 저장소: 이 브라우저에만 남는다. 저장소를 쓸 수 없는 환경이면 조용히 메모리로만 동작 */
export class LocalProgressStore implements ProgressStore {
  private memory: Progress = {};

  private read(): Progress {
    try {
      const raw = window.localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as Progress) : this.memory;
    } catch {
      return this.memory;
    }
  }

  private write(p: Progress) {
    this.memory = p;
    try { window.localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 사생활 보호 모드 등 */ }
  }

  async load() {
    return this.read();
  }

  async save(key: LessonKey, record: LessonRecord) {
    this.write({ ...this.read(), [key]: record });
  }

  async saveAll(p: Progress) {
    this.write(p);
  }
}
