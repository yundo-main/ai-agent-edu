"use client";

import Link from "next/link";
import { useState } from "react";
import { useProgress } from "./ProgressProvider";
import { getSupabase } from "@/lib/supabase/client";

export default function LoginForm() {
  const { authEnabled, user, signOut } = useProgress();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState("");

  if (!authEnabled) {
    return (
      <div style={{ padding: 20, borderRadius: 16, border: "1px dashed var(--line)", display: "flex", flexDirection: "column", gap: 10 }}>
        <strong style={{ fontSize: 15 }}>로그인이 아직 설정되지 않았어요</strong>
        <span className="muted" style={{ fontSize: 14, lineHeight: 1.6 }}>
          관리자가 <code>.env</code>에 Supabase 값을 넣으면 로그인이 켜져요 (<code>docs/AUTH.md</code>). 그 전까지 진도는 이 브라우저에 저장돼요.
        </span>
        <Link href="/dashboard" className="btn primary" style={{ alignSelf: "flex-start" }}>내 학습 보기 →</Link>
      </div>
    );
  }

  if (user) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <span className="muted" style={{ fontSize: 15 }}>{user.email ?? "계정"}으로 로그인되어 있어요.</span>
        <div style={{ display: "flex", gap: 8 }}>
          <Link href="/dashboard" className="btn primary">내 학습 보기 →</Link>
          <button className="btn" onClick={() => signOut()}>로그아웃</button>
        </div>
      </div>
    );
  }

  const redirectTo = () => `${window.location.origin}/auth/callback?next=/dashboard`;

  const github = async () => {
    const { error } = await getSupabase()!.auth.signInWithOAuth({ provider: "github", options: { redirectTo: redirectTo() } });
    if (error) { setState("error"); setMessage(error.message); }
  };

  const magic = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const { error } = await getSupabase()!.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    if (error) { setState("error"); setMessage(error.message); }
    else setState("sent");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 420 }}>
      <button className="btn primary" style={{ justifyContent: "center" }} onClick={github}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" /></svg>
        GitHub로 계속하기
      </button>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }} className="muted">
        <span style={{ flex: 1, height: 1, background: "var(--line)" }} /><span style={{ fontSize: 12 }}>또는 이메일</span><span style={{ flex: 1, height: 1, background: "var(--line)" }} />
      </div>
      <form onSubmit={magic} style={{ display: "flex", gap: 8 }}>
        <label htmlFor="email" className="sr-only">이메일</label>
        <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com"
          style={{ flex: 1, minWidth: 0, padding: "14px 16px", borderRadius: 12, border: "1px solid var(--line)", font: "inherit", fontSize: 14, background: "var(--card)" }} />
        <button className="btn" type="submit" disabled={state === "sending"}>{state === "sending" ? "보내는 중" : "링크 받기"}</button>
      </form>
      {state === "sent" && <p style={{ margin: 0, fontSize: 14 }}>메일로 로그인 링크를 보냈어요. 메일함을 확인하세요.</p>}
      {state === "error" && <p role="alert" style={{ margin: 0, fontSize: 14, color: "#b42318" }}>로그인하지 못했어요: {message}</p>}
    </div>
  );
}
