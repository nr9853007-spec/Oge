-- OGE private planner schema. Run in Supabase SQL Editor.
create table if not exists public.tasks (
 id uuid primary key default gen_random_uuid(),
 telegram_user_id bigint not null,
 title text not null check (char_length(title) between 1 and 180),
 description text not null default '',
 due_date date,
 priority text not null default 'medium' check (priority in ('low','medium','high')),
 status text not null default 'new' check (status in ('new','in_progress','done')),
 notes text not null default '',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists tasks_owner_due_idx on public.tasks(telegram_user_id,due_date);
create index if not exists tasks_owner_status_idx on public.tasks(telegram_user_id,status);

create table if not exists public.task_links (
 id uuid primary key default gen_random_uuid(),
 task_id uuid not null references public.tasks(id) on delete cascade,
 title text not null default '',
 url text not null check (char_length(url)<=2048),
 created_at timestamptz not null default now()
);
create table if not exists public.task_attachments (
 id uuid primary key default gen_random_uuid(),
 task_id uuid not null references public.tasks(id) on delete cascade,
 telegram_user_id bigint not null,
 file_name text not null,
 storage_path text not null unique,
 mime_type text not null,
 size_bytes bigint not null check (size_bytes>0),
 created_at timestamptz not null default now()
);
alter table public.tasks enable row level security;
alter table public.task_links enable row level security;
alter table public.task_attachments enable row level security;
-- No browser-role policies. Express validates Telegram initData and uses service role server-side.
insert into storage.buckets(id,name,public,file_size_limit)
values('task-files','task-files',false,10485760)
on conflict(id) do update set public=false,file_size_limit=10485760;
