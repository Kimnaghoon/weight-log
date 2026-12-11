-- 2차: 식단·인바디 기록, 친구, 코치, 챌린지
-- Supabase SQL Editor 새 창에 전체를 붙여넣고 Run 한 번.

-- 식단(하루 단위)·인바디 기록
create table public.logs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('day','body')),
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);
alter table public.logs enable row level security;
create policy "own logs" on public.logs for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.logs to authenticated;

-- 공개 프로필: 닉네임, 친구 코드, 공개 범위
create table public.public_profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  nickname text not null default '',
  code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  share jsonb not null default '{"log":true,"orm":false,"fb":false,"nut":false,"body":false}',
  is_coach boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.public_profiles enable row level security;
create policy "read profiles" on public.public_profiles for select to authenticated using (true);
create policy "write own profile" on public.public_profiles for insert to authenticated with check (auth.uid() = user_id);
create policy "update own profile" on public.public_profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.public_profiles to authenticated;

-- 친구
create table public.friendships (
  id bigint generated always as identity primary key,
  a uuid not null default auth.uid() references auth.users on delete cascade,
  b uuid not null references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  unique (a, b),
  check (a <> b)
);
alter table public.friendships enable row level security;
create policy "see my friendships" on public.friendships for select to authenticated using (auth.uid() in (a, b));
create policy "send request" on public.friendships for insert to authenticated with check (auth.uid() = a and status = 'pending');
create policy "accept request" on public.friendships for update to authenticated using (auth.uid() = b) with check (auth.uid() = b and status = 'accepted');
create policy "remove friendship" on public.friendships for delete to authenticated using (auth.uid() in (a, b));
grant select, insert, update, delete on public.friendships to authenticated;

-- 코치-회원 연결 (회원이 코치 코드를 넣어 연결 = 동의)
create table public.coach_links (
  coach uuid not null references auth.users on delete cascade,
  member uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (coach, member),
  check (coach <> member)
);
alter table public.coach_links enable row level security;
create policy "see my coach links" on public.coach_links for select to authenticated using (auth.uid() in (coach, member));
create policy "member links coach" on public.coach_links for insert to authenticated with check (auth.uid() = member);
create policy "either unlinks" on public.coach_links for delete to authenticated using (auth.uid() in (coach, member));
grant select, insert, delete on public.coach_links to authenticated;

create or replace function public.are_friends(x uuid, y uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where status = 'accepted' and ((a = x and b = y) or (a = y and b = x)));
$$;
create or replace function public.is_coach_of(c uuid, m uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from coach_links where coach = c and member = m);
$$;

