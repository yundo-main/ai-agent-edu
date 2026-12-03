-- 레슨 진도: 사용자 × 레슨 한 행
create table if not exists public.lesson_progress (
  user_id      uuid        not null references auth.users (id) on delete cascade,
  lesson_key   text        not null,              -- "01-agent-harness/02-hitl"
  completed_at timestamptz,                       -- "완료" 버튼
  reflected_at timestamptz,                       -- 생각해보기 정답 확인
  viewed_at    timestamptz,                       -- 마지막으로 본 시각
  updated_at   timestamptz not null default now(),
  primary key (user_id, lesson_key)
);

create index if not exists lesson_progress_viewed_idx on public.lesson_progress (user_id, viewed_at desc);

-- 본인 행만 읽고 쓸 수 있다
alter table public.lesson_progress enable row level security;

drop policy if exists "own progress: select" on public.lesson_progress;
create policy "own progress: select" on public.lesson_progress
  for select using (auth.uid() = user_id);

drop policy if exists "own progress: insert" on public.lesson_progress;
create policy "own progress: insert" on public.lesson_progress
  for insert with check (auth.uid() = user_id);

drop policy if exists "own progress: update" on public.lesson_progress;
create policy "own progress: update" on public.lesson_progress
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own progress: delete" on public.lesson_progress;
create policy "own progress: delete" on public.lesson_progress
  for delete using (auth.uid() = user_id);
