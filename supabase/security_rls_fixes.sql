-- ============================================================================
-- RLS security fixes for PlatForm
-- IMPORTANT: run this AFTER the accompanying code PR is merged and deployed
-- (checkout/enrollment/wallet/coupon flows now run in Server Actions).
-- Running it before the deploy will break the old client-side checkout.
-- Safe to re-run: policies are dropped-if-exists before being recreated.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- Helper: is the current caller an admin/super_admin?
-- SECURITY DEFINER so policy/trigger checks are not blocked by profiles RLS.
-- ----------------------------------------------------------------------------
create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('admin', 'super_admin')
  );
$$;
grant execute on function public.current_user_is_admin() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1) profiles: a student must never change their own role / wallet /
--    approval status / permissions / ban state, nor create an admin profile.
--    Service-role and dashboard SQL (auth.uid() is null) are unaffected.
-- ----------------------------------------------------------------------------
create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  old_j jsonb;
  new_j jsonb;
  k text;
  protected_keys text[] := array[
    'role', 'wallet_balance', 'approval_status', 'permissions', 'is_banned'
  ];
begin
  -- Service role / direct SQL / auth triggers: no end-user session.
  if auth.uid() is null then
    return new;
  end if;
  -- Admins may change anything.
  if public.current_user_is_admin() then
    return new;
  end if;

  new_j := to_jsonb(new);

  if tg_op = 'INSERT' then
    -- New self-registered profiles are always plain students with no balance
    -- and pending approval, whatever the client sent.
    if new_j ? 'role' then
      new_j := jsonb_set(new_j, '{role}', '"student"'::jsonb);
    end if;
    if new_j ? 'wallet_balance' then
      new_j := jsonb_set(new_j, '{wallet_balance}', '0'::jsonb);
    end if;
    if new_j ? 'approval_status' then
      new_j := jsonb_set(new_j, '{approval_status}', '"pending"'::jsonb);
    end if;
    if new_j ? 'permissions' then
      new_j := jsonb_set(new_j, '{permissions}', '[]'::jsonb);
    end if;
    if new_j ? 'is_banned' then
      new_j := jsonb_set(new_j, '{is_banned}', 'false'::jsonb);
    end if;
    return jsonb_populate_record(new, new_j);
  end if;

  -- UPDATE: reject any change to a protected column by a non-admin.
  old_j := to_jsonb(old);
  foreach k in array protected_keys loop
    if (new_j ? k) and (new_j -> k) is distinct from (old_j -> k) then
      raise exception 'Changing % is not allowed', k
        using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists protect_profile_sensitive_columns on public.profiles;
create trigger protect_profile_sensitive_columns
  before insert or update on public.profiles
  for each row execute function public.protect_profile_sensitive_columns();

-- profiles: remove public read of everyone's PII (owner/admin policies remain)
drop policy if exists "Public select" on public.profiles;
drop policy if exists "البروفايلات عامة للعرض" on public.profiles;

-- Safe public view for display names/avatars only (forum, leaderboard, ...).
-- Adjust the column list if your profiles table uses different names.
-- create or replace view public.public_profiles as
--   select id, full_name, avatar_url, grade_level, role from public.profiles;
-- grant select on public.public_profiles to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2) payments: no public read, no client-side inserts (Server Actions only)
-- ----------------------------------------------------------------------------
drop policy if exists "Allow anyone to track payment" on public.payments;
drop policy if exists "Allow anyone to track payment by ID" on public.payments;
drop policy if exists "Users can create payments" on public.payments;
drop policy if exists "Users can insert own payments" on public.payments;
drop policy if exists "Users insert own payments" on public.payments;
-- Remaining: admins manage all; users view their own.

-- ----------------------------------------------------------------------------
-- 3) enrollments: students can no longer enroll themselves for free
-- ----------------------------------------------------------------------------
drop policy if exists "Students can enroll themselves" on public.enrollments;
-- Remaining: admins/instructors manage; students view their own.
-- Enrollment now happens only inside Server Actions after payment/code checks.

