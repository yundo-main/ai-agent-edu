"use client";

import Link from "next/link";
import { useProgress } from "./ProgressProvider";

export default function UserMenu() {
  const { user, authEnabled, signOut } = useProgress();

  if (authEnabled && user) {
    const name = (user.user_metadata?.user_name as string | undefined) ?? user.email?.split("@")[0] ?? "내 계정";
    return (
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <Link href="/dashboard" className="btn" style={{ border: 0, padding: "11px 14px" }} title={user.email ?? undefined}>{name}</Link>
        <button className="btn" style={{ padding: "11px 14px" }} onClick={() => signOut()}>로그아웃</button>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", gap: 6 }}>
      <Link href="/login" className="btn" style={{ border: 0, padding: "11px 16px" }}>로그인</Link>
      <Link href="/dashboard" className="btn primary" style={{ padding: "11px 16px" }}>내 학습</Link>
    </div>
  );
}
