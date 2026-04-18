-- =====================================================================
-- 디자인사업부 업무일지 Supabase 스키마
-- Supabase SQL Editor 에 그대로 붙여넣어 실행하세요.
-- =====================================================================

-- ---------- 확장 ----------
create extension if not exists "pgcrypto";

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  is_admin boolean not null default false,
  order_index int not null default 0,
  created_at timestamptz not null default now()
);

-- 기존 profiles 에 order_index 가 없으면 추가
alter table public.profiles add column if not exists order_index int not null default 0;

-- 이모지 아바타
alter table public.profiles add column if not exists emoji text;

-- ---------- projects ----------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text not null default '#3b82f6',
  deadline date,
  created_at timestamptz not null default now()
);

-- 기존 projects 테이블에 deadline 컬럼이 없으면 추가
alter table public.projects add column if not exists deadline date;

-- ---------- tasks ----------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  time_start time,
  time_end time,
  project_id uuid references public.projects(id) on delete set null,
  content text not null default '',
  memo text not null default '',
  done boolean not null default false,
  carried_over boolean not null default false,
  carried_from date,
  order_index int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists tasks_user_date_idx on public.tasks(user_id, date);
create index if not exists tasks_date_idx on public.tasks(date);
create index if not exists tasks_project_idx on public.tasks(project_id);

-- ---------- task_comments (댓글/반응) ----------
create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists task_comments_task_idx on public.task_comments(task_id);

-- ---------- 신규 가입 시 profile 자동 생성 ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 어드민 체크 함수 (RLS 재귀 방지용) ----------
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = uid), false);
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.profiles      enable row level security;
alter table public.projects      enable row level security;
alter table public.tasks         enable row level security;
alter table public.task_comments enable row level security;

-- ---------- profiles 정책 ----------
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select using (auth.uid() is not null);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (auth.uid() = id);

drop policy if exists "profiles_admin_update_all" on public.profiles;
create policy "profiles_admin_update_all" on public.profiles
  for update using (public.is_admin(auth.uid()));

drop policy if exists "profiles_admin_delete" on public.profiles;
create policy "profiles_admin_delete" on public.profiles
  for delete using (public.is_admin(auth.uid()));

-- ---------- projects 정책 ----------
drop policy if exists "projects_select_authenticated" on public.projects;
create policy "projects_select_authenticated" on public.projects
  for select using (auth.uid() is not null);

drop policy if exists "projects_admin_insert" on public.projects;
create policy "projects_admin_insert" on public.projects
  for insert with check (public.is_admin(auth.uid()));

drop policy if exists "projects_admin_update" on public.projects;
create policy "projects_admin_update" on public.projects
  for update using (public.is_admin(auth.uid()));

drop policy if exists "projects_admin_delete" on public.projects;
create policy "projects_admin_delete" on public.projects
  for delete using (public.is_admin(auth.uid()));

-- ---------- tasks 정책 ----------
drop policy if exists "tasks_select_authenticated" on public.tasks;
create policy "tasks_select_authenticated" on public.tasks
  for select using (auth.uid() is not null);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks
  for insert with check (auth.uid() = user_id);

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks
  for update using (auth.uid() = user_id);

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks
  for delete using (auth.uid() = user_id);

-- ---------- task_comments 정책 ----------
drop policy if exists "comments_select_authenticated" on public.task_comments;
create policy "comments_select_authenticated" on public.task_comments
  for select using (auth.uid() is not null);

drop policy if exists "comments_insert_own" on public.task_comments;
create policy "comments_insert_own" on public.task_comments
  for insert with check (auth.uid() = user_id);

drop policy if exists "comments_update_own" on public.task_comments;
create policy "comments_update_own" on public.task_comments
  for update using (auth.uid() = user_id);

drop policy if exists "comments_delete_own" on public.task_comments;
create policy "comments_delete_own" on public.task_comments
  for delete using (auth.uid() = user_id);

-- =====================================================================
-- Realtime 구독용 publication 등록
-- =====================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'tasks'
  ) then
    execute 'alter publication supabase_realtime add table public.tasks';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'projects'
  ) then
    execute 'alter publication supabase_realtime add table public.projects';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'profiles'
  ) then
    execute 'alter publication supabase_realtime add table public.profiles';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'task_comments'
  ) then
    execute 'alter publication supabase_realtime add table public.task_comments';
  end if;
end $$;

-- =====================================================================
-- 첫 어드민 지정 (필요한 이메일로 수정 후 실행)
-- =====================================================================
-- update public.profiles
-- set is_admin = true
-- where id = (select id from auth.users where email = 'admin@example.com');
