# Vercel 배포

GitHub 저장소(`yundo-main/ai-agent-edu`)를 Vercel에 연결하면 `main`에 푸시할 때마다 자동으로 배포된다.
Supabase 값이 없어도 사이트는 뜬다 (로그인만 꺼지고 진도는 브라우저에 저장).

## 1. Vercel에 가져오기 (최초 1회)

1. [vercel.com](https://vercel.com) → GitHub 계정으로 로그인
2. **Add New… → Project** → `yundo-main/ai-agent-edu` 선택 → **Import**
3. 설정은 기본값 그대로 둔다
   - Framework Preset: Next.js (자동 인식)
   - Build Command: `next build` · Install Command: `npm install` · Root Directory: `./`
4. **Deploy** → 몇 분 뒤 `https://<프로젝트>.vercel.app` 주소가 나온다

## 2. 로그인 켜기 (Supabase)

1. [supabase.com](https://supabase.com)에서 프로젝트를 만든다.
2. **SQL Editor**에서 `supabase/migrations/0001_progress.sql` → `0002_profiles_quiz_tutor.sql` 순서로 실행한다 (구조: `docs/DB.md`).
3. Vercel → 프로젝트 → **Settings → Environment Variables**에 두 값을 넣는다 (Production · Preview 모두 체크).

   | 이름 | 값 (Supabase → Project Settings → API) |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public 키 |

   anon 키는 브라우저에 공개되는 키이고, 데이터 보호는 RLS가 한다. **service_role 키는 지금 넣지 않는다.** AI 튜터(5단계)를 붙일 때만 `SUPABASE_SERVICE_ROLE_KEY`(`NEXT_PUBLIC_` 접두사 없이, 서버 전용)로 추가한다.
4. Supabase → **Authentication → URL Configuration**
   - Site URL: `https://<프로젝트>.vercel.app`
   - Redirect URLs: `https://<프로젝트>.vercel.app/auth/callback`, `http://localhost:3000/auth/callback`
   - Preview 배포에서도 로그인하려면: `https://*-<팀이름>.vercel.app/auth/callback`
5. **Authentication → Providers**
   - Email: 기본 켜짐 (매직링크)
   - GitHub: GitHub → Settings → Developer settings → OAuth Apps → New OAuth App
     - Homepage URL: `https://<프로젝트>.vercel.app`
     - Authorization callback URL: `https://<supabase프로젝트>.supabase.co/auth/v1/callback`
     - 발급된 Client ID / Secret을 Supabase GitHub provider에 입력
   - Google: [Google Cloud Console](https://console.cloud.google.com) → **APIs & Services**
     1. **OAuth consent screen** — 앱 이름 `Agent-edu`, 사용자 유형 External, 지원 이메일 입력.
        범위는 기본(`email`, `profile`, `openid`)만 쓴다. 테스트 중에는 테스트 사용자만 로그인할 수 있으니, 공개하려면 **게시(Publish)** 한다.
     2. **Credentials → Create credentials → OAuth client ID** → 유형 *Web application*
        - Authorized JavaScript origins: `https://<프로젝트>.vercel.app`, `http://localhost:3000`
        - Authorized redirect URIs: `https://<supabase프로젝트>.supabase.co/auth/v1/callback`
     3. 발급된 Client ID / Client Secret을 Supabase → Authentication → Providers → **Google**에 입력하고 켠다.
   - 켜지 않은 제공자의 버튼을 누르면 로그인 화면에 `Unsupported provider` 오류가 표시된다. 두 제공자를 모두 켜 둔다.
6. Vercel → **Deployments → 최신 배포 ⋯ → Redeploy**
   `NEXT_PUBLIC_` 값은 빌드할 때 코드에 들어가므로, 값을 넣거나 바꾼 뒤에는 반드시 다시 배포한다.

## 3. 확인

- `/login` 화면이 "로그인을 준비 중이에요"가 아니라 GitHub · Google 버튼과 이메일 입력칸을 보여 주는가
- GitHub · Google 각각으로 로그인했을 때 `profiles`에 이름·아바타가 채워지는가
- 로그인 후 `/dashboard`에 "계정에 저장됨"이 표시되는가
- 레슨 완료 표시 → 다른 브라우저에서 로그인했을 때 진도가 보이는가

## 참고

- `src/middleware.ts`가 요청마다 Supabase 세션을 갱신한다 (Supabase 값이 없으면 통과만 한다).
- 콘텐츠(`content/`)는 빌드 때 정적 페이지로 만들어진다. 레슨을 고치면 커밋·푸시만 하면 된다.
- 무료(Hobby) 플랜은 개인·비상업용이다. 수강료를 받는 서비스라면 Pro 플랜이 필요하다.
