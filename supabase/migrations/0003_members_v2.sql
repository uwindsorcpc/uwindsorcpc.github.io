-- =============================================================================
-- UWindsor CPC: richer member sign-ups, attendance stats and the Scan button.
--
-- Run in Supabase → SQL Editor AFTER 0001_schema.sql and 0002_attendance.sql.
-- Safe to re-run. It only ADDS columns and functions: no member data is
-- deleted or overwritten (only the calculated attendance counts are
-- refreshed). Members who signed up before this have the new fields blank.
--
-- Adding another field later follows the same pattern:
--   alter table public.members add column if not exists <name> <type> <check>;
--   (nullable or with a default, so existing rows stay valid), then update
--   submit_signup() below and the Join form.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. New member fields (all blank for existing members)
-- -----------------------------------------------------------------------------
alter table public.members add column if not exists major text
  check (major in ('cs', 'non_cs'));
alter table public.members add column if not exists course_progress text
  check (course_progress in ('1400_ip', '1400_done', '1410_ip', '1410_done', '2540_ip', '2540_done'));
alter table public.members add column if not exists cs_experience text
  check (char_length(cs_experience) <= 1000);
-- No longer asked on the Join form (replaced by practice_platform below);
-- kept so answers from earlier sign-ups aren't lost.
alter table public.members add column if not exists main_language text
  check (main_language in ('cpp', 'python', 'java', 'other'));
-- Where they practise most. 'other' comes with a short name in practice_platform_other.
alter table public.members add column if not exists practice_platform text
  check (practice_platform in ('codeforces', 'leetcode', 'kattis', 'neetcode', 'hackerrank', 'atcoder', 'other', 'not_yet'));
alter table public.members add column if not exists practice_platform_other text
  check (char_length(practice_platform_other) <= 60);
alter table public.members add column if not exists goals text[] not null default '{}'
  check (goals <@ array['interviews', 'problem_solving', 'contests', 'community', 'fun']);
alter table public.members add column if not exists contest_interest text
  check (contest_interest in ('yes', 'maybe', 'no'));
alter table public.members add column if not exists kattis_handle text
  check (kattis_handle ~ '^[A-Za-z0-9_.-]{2,40}$');
alter table public.members add column if not exists leetcode_handle text
  check (leetcode_handle ~ '^[A-Za-z0-9_.-]{2,40}$');
alter table public.members add column if not exists discord_username text
  check (discord_username ~ '^[a-z0-9_.]{2,32}$');
alter table public.members add column if not exists heard_from text
  check (heard_from in ('discord', 'instagram', 'friend', 'poster', 'class', 'event', 'other'));
alter table public.members add column if not exists about text
  check (char_length(about) <= 1000);
-- Makes the sign-up flood-guard counts cheap.
create index if not exists members_created on public.members (created_at);

-- Attendance stats, kept up to date automatically (see section 3).
alter table public.members add column if not exists events_attended integer not null default 0;
alter table public.members add column if not exists contests_attended integer not null default 0;
alter table public.members add column if not exists last_attended_at timestamptz;
alter table public.members add column if not exists status_checked_at timestamptz;

-- -----------------------------------------------------------------------------
-- 2. Status: new | regular | occasional | inactive (set by Scan, or by hand)
-- -----------------------------------------------------------------------------
alter table public.members drop constraint if exists members_status_check;
update public.members set status = 'new' where status not in ('new', 'regular', 'occasional', 'inactive');
alter table public.members add constraint members_status_check
  check (status in ('new', 'regular', 'occasional', 'inactive'));

-- -----------------------------------------------------------------------------
-- 3. Attendance stats. Matched by email, so check-ins made as a guest count
--    once that person signs up.
-- -----------------------------------------------------------------------------
create or replace function private.refresh_member_stats(p_email text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.members m
     set events_attended   = coalesce(s.events, 0),
         contests_attended = coalesce(s.contests, 0),
         last_attended_at  = s.last_at
    from (select count(distinct a.event_id)                                   as events,
                 count(distinct a.event_id) filter (where e.type = 'contest') as contests,
                 max(a.checked_in_at)                                         as last_at
            from public.attendance a
            join public.events e on e.id = a.event_id
           where lower(a.email) = lower(p_email)) s
   where lower(m.email) = lower(p_email);
$$;
revoke all on function private.refresh_member_stats(text) from public;

create or replace function private.attendance_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform private.refresh_member_stats(old.email);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.email is distinct from old.email) then
    perform private.refresh_member_stats(new.email);
  end if;
  return null;
end;
$$;
revoke all on function private.attendance_changed() from public;

drop trigger if exists member_stats on public.attendance;
create trigger member_stats after insert or update or delete on public.attendance
  for each row execute function private.attendance_changed();

-- A new sign-up picks up any check-ins they made earlier as a guest.
create or replace function private.member_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.refresh_member_stats(new.email);
  return null;
end;
$$;
revoke all on function private.member_created() from public;

