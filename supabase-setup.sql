-- Запусти этот SQL один раз в Supabase → SQL Editor → New query.
create table if not exists public.diary_weeks (
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, week_start)
);

alter table public.diary_weeks enable row level security;

drop policy if exists "Users can read their own diary weeks" on public.diary_weeks;
create policy "Users can read their own diary weeks"
  on public.diary_weeks for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own diary weeks" on public.diary_weeks;
create policy "Users can insert their own diary weeks"
  on public.diary_weeks for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own diary weeks" on public.diary_weeks;
create policy "Users can update their own diary weeks"
  on public.diary_weeks for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own diary weeks" on public.diary_weeks;
create policy "Users can delete their own diary weeks"
  on public.diary_weeks for delete
  to authenticated
  using (auth.uid() = user_id);
