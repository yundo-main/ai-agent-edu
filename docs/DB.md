# DB 구조 (Supabase Postgres)

## 한눈에 보기

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "가입 시 자동 생성"
    AUTH_USERS ||--o{ LESSON_PROGRESS : "레슨마다 1행"
    AUTH_USERS ||--o{ QUIZ_ATTEMPTS : "풀 때마다 1행"
    AUTH_USERS ||--o{ TUTOR_CONVERSATIONS : "대화"
    TUTOR_CONVERSATIONS ||--o{ TUTOR_MESSAGES : "질문·답변"

    AUTH_USERS {
        uuid id PK "Supabase Auth가 관리"
        text email
        jsonb raw_user_meta_data "GitHub 이름·아바타"
    }
    PROFILES {
        uuid id PK,FK "auth.users.id"
        text display_name "본인 수정 가능"
        text avatar_url "본인 수정 가능"
        text role "student | instructor | admin (본인 수정 불가)"
        timestamptz created_at
        timestamptz updated_at
    }
    LESSON_PROGRESS {
        uuid user_id PK,FK
        text lesson_key PK "01-agent-harness/02-hitl"
        timestamptz completed_at "완료 버튼"
        timestamptz reflected_at "생각해보기 정답 확인"
        timestamptz viewed_at "마지막으로 본 시각"
        timestamptz updated_at
    }
    QUIZ_ATTEMPTS {
        bigint id PK
        uuid user_id FK
        text lesson_key
        smallint score
        smallint total
        jsonb answers "q · picked · correct"
        timestamptz created_at
    }
    TUTOR_CONVERSATIONS {
        uuid id PK
        uuid user_id FK
        text lesson_key "질문한 레슨 (선택)"
        text title
        timestamptz created_at
        timestamptz updated_at "메시지가 달리면 갱신"
    }
    TUTOR_MESSAGES {
        bigint id PK
        uuid conversation_id FK
        uuid user_id FK
        text role "user | assistant"
        text content
        text model
        int input_tokens
        int output_tokens
        timestamptz created_at
    }
```

레슨·과정 자체는 DB에 없다. `content/` 폴더가 원본이고, DB는 **레슨 키 문자열**(`페이즈id/레슨id`)로만 가리킨다. 레슨 폴더 이름을 바꾸면 기존 기록과 연결이 끊긴다.

## 테이블

| 테이블 | 용도 | 파일 | 앱 연결 |
|---|---|---|---|
| `lesson_progress` | 레슨 완료 · 생각해보기 · 마지막으로 본 시각 | `0001_progress.sql` | ✅ 연결됨 (`src/lib/progress/remote.ts`) |
| `profiles` | 표시 이름 · 아바타 · 역할 | `0002_…sql` | 준비만 (가입하면 자동으로 행이 생김) |
| `quiz_attempts` | 객관식 퀴즈 풀이 기록 | `0002_…sql` | 준비만 |
| `quiz_best` (뷰) | 레슨별 최고 점수 · 시도 횟수 | `0002_…sql` | 준비만 |
| `tutor_conversations` · `tutor_messages` | AI 튜터 대화 (5단계) | `0002_…sql` | 준비만 |
| `tutor_questions_today()` (함수) | 오늘 보낸 질문 수 — 사용량 제한용 | `0002_…sql` | 준비만 |

## 권한 (RLS)

모든 테이블에 RLS가 켜져 있다. 로그인한 사용자는 **본인 행만** 볼 수 있다.

| 테이블 | 읽기 | 쓰기 | 수정 | 삭제 |
|---|---|---|---|---|
| `lesson_progress` | 본인 | 본인 | 본인 | 본인 |
| `profiles` | 본인 | 트리거만 (가입 시) | 본인 — `display_name` · `avatar_url` 열만 | ✕ (계정 삭제 시 cascade) |
| `quiz_attempts` | 본인 | 본인 | ✕ | ✕ |
| `tutor_conversations` | 본인 | 본인 | 본인 | 본인 (메시지도 함께 삭제) |
| `tutor_messages` | 본인 | 본인 대화에 `role='user'`만 | ✕ | ✕ |

- **role 승격 방지**: `profiles.role`은 열 권한을 막아 두어서, 본인이 `admin`으로 바꿀 수 없다. 강사·관리자 지정은 Supabase 대시보드(SQL Editor)에서 한다.
  ```sql
  update public.profiles set role = 'instructor' where id = '<사용자 uuid>';
  ```
- **튜터 답변**: `assistant` 메시지는 서버(API 라우트)가 **service_role 키**로 쓴다. 이 키는 Vercel 서버 전용 환경변수(`SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_` 접두사 없이)로만 두고 브라우저에 보내지 않는다.
- 퀴즈 기록과 튜터 메시지는 고칠 수 없다. 점수를 조작하거나 대화를 바꿔 쓰지 못하게 하려는 것이다.

## 적용 방법

Supabase → **SQL Editor**에서 순서대로 실행한다. 두 파일 모두 여러 번 실행해도 안전하다.

1. `supabase/migrations/0001_progress.sql`
2. `supabase/migrations/0002_profiles_quiz_tutor.sql`

`0002`는 이미 가입한 사용자의 프로필도 채운다.

## 확인 쿼리

```sql
-- 테이블과 RLS 상태
select tablename, rowsecurity from pg_tables where schemaname = 'public' order by 1;

-- 정책 목록
select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by 1, 2;
```