-- ----------------------------------------------------------------------------
-- 4) coupons: codes are no longer enumerable (validation is server-side)
-- ----------------------------------------------------------------------------
drop policy if exists "Anyone can view active coupons" on public.coupons;
-- Remaining: admins manage coupons.

-- ----------------------------------------------------------------------------
-- 5) quiz_attempts: remove the public select policy
-- ----------------------------------------------------------------------------
drop policy if exists "system_select_policy" on public.quiz_attempts;
-- Remaining: admins view all; students insert/view their own.

-- ----------------------------------------------------------------------------
-- 6) Paid content: lesson contents only for enrolled students / admins /
--    free-preview lessons. Lesson titles stay visible for published courses.
-- ----------------------------------------------------------------------------
drop policy if exists "Enable read for all users" on public.lesson_contents;
drop policy if exists "Enrolled students can view lesson contents" on public.lesson_contents;
create policy "Enrolled students can view lesson contents"
  on public.lesson_contents
  for select
  to authenticated
  using (
    public.current_user_is_admin()
    or exists (
      select 1
      from public.lessons l
      where l.id = lesson_contents.lesson_id
        and (
          l.is_free_preview = true
          or exists (
            select 1 from public.enrollments e
            where e.course_id = l.course_id
              and e.student_id = auth.uid()
          )
        )
    )
  );

drop policy if exists "Enable read for all users" on public.lessons;
drop policy if exists "Lessons of published courses are viewable" on public.lessons;
create policy "Lessons of published courses are viewable"
  on public.lessons
  for select
  to public
  using (
    public.current_user_is_admin()
    or exists (
      select 1 from public.courses c
      where c.id = lessons.course_id
        and c.status = 'published'
    )
    or exists (
      select 1 from public.enrollments e
      where e.course_id = lessons.course_id
        and e.student_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 7) Exam questions: no longer readable by everyone / any signed-in user.
--    NOTE: if the quiz player reads questions directly from the client,
--    it must be moved to a Server Action that strips correct answers.
-- ----------------------------------------------------------------------------
drop policy if exists "Anyone can view questions" on public.questions;
drop policy if exists "Questions are viewable by everyone" on public.questions;
drop policy if exists "Authenticated users can view questions" on public.questions;
drop policy if exists "Auth select quiz questions" on public.quiz_questions;
-- Remaining: admins manage questions. Students should receive questions
-- (without correct answers) from a Server Action.

-- ----------------------------------------------------------------------------
-- 8) courses: signed-in users no longer see unpublished/draft courses
-- ----------------------------------------------------------------------------
drop policy if exists "Allow select all" on public.courses;
-- Remaining: published courses for everyone; admins manage all.

-- ----------------------------------------------------------------------------
-- 9) forum_questions: owners cannot self-approve / move their question
-- ----------------------------------------------------------------------------
create or replace function public.protect_forum_question_moderation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.current_user_is_admin() then
    return new;
  end if;
  new.status := old.status;
  new.user_id := old.user_id;
  new.grade_level := old.grade_level;
  return new;
end;
$$;

drop trigger if exists protect_forum_question_moderation on public.forum_questions;
create trigger protect_forum_question_moderation
  before update on public.forum_questions
  for each row execute function public.protect_forum_question_moderation();

commit;

-- ============================================================================
-- Still to review (policies were not in the exported list):
--   wallet_transactions, support_tickets, support_messages, user_devices,
--   user_active_sessions, security_logs, student_notes, student_habits,
--   quizzes, quiz_wishlist, achievements, video_views, seasons, subjects.
-- RLS is enabled on all of them; tables with no policy deny anon/authenticated
-- access by default (service role bypasses), which is the safe default.
-- Also check Storage bucket policies (e.g. payment_proofs screenshots
-- should not be public).
-- ============================================================================
