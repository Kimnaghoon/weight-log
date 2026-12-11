-- 1차 (이미 실행됨): 내 기록 저장
create table if not exists public.profiles (user_id uuid primary key default auth.uid() references auth.users on delete cascade, data jsonb not null, updated_at timestamptz not null default now());
create table if not exists public.sessions (user_id uuid not null default auth.uid() references auth.users on delete cascade, id text not null, data jsonb not null, updated_at timestamptz not null default now(), primary key (user_id, id));
alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.sessions to authenticated;
