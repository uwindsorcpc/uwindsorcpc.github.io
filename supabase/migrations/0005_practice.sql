-- =============================================================================
-- UWindsor CPC: "Try one yourself" practice submissions.
--
-- Run in Supabase → SQL Editor after 0001–0004. Safe to re-run. It only ADDS a
-- table and functions; no existing data is touched.
--
-- The code itself is judged in the visitor's browser by the public Judge0
-- server. This file only stores the result (the log admins see) and tells the
-- page whether the UWin ID belongs to a member, so it can greet them by first
-- name.
-- =============================================================================

create table if not exists public.practice_submissions (
  id           uuid primary key default gen_random_uuid(),
  problem      text not null check (problem ~ '^[a-z0-9-]{1,40}$'),
  uwin_id      text not null check (uwin_id ~ '^[a-z0-9._-]{1,40}$'),
  language     text not null check (language in ('c', 'cpp', 'java', 'python')),
  verdict      text not null check (verdict in ('accepted', 'wrong_answer', 'time_limit', 'runtime_error', 'compile_error')),
  tests_passed int  not null check (tests_passed between 0 and 100),
  tests_total  int  not null check (tests_total between 1 and 100),
  time_ms      int  check (time_ms between 0 and 60000),
  memory_kb    int  check (memory_kb between 0 and 4194304),
  code         text not null check (char_length(code) between 1 and 20000),
  created_at   timestamptz not null default now()
);
create index if not exists practice_submissions_problem_created on public.practice_submissions (problem, created_at desc);
create index if not exists practice_submissions_uwin on public.practice_submissions (uwin_id);
-- Makes the flood-guard counts (last minute / last day) cheap.
create index if not exists practice_submissions_created on public.practice_submissions (created_at);

alter table public.practice_submissions enable row level security;

-- Visitors can't read or write the table. Rows only come from submit_practice().
revoke all on public.practice_submissions from anon, authenticated;
grant select, delete on public.practice_submissions to authenticated;

drop policy if exists "Admins can read" on public.practice_submissions;
create policy "Admins can read" on public.practice_submissions
  for select to authenticated using ((select private.is_admin()));
drop policy if exists "Admins can delete" on public.practice_submissions;
create policy "Admins can delete" on public.practice_submissions
  for delete to authenticated using ((select private.is_admin()));

-- -----------------------------------------------------------------------------
-- Log one judged submission. Returns {member, first_name}: first_name is set
-- only when uwin_id@uwindsor.ca is a member, and never anything more.
-- -----------------------------------------------------------------------------
create or replace function public.submit_practice(
  p_problem      text,
  p_uwin_id      text,
  p_language     text,
  p_code         text,
  p_verdict      text,
  p_tests_passed int,
  p_tests_total  int,
  p_time_ms      int,
  p_memory_kb    int
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid  text := lower(btrim(coalesce(p_uwin_id, '')));
  name text;
begin
  -- People sometimes paste the whole email.
  uid := regexp_replace(uid, '@uwindsor\.ca$', '');
  if uid !~ '^[a-z0-9._-]{1,40}$' then
    raise exception 'Please enter your UWin ID: the part of your UWindsor email before @uwindsor.ca.' using errcode = '22023';
  end if;

  -- Flood guards against scripted spam, so the log can't fill the database:
  -- code up to 10,000 characters, 30 submissions a minute overall, 10 a minute
  -- per UWin ID, and 1,500 a day (at most ~15 MB a day even under attack).
  if char_length(p_code) > 10000 then
    raise exception 'Your code is too long (10,000 characters at most).' using errcode = '22023';
  end if;
  if (select count(*) from public.practice_submissions where created_at > now() - interval '1 day') >= 1500 then
    raise exception 'Practice submissions are paused for today. Please try again tomorrow.' using errcode = '53400';
  end if;
  if (select count(*) from public.practice_submissions where created_at > now() - interval '1 minute') >= 30 then
    raise exception 'Lots of people are submitting right now. Please try again in a minute.' using errcode = '53400';
  end if;
  if (select count(*) from public.practice_submissions
       where uwin_id = uid and created_at > now() - interval '1 minute') >= 10 then
    raise exception 'That''s a lot of submissions in a minute. Take a breath and try again shortly.' using errcode = '53400';
  end if;

  insert into public.practice_submissions
    (problem, uwin_id, language, verdict, tests_passed, tests_total, time_ms, memory_kb, code)
  values
    (p_problem, uid, p_language, p_verdict, p_tests_passed, p_tests_total, p_time_ms, p_memory_kb, p_code);

  select m.full_name into name
    from public.members m
   where lower(m.email) = uid || '@uwindsor.ca'
   limit 1;

  return jsonb_build_object(
    'member', name is not null,
    'first_name', case when name is null then null else split_part(btrim(name), ' ', 1) end
  );
end;
$$;
revoke all on function public.submit_practice(text, text, text, text, text, int, int, int, int) from public;
grant execute on function public.submit_practice(text, text, text, text, text, int, int, int, int) to anon, authenticated;
