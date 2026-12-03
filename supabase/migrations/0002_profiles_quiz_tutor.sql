-- 0002: 프로필 · 퀴즈 기록 · AI 튜터 대화
-- 0001_progress.sql 다음에 실행한다. 여러 번 실행해도 안전하다 (if not exists · drop … if exists).

-- ============================================================
-- 공통: updated_at 자동 갱신
-- ============================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists lesson_progress_updated_at on public.lesson_progress;
create trigger lesson_progress_updated_at
  before update on public.lesson_progress
  for each row execute function public.set_updated_at();

-- ============================================================
-- profiles: 사용자 1명 = 1행 (가입하면 자동 생성)
-- ============================================================
create table if not exists public.profiles (
  id           uuid        primary key references auth.users (id) on delete cascade,
  display_name text        check (char_length(display_name) <= 50),
  avatar_url   text        check (char_length(avatar_url) <= 500),
  role         text        not null default 'student' check (role in ('student', 'instructor', 'admin')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 가입 시 프로필 생성: GitHub·Google 로그인이면 이름·아바타를 가져오고, 이메일 로그인이면 @ 앞부분을 이름으로
-- (GitHub: full_name·user_name·avatar_url / Google: full_name·name·avatar_url·picture)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      new.raw_user_meta_data ->> 'user_name',
      split_part(new.email, '@', 1)
    ), 50),
    left(coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'), 500)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 이미 가입한 사용자도 프로필을 채워 둔다
insert into public.profiles (id, display_name, avatar_url)
select u.id,
       left(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', u.raw_user_meta_data ->> 'user_name', split_part(u.email, '@', 1)), 50),
       left(coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture'), 500)
from auth.users u
on conflict (id) do nothing;

alter table public.profiles enable row level security;

drop policy if exists "own profile: select" on public.profiles;
create policy "own profile: select" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "own profile: update" on public.profiles;
create policy "own profile: update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- role은 본인이 바꿀 수 없다: 로그인 사용자에게는 이름·아바타 열만 수정 권한을 준다
revoke update on public.profiles from authenticated, anon;
grant update (display_name, avatar_url) on public.profiles to authenticated;
-- 행 생성은 트리거만 한다 (insert 정책 없음)

-- ============================================================
-- quiz_attempts: 객관식 퀴즈 1회 풀이 = 1행 (기록만 쌓고 고치지 않는다)
-- ============================================================
create table if not exists public.quiz_attempts (
  id          bigint      generated always as identity primary key,
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  lesson_key  text        not null check (char_length(lesson_key) <= 120),  -- "01-agent-harness/02-hitl"
  score       smallint    not null check (score >= 0),
  total       smallint    not null check (total > 0 and total <= 100),
  answers     jsonb       not null default '[]'::jsonb,                    -- [{"q":0,"picked":2,"correct":true}, …]
  created_at  timestamptz not null default now(),
  check (score <= total),
  check (jsonb_typeof(answers) = 'array')
);

create index if not exists quiz_attempts_user_lesson_idx on public.quiz_attempts (user_id, lesson_key, created_at desc);

alter table public.quiz_attempts enable row level security;

drop policy if exists "own attempts: select" on public.quiz_attempts;
create policy "own attempts: select" on public.quiz_attempts
  for select using (auth.uid() = user_id);

drop policy if exists "own attempts: insert" on public.quiz_attempts;
create policy "own attempts: insert" on public.quiz_attempts
  for insert with check (auth.uid() = user_id);
-- update · delete 정책 없음 = 기록은 수정·삭제 불가 (계정 삭제 시에만 cascade)

-- 레슨별 최고 점수 · 마지막 시도 (대시보드용). security_invoker라 RLS가 그대로 적용된다
create or replace view public.quiz_best
with (security_invoker = true) as
select user_id,
       lesson_key,
       max(score::numeric / total)  as best_ratio,
       count(*)                     as attempts,
       max(created_at)              as last_at
from public.quiz_attempts
group by user_id, lesson_key;

-- ============================================================
-- AI 튜터 (5단계): 대화 · 메시지
-- ============================================================
create table if not exists public.tutor_conversations (
  id          uuid        primary key default gen_random_uuid(),
  user_id     uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  lesson_key  text        check (char_length(lesson_key) <= 120),  -- 어느 레슨에서 물었는지 (없으면 일반 질문)
  title       text        check (char_length(title) <= 100),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists tutor_conversations_user_idx on public.tutor_conversations (user_id, updated_at desc);

drop trigger if exists tutor_conversations_updated_at on public.tutor_conversations;
create trigger tutor_conversations_updated_at
  before update on public.tutor_conversations
  for each row execute function public.set_updated_at();

create table if not exists public.tutor_messages (
  id              bigint      generated always as identity primary key,
  conversation_id uuid        not null references public.tutor_conversations (id) on delete cascade,
  user_id         uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  role            text        not null check (role in ('user', 'assistant')),
  content         text        not null check (char_length(content) between 1 and 20000),
  model           text,                                  -- assistant 답변을 만든 모델
  input_tokens    integer     check (input_tokens >= 0),
  output_tokens   integer     check (output_tokens >= 0),
  created_at      timestamptz not null default now()
);

create index if not exists tutor_messages_conv_idx on public.tutor_messages (conversation_id, created_at);
create index if not exists tutor_messages_user_day_idx on public.tutor_messages (user_id, created_at desc);  -- 하루 사용량 제한용

-- 메시지가 달리면 대화의 updated_at도 갱신 (목록 정렬용)
create or replace function public.touch_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.tutor_conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists tutor_messages_touch on public.tutor_messages;
create trigger tutor_messages_touch
  after insert on public.tutor_messages
  for each row execute function public.touch_conversation();

alter table public.tutor_conversations enable row level security;
alter table public.tutor_messages enable row level security;

drop policy if exists "own conversations: select" on public.tutor_conversations;
create policy "own conversations: select" on public.tutor_conversations
  for select using (auth.uid() = user_id);

drop policy if exists "own conversations: insert" on public.tutor_conversations;
create policy "own conversations: insert" on public.tutor_conversations
  for insert with check (auth.uid() = user_id);

drop policy if exists "own conversations: update" on public.tutor_conversations;
create policy "own conversations: update" on public.tutor_conversations
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own conversations: delete" on public.tutor_conversations;
create policy "own conversations: delete" on public.tutor_conversations
  for delete using (auth.uid() = user_id);

drop policy if exists "own messages: select" on public.tutor_messages;
create policy "own messages: select" on public.tutor_messages
  for select using (auth.uid() = user_id);

-- 사용자는 자기 대화에 질문(user)만 쓴다. 튜터 답변(assistant)은 서버가 service_role로 쓴다
drop policy if exists "own messages: insert question" on public.tutor_messages;
create policy "own messages: insert question" on public.tutor_messages
  for insert with check (
    auth.uid() = user_id
    and role = 'user'
    and exists (select 1 from public.tutor_conversations c where c.id = conversation_id and c.user_id = auth.uid())
  );
-- update · delete 정책 없음 (대화를 지우면 메시지는 cascade로 함께 지워진다)

-- 오늘 보낸 질문 수 (튜터 사용량 제한 확인용)
create or replace function public.tutor_questions_today()
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::integer
  from public.tutor_messages
  where user_id = auth.uid()
    and role = 'user'
    and created_at >= date_trunc('day', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
$$;
