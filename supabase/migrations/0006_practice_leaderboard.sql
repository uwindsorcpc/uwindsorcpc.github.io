-- =============================================================================
-- UWindsor CPC: public leaderboard for "Try it yourself".
--
-- Run in Supabase → SQL Editor after 0005_practice.sql. Safe to re-run. It only
-- ADDS functions; no data is changed. The submissions table stays admin-only:
-- visitors get exactly what these two functions return, nothing more.
--
-- Names on the board: members as "First L." (first name + last initial),
-- everyone else as "Guest". Always with a partly hidden UWin ID (sm***1a), so
-- emails and full IDs never leave the database.
-- =============================================================================

-- "smith1a" -> "sm***1a"; short IDs keep only their first letter.
create or replace function private.mask_uwin_id(p_id text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when char_length(p_id) <= 4 then left(p_id, 1) || '***'
              else left(p_id, 2) || '***' || right(p_id, 2) end;
$$;

-- "Alex  van Smith" -> "Alex S."; a single name stays as it is.
create or replace function private.short_name(p_full text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_full is null or btrim(p_full) = '' then null
    when array_length(regexp_split_to_array(btrim(p_full), '\s+'), 1) = 1 then btrim(p_full)
    else split_part(btrim(p_full), ' ', 1) || ' ' ||
         upper(left((regexp_split_to_array(btrim(p_full), '\s+'))[array_length(regexp_split_to_array(btrim(p_full), '\s+'), 1)], 1)) || '.'
  end;
$$;

-- -----------------------------------------------------------------------------
-- Leaderboard: each person's fastest Accepted, ranked by time, then memory,
-- then who got there first. p_language filters to one language (null = all).
-- -----------------------------------------------------------------------------
create or replace function public.practice_leaderboard(p_problem text, p_language text default null)
returns table (
  rank          int,
  name          text,
  uwin_hint     text,
  is_member     boolean,
  language      text,
  time_ms       int,
  memory_kb     int,
  attempts      int,
  solved_at     timestamptz,
  submission_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with best as (
    select distinct on (s.uwin_id) s.*
      from public.practice_submissions s
     where s.problem = p_problem
       and s.verdict = 'accepted'
       and (p_language is null or p_language = '' or s.language = p_language)
     order by s.uwin_id, s.time_ms nulls last, s.memory_kb nulls last, s.created_at
  ),
  tries as (
    select uwin_id, count(*)::int as n
      from public.practice_submissions
     where problem = p_problem
     group by uwin_id
  )
  select (row_number() over (order by b.time_ms nulls last, b.memory_kb nulls last, b.created_at))::int,
         coalesce(private.short_name(m.full_name), 'Guest'),
         private.mask_uwin_id(b.uwin_id),
         m.full_name is not null,
         b.language,
         b.time_ms,
         b.memory_kb,
         t.n,
         b.created_at,
         b.id
    from best b
    join tries t on t.uwin_id = b.uwin_id
    left join lateral (
      select full_name from public.members
       where lower(email) = b.uwin_id || '@uwindsor.ca' limit 1
    ) m on true
   order by 1
   limit 100;
$$;

-- -----------------------------------------------------------------------------
-- Read someone's Accepted code: only if p_uwin_id has solved that problem too.
-- -----------------------------------------------------------------------------
create or replace function public.practice_solution(p_submission uuid, p_uwin_id text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid  text := regexp_replace(lower(btrim(coalesce(p_uwin_id, ''))), '@uwindsor\.ca$', '');
  sub  public.practice_submissions;
begin
  select * into sub from public.practice_submissions where id = p_submission and verdict = 'accepted';
  if sub.id is null then
    raise exception 'That solution isn''t available.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.practice_submissions
                  where uwin_id = uid and problem = sub.problem and verdict = 'accepted') then
    raise exception 'Solve this problem first to read other people''s solutions.' using errcode = '42501';
  end if;
  return sub.code;
end;
$$;

revoke all on function private.mask_uwin_id(text), private.short_name(text) from public;
revoke all on function public.practice_leaderboard(text, text), public.practice_solution(uuid, text) from public;
grant execute on function public.practice_leaderboard(text, text), public.practice_solution(uuid, text) to anon, authenticated;