-- 코치가 회원에게 배정한 프로그램
create table public.assignments (
  id bigint generated always as identity primary key,
  coach uuid not null default auth.uid() references auth.users on delete cascade,
  member uuid not null references auth.users on delete cascade,
  data jsonb not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.assignments enable row level security;
create policy "see assignments" on public.assignments for select to authenticated using (auth.uid() in (coach, member));
create policy "coach assigns" on public.assignments for insert to authenticated with check (auth.uid() = coach and public.is_coach_of(coach, member));
create policy "member marks done" on public.assignments for update to authenticated using (auth.uid() = member) with check (auth.uid() = member);
create policy "delete assignment" on public.assignments for delete to authenticated using (auth.uid() in (coach, member));
grant select, insert, update, delete on public.assignments to authenticated;

-- 세션 코멘트 (본인, 친구, 코치)
create table public.comments (
  id bigint generated always as identity primary key,
  owner uuid not null references auth.users on delete cascade,
  session_id text not null,
  author uuid not null default auth.uid() references auth.users on delete cascade,
  body text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
alter table public.comments enable row level security;
create policy "see comments" on public.comments for select to authenticated using (auth.uid() in (owner, author) or public.is_coach_of(auth.uid(), owner) or public.are_friends(auth.uid(), owner));
create policy "write comments" on public.comments for insert to authenticated with check (auth.uid() = author and (auth.uid() = owner or public.is_coach_of(auth.uid(), owner) or public.are_friends(auth.uid(), owner)));
create policy "delete own comments" on public.comments for delete to authenticated using (auth.uid() in (author, owner));
grant select, insert, delete on public.comments to authenticated;

-- 챌린지
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  prog_id text not null,
  prog_name text not null default '',
  start_date date not null,
  weeks int not null check (weeks between 1 and 52),
  code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  created_at timestamptz not null default now()
);
create table public.challenge_members (
  challenge_id uuid not null references public.challenges on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create or replace function public.in_challenge(cid uuid, u uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from challenge_members where challenge_id = cid and user_id = u);
$$;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
create policy "read challenges" on public.challenges for select to authenticated using (true);
create policy "create challenge" on public.challenges for insert to authenticated with check (auth.uid() = owner);
create policy "delete own challenge" on public.challenges for delete to authenticated using (auth.uid() = owner);
create policy "see members" on public.challenge_members for select to authenticated using (public.in_challenge(challenge_id, auth.uid()));
create policy "join" on public.challenge_members for insert to authenticated with check (auth.uid() = user_id);
create policy "leave" on public.challenge_members for delete to authenticated using (auth.uid() = user_id);
grant select, insert, delete on public.challenges, public.challenge_members to authenticated;

-- 친구·코치가 보는 기록 (공개 범위를 서버에서 적용)
create or replace function public.peer_view(target uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); coach boolean; sh jsonb; res jsonb;
begin
  coach := is_coach_of(me, target);
  if not (coach or are_friends(me, target)) then raise exception 'not allowed'; end if;
  select share into sh from public_profiles where user_id = target;
  sh := coalesce(sh, '{}'::jsonb);
  if coach then sh := '{"log":true,"orm":true,"fb":true,"nut":true,"body":true}'::jsonb; end if;
  res := jsonb_build_object('share', sh, 'coach', coach);
  if (sh->>'orm')::boolean then
    res := res || jsonb_build_object('orm', (select data->'orm' from profiles where user_id = target));
  end if;
  if (sh->>'log')::boolean then
    res := res || jsonb_build_object('sessions', coalesce((select jsonb_agg(case when (sh->>'fb')::boolean then data else data - 'fb' end order by data->>'date' desc)
      from sessions where user_id = target), '[]'::jsonb));
  end if;
  if (sh->>'nut')::boolean then
    res := res || jsonb_build_object('days', coalesce((select jsonb_agg(data order by id desc) from (select data, id from logs where user_id = target and kind = 'day' order by id desc limit 60) d), '[]'::jsonb));
  end if;
  if (sh->>'body')::boolean then
    res := res || jsonb_build_object('body', coalesce((select jsonb_agg(data order by id) from logs where user_id = target and kind = 'body'), '[]'::jsonb));
  end if;
  return res;
end $$;
grant execute on function public.peer_view(uuid) to authenticated;

-- 챌린지 순위용 기록 (참가자끼리만, 피드백 제외)
create or replace function public.challenge_board(cid uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c challenges; res jsonb;
begin
  if not in_challenge(cid, auth.uid()) then raise exception 'not allowed'; end if;
  select * into c from challenges where id = cid;
  select coalesce(jsonb_agg(jsonb_build_object('user_id', m.user_id, 'nickname', coalesce(p.nickname, ''),
    'sessions', coalesce((select jsonb_agg(s.data - 'fb') from sessions s where s.user_id = m.user_id and s.data->>'progId' = c.prog_id
      and (s.data->>'date')::date >= c.start_date and (s.data->>'date')::date < c.start_date + c.weeks * 7), '[]'::jsonb),
    'base', coalesce((select jsonb_agg(s.data - 'fb') from sessions s where s.user_id = m.user_id
      and (s.data->>'date')::date < c.start_date and (s.data->>'date')::date >= c.start_date - 42), '[]'::jsonb))), '[]'::jsonb)
  into res from challenge_members m left join public_profiles p on p.user_id = m.user_id where m.challenge_id = cid;
  return res;
end $$;
grant execute on function public.challenge_board(uuid) to authenticated;
