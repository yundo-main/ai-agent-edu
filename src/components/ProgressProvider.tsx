"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { LocalProgressStore } from "@/lib/progress/local";
import { RemoteProgressStore } from "@/lib/progress/remote";
import { mergeProgress, type LessonKey, type LessonRecord, type Progress } from "@/lib/progress/store";
import { getSupabase, supabaseEnabled } from "@/lib/supabase/client";

type Ctx = {
  progress: Progress;
  ready: boolean;
  user: User | null;
  authEnabled: boolean;
  syncError: string | null;
  setComplete: (key: LessonKey, done: boolean) => void;
  markReflected: (key: LessonKey) => void;
  markViewed: (key: LessonKey) => void;
  signOut: () => Promise<void>;
};

const ProgressContext = createContext<Ctx | null>(null);

export function useProgress(): Ctx {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside <ProgressProvider>");
  return ctx;
}

/**
 * 진도 상태를 앱 전체에 공급한다.
 * - 항상 브라우저(local)에 저장
 * - 로그인 상태면 Supabase(remote)에도 저장. 로그인 직후 한 번 local·remote 를 합쳐 양쪽에 맞춘다
 */
export default function ProgressProvider({ children }: { children: React.ReactNode }) {
  const local = useMemo(() => new LocalProgressStore(), []);
  const [progress, setProgress] = useState<Progress>({});
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const remote = useRef<RemoteProgressStore | null>(null);
  const progressRef = useRef<Progress>({});
  progressRef.current = progress;

  // 1) 브라우저 기록 불러오기
  useEffect(() => {
    local.load().then((p) => { setProgress(p); setReady(true); });
  }, [local]);

  // 2) 로그인 상태 추적 + 로그인 시 동기화
  useEffect(() => {
    const db = getSupabase();
    if (!db) return;

    const attach = async (u: User | null) => {
      setUser(u);
      if (!u) { remote.current = null; return; }
      const store = new RemoteProgressStore(db, u.id);
      try {
        const merged = mergeProgress(await local.load(), await store.load());
        await store.saveAll(merged);
        await local.saveAll(merged);
        remote.current = store;
        setProgress(merged);
        setSyncError(null);
      } catch (e) {
        setSyncError(e instanceof Error ? e.message : "동기화 실패");
      }
    };

    db.auth.getUser().then(({ data }) => attach(data.user));
    const { data: sub } = db.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") attach(session?.user ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [local]);

  const update = useCallback((key: LessonKey, change: (r: LessonRecord) => LessonRecord) => {
    const next = change(progressRef.current[key] ?? {});
    setProgress((p) => ({ ...p, [key]: next }));
    local.save(key, next);
    remote.current?.save(key, next).catch((e) => setSyncError(e instanceof Error ? e.message : "저장 실패"));
  }, [local]);

  const value: Ctx = {
    progress,
    ready,
    user,
    authEnabled: supabaseEnabled,
    syncError,
    setComplete: (key, done) => update(key, (r) => ({ ...r, completedAt: done ? Date.now() : undefined })),
    markReflected: (key) => update(key, (r) => (r.reflectedAt ? r : { ...r, reflectedAt: Date.now() })),
    markViewed: (key) => update(key, (r) => ({ ...r, viewedAt: Date.now() })),
    signOut: async () => { await getSupabase()?.auth.signOut(); },
  };

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}
