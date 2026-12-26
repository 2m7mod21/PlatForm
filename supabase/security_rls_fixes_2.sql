-- ============================================================================
-- RLS security fixes #2 (student-side writes)
-- Run AFTER the accompanying code PR is merged and deployed.
-- Quiz submission and lesson-progress marking now write through Server
-- Actions with the service-role client after access checks, so students
-- no longer need (and must not have) direct INSERT on those tables:
-- a direct insert let a student forge quiz scores / completed lessons.
-- Safe to re-run.
-- ============================================================================

begin;

-- Drop every non-admin INSERT policy on quiz_attempts and lesson_progress.
do $$
declare
  p record;
begin
  for p in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('quiz_attempts', 'lesson_progress')
      and cmd = 'INSERT'
      and coalesce(qual, '') || coalesce(with_check, '') not ilike '%admin%'
  loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Notifications: a student may only flip is_read on their own notifications,
-- not rewrite title/body/type/metadata.
create or replace function public.protect_notification_content()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  old_j jsonb := to_jsonb(old);
  new_j jsonb := to_jsonb(new);
  k text;
begin
  if auth.uid() is null or public.current_user_is_admin() then
    return new;
  end if;
  foreach k in array array['user_id','type','title_ar','body_ar','metadata','action_url','title','body'] loop
    if (new_j ? k) and (new_j -> k) is distinct from (old_j -> k) then
      raise exception 'Changing % is not allowed', k using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists protect_notification_content on public.notifications;
create trigger protect_notification_content
  before update on public.notifications
  for each row execute function public.protect_notification_content();

commit;
