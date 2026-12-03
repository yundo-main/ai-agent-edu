import GridBoard from "@/components/ui/GridBoard";
import TopBar from "@/components/TopBar";
import LoginForm from "@/components/LoginForm";
import { getCurriculum } from "@/lib/content";

export const metadata = { title: "로그인" };

export default function LoginPage() {
  const c = getCurriculum();
  return (
    <GridBoard>
      <TopBar title={c.title} active="dashboard" />
      <section className="bento">
        <div className="card" style={{ gridColumn: "span 7", padding: 48, display: "flex", flexDirection: "column", gap: 24, minHeight: 420 }}>
          <span className="label">Sign in</span>
          <h1 style={{ margin: 0, fontSize: "clamp(30px, 4vw, 40px)", fontWeight: 600, letterSpacing: "-0.03em", lineHeight: 1.2, wordBreak: "keep-all" }}>로그인하고<br /><span style={{ color: "var(--faint)" }}>어디서든 이어서 학습하세요</span></h1>
          <LoginForm />
        </div>
        <div className="card" style={{ gridColumn: "span 5", padding: 32, display: "flex", flexDirection: "column", gap: 16 }}>
          <span className="label">로그인하면</span>
          {[
            ["진도 동기화", "다른 기기·브라우저에서도 완료한 레슨이 그대로 보여요."],
            ["기존 기록 보존", "로그인 전에 이 브라우저에 쌓인 진도도 합쳐서 올라가요."],
            ["GitHub · Google · 이메일", "쓰던 계정으로 바로 시작해요. 비밀번호를 따로 만들 필요가 없어요."],
            ["로그인 없이도", "진도는 이 브라우저에 저장돼요. 로그인은 선택이에요."],
          ].map(([t, d]) => (
            <div key={t} style={{ padding: 18, borderRadius: 16, background: "var(--bg)", display: "flex", flexDirection: "column", gap: 6 }}>
              <strong style={{ fontSize: 15, fontWeight: 600 }}>{t}</strong>
              <span className="muted" style={{ fontSize: 14, lineHeight: 1.6 }}>{d}</span>
            </div>
          ))}
        </div>
      </section>
    </GridBoard>
  );
}