drop trigger if exists member_stats_on_signup on public.members;
create trigger member_stats_on_signup after insert on public.members
  for each row execute function private.member_created();

-- Fill in stats for everyone who already exists.
update public.members m
   set events_attended   = coalesce(s.events, 0),
       contests_attended = coalesce(s.contests, 0),
       last_attended_at  = s.last_at
  from public.members mm
  left join lateral (
    select count(distinct a.event_id)                                   as events,
           count(distinct a.event_id) filter (where e.type = 'contest') as contests,
           max(a.checked_in_at)                                         as last_at
      from public.attendance a
      join public.events e on e.id = a.event_id
     where lower(a.email) = lower(mm.email)) s on true
 where m.id = mm.id
   -- Only touch rows whose counts are actually out of date, so re-running this
   -- file leaves existing members exactly as they are.
   and (m.events_attended, m.contests_attended, m.last_attended_at)
       is distinct from (coalesce(s.events, 0), coalesce(s.contests, 0), s.last_at);

-- -----------------------------------------------------------------------------
-- 4. Scan (admins only): recount attendance and set everyone's status.
--      joined < 4 months ago                         → new
--      never attended                                → inactive
--      last attended within 1 month                  → regular
--      last attended 1–4 months ago                  → occasional
--      last attended over 4 months ago               → inactive
-- Returns how many were scanned, who changed, and who has been inactive for
-- more than 12 months (no check-in in 12 months, or never came and joined
-- 12+ months ago), so an admin can choose to remove those registrations.
-- -----------------------------------------------------------------------------
create or replace function public.scan_member_status()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  changes jsonb;
  stale jsonb;
  total integer;
begin
  perform private.require_admin();

  -- Recount first, so the rules use fresh numbers.
  update public.members m
     set events_attended   = coalesce(s.events, 0),
         contests_attended = coalesce(s.contests, 0),
         last_attended_at  = s.last_at
    from public.members mm
    left join lateral (
      select count(distinct a.event_id)                                   as events,
             count(distinct a.event_id) filter (where e.type = 'contest') as contests,
             max(a.checked_in_at)                                         as last_at
        from public.attendance a
        join public.events e on e.id = a.event_id
       where lower(a.email) = lower(mm.email)) s on true
   where m.id = mm.id
     -- Only rows whose numbers actually changed.
     and (m.events_attended, m.contests_attended, m.last_attended_at)
         is distinct from (coalesce(s.events, 0), coalesce(s.contests, 0), s.last_at);

  with decided as (
    select id, full_name, email, status as old_status,
           case
             when created_at > now() - interval '4 months' then 'new'
             when last_attended_at is null then 'inactive'
             when last_attended_at > now() - interval '1 month' then 'regular'
             when last_attended_at > now() - interval '4 months' then 'occasional'
             else 'inactive'
           end as new_status
      from public.members
  ),
  changed as (
    update public.members m
       set status = d.new_status
      from decided d
     where m.id = d.id and m.status is distinct from d.new_status
    returning d.full_name, d.email, d.old_status, d.new_status
  )
  select coalesce(jsonb_agg(jsonb_build_object('name', full_name, 'email', email, 'from', old_status, 'to', new_status)
                            order by new_status, full_name), '[]'::jsonb)
    into changes
    from changed;

  -- Every member was just checked. "where true" says that on purpose: Supabase
  -- refuses an UPDATE with no WHERE clause (pg-safeupdate) from the website.
  update public.members set status_checked_at = now() where true;
  select count(*) into total from public.members;

  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', full_name, 'email', email,
                                               'joined', created_at, 'last_attended', last_attended_at)
                            order by coalesce(last_attended_at, created_at)), '[]'::jsonb)
    into stale
    from public.members
   where coalesce(last_attended_at, created_at) < now() - interval '12 months';

  return jsonb_build_object('scanned', total, 'changes', changes, 'stale', stale);
end;
$$;
revoke all on function public.scan_member_status() from public;
grant execute on function public.scan_member_status() to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Sign-up function with the new fields (replaces the old one)
-- -----------------------------------------------------------------------------
drop function if exists public.submit_signup(text, text, text, text, text, text, boolean);
drop function if exists public.submit_signup(text, text, text, text, text, text, text, text, text, text[], text, text, text, text, text, text, text, boolean);
drop function if exists public.submit_signup(text, text, text, text, text, text, text, text, text, text, text[], text, text, text, text, text, text, text, boolean);
drop function if exists public.submit_signup(text, text, text, text, text, text, text, text, text, text, text, text[], text, text, text, text, text, text, text, boolean);

-- The student number was asked for a short time in Dec 2026 and then removed
-- (execs look it up in Brightspace instead). Remove its column, but ONLY if
-- nobody has a number saved; otherwise leave it in place and say so.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'members' and column_name = 'student_id') then
    if exists (select 1 from public.members where student_id is not null) then
      raise notice 'Some members have a student number saved, so the student_id column was kept.';
    else
      alter table public.members drop column student_id;
    end if;
  end if;
