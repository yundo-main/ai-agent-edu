# 로그인과 진도 저장

## 동작 방식

| 상태 | 진도 저장 위치 | 화면 표시 |
|---|---|---|
| Supabase 미설정 | 이 브라우저 (`localStorage`) | "이 브라우저에 저장", 로그인 화면은 안내만 |
| 설정됨 · 비로그인 | 이 브라우저 | "로그인하면 동기화" |
| 설정됨 · 로그인 | 브라우저 + Supabase | "계정에 저장됨" |

- 로그인하는 순간 브라우저 기록과 서버 기록을 **항목별로 더 최근 값**으로 합쳐 양쪽에 저장한다.
- 서버 저장이 실패해도 브라우저 저장은 계속된다. 대시보드에 오류가 표시된다.

### 저장하는 것 (레슨 단위)

| 필드 | 언제 |
|---|---|
| `completed_at` | 레슨 아래 "이 레슨 완료로 표시" (다시 누르면 해제) |
| `reflected_at` | 생각해보기에서 "정답 보기"를 처음 눌렀을 때 |
| `viewed_at` | 레슨 화면을 열 때마다 (홈·대시보드의 "이어서 학습") |

레슨 키는 `페이즈id/레슨id` (예: `01-agent-harness/02-hitl`). **레슨 폴더 이름을 바꾸면 기존 진도와 연결이 끊긴다.**

## Supabase 설정 (최초 1회)

> Vercel 배포 환경은 `docs/DEPLOY.md`를 따른다. 아래는 로컬 개발 기준이다.

1. [supabase.com](https://supabase.com)에서 프로젝트를 만든다.
2. **SQL Editor**에서 `supabase/migrations/`의 파일을 번호 순서대로 실행한다 (`0001` → `0002`). 테이블 구조는 `docs/DB.md`.
3. **Project Settings → API**에서 값을 복사해 `.env.local`에 넣는다.
   ```bash
   cp .env.example .env.local
   # NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   # NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
   anon key는 브라우저에 공개되는 키다. 데이터 보호는 RLS(본인 행만 접근)가 담당한다. **service_role 키는 절대 넣지 않는다.**
4. **Authentication → URL Configuration**
   - Site URL: `http://localhost:3000` (배포 후 실제 주소)
   - Redirect URLs: `http://localhost:3000/auth/callback`, `https://<배포주소>/auth/callback`
5. **Authentication → Providers**
   - Email: 기본 켜짐 (매직링크)
   - GitHub: GitHub → Settings → Developer settings → OAuth Apps에서 앱을 만들고
     Authorization callback URL에 `https://xxxx.supabase.co/auth/v1/callback`을 넣은 뒤, Client ID/Secret을 Supabase에 입력
   - Google: Google Cloud Console에서 OAuth 클라이언트(웹)를 만들고 승인된 리디렉션 URI에 같은 `…/auth/v1/callback`을 넣는다. 자세한 순서는 `docs/DEPLOY.md`
6. `npm run dev`를 다시 시작한다 (`NEXT_PUBLIC_` 값은 빌드할 때 들어간다).

## 파일

| 파일 | 역할 |
|---|---|
| `src/lib/progress/store.ts` | 진도 형식, 합치기 규칙, 진도율 계산 |
| `src/lib/progress/local.ts` | 브라우저 저장 |
| `src/lib/progress/remote.ts` | Supabase `lesson_progress` 저장 |
| `src/components/ProgressProvider.tsx` | 전역 상태, 로그인 감지, 로그인 시 동기화 |
| `src/lib/supabase/{client,server}.ts` | Supabase 클라이언트 (값이 없으면 꺼짐) |
| `src/app/login/page.tsx`, `src/components/LoginForm.tsx` | GitHub · Google · 이메일 매직링크 |
| `src/app/auth/callback/route.ts` | 로그인 후 돌아오는 곳 (세션 쿠키 설정) |
| `src/middleware.ts` | 요청마다 세션 토큰 갱신 (만료로 로그인이 풀리지 않게) |
| `src/app/dashboard/page.tsx`, `src/components/Dashboard.tsx` | 내 학습 |
| `supabase/migrations/0001_progress.sql` | 테이블 + RLS |