end $$;

create or replace function public.submit_signup(
  p_full_name         text,
  p_email             text,
  p_major             text,
  p_program           text,
  p_year_of_study     text,
  p_course_progress   text,
  p_cs_experience     text,
  p_experience        text,
  p_practice_platform text,
  p_practice_other    text,
  p_goals             text[],
  p_contest_interest  text,
  p_codeforces_handle text,
  p_kattis_handle     text,
  p_leetcode_handle   text,
  p_discord_username  text,
  p_heard_from        text,
  p_about             text,
  p_consent           boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  major  text := nullif(p_major, '');
  course text := nullif(p_course_progress, '');
  cs_exp text := nullif(btrim(p_cs_experience), '');
  -- Optional since the shorter form: the non-CS experience box and contest interest.
  -- Codeforces/Kattis/LeetCode usernames are no longer asked either; the
  -- parameters stay so earlier answers and this function's signature are kept.
  goals  text[] := coalesce((select array_agg(distinct g) from unnest(p_goals) g where g <> ''), '{}');
  platform text := nullif(p_practice_platform, '');
  platform_other text := nullif(btrim(p_practice_other), '');
begin
  if p_consent is distinct from true then
    raise exception 'Consent is required to sign up.' using errcode = '22023';
  end if;
  -- Members must be UWindsor students (needed for ratification).
  if lower(btrim(p_email)) !~ '^[^@\s]+@uwindsor\.ca$' then
    raise exception 'Please use your UWindsor email (ending in @uwindsor.ca).' using errcode = '22023';
  end if;
  if major is null then
    raise exception 'Please say whether you are a CS major.' using errcode = '22023';
  end if;
  -- Graduate students skip the course question ("does not apply").
  if major = 'cs' and course is null and p_year_of_study is distinct from 'grad' then
    raise exception 'Please pick how far you are in CS courses.' using errcode = '22023';
  end if;
  if major = 'cs' and p_year_of_study = '1' and course like '2540%' then
    raise exception 'COMP-2540 is a 2nd-year course. Please check your year or course.' using errcode = '22023';
  end if;
  if cardinality(goals) = 0 then
    raise exception 'Please pick at least one goal.' using errcode = '22023';
  end if;
  if platform = 'other' and platform_other is null then
    raise exception 'Please name the site or app you practice on most.' using errcode = '22023';
  end if;
  if char_length(platform_other) > 60 then
    raise exception 'Please keep the site or app name under 60 characters.' using errcode = '22023';
  end if;

  -- Flood guards against scripted spam: at most 20 sign-ups a minute and 500 a
  -- day, so a script can't fill the database with fake @uwindsor.ca addresses.
  if (select count(*) from public.members where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Too many sign-ups right now. Please try again in a minute.' using errcode = '53400';
  end if;
  if (select count(*) from public.members where created_at > now() - interval '1 day') >= 500 then
    raise exception 'Sign-ups are paused for today. Please try again tomorrow or ask us on Discord.' using errcode = '53400';
  end if;

  -- Duplicate emails are silently ignored, so the form never reveals
  -- whether someone is already a member.
  insert into public.members (
    full_name, email, major, program, year_of_study, course_progress, cs_experience, experience,
    practice_platform, practice_platform_other, goals, contest_interest, codeforces_handle, kattis_handle, leetcode_handle,
    discord_username, heard_from, about, consented_at
  )
  values (
    btrim(p_full_name),
    lower(btrim(p_email)),
    major,
    case when major = 'non_cs' then nullif(btrim(p_program), '') end,
    nullif(p_year_of_study, ''),
    case when major = 'cs' and p_year_of_study is distinct from 'grad' then course end,
    case when major = 'non_cs' then cs_exp end,
    coalesce(nullif(p_experience, ''), 'none'),
    platform,
    case when platform = 'other' then platform_other end,
    goals,
    nullif(p_contest_interest, ''),  -- no longer asked; the 'contests' goal covers it
    nullif(btrim(p_codeforces_handle), ''),
    nullif(btrim(p_kattis_handle), ''),
    nullif(btrim(p_leetcode_handle), ''),
    lower(nullif(btrim(p_discord_username), '')),
    nullif(p_heard_from, ''),
    nullif(btrim(p_about), ''),
    now()
  )
  on conflict ((lower(email))) do nothing;
end;
$$;
revoke all on function public.submit_signup(text, text, text, text, text, text, text, text, text, text, text[], text, text, text, text, text, text, text, boolean) from public;
grant execute on function public.submit_signup(text, text, text, text, text, text, text, text, text, text, text[], text, text, text, text, text, text, text, boolean) to anon, authenticated;

-- (The FAQ answer "Do I need programming experience?" was updated once when this
-- file first ran. It's no longer here, so re-running never overwrites edits made
-- in Admin → FAQs.)
