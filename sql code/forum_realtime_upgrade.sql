-- =============================================
-- Forum Realtime + Grade Scope Upgrade
-- =============================================

-- 1) Store the student's grade directly on each question for fast filtering
ALTER TABLE public.forum_questions
ADD COLUMN IF NOT EXISTS grade_level TEXT;

UPDATE public.forum_questions AS questions
SET grade_level = profiles.grade_level
FROM public.profiles AS profiles
WHERE profiles.id = questions.user_id
  AND (questions.grade_level IS NULL OR questions.grade_level = '');

CREATE INDEX IF NOT EXISTS idx_forum_questions_status_grade_created
  ON public.forum_questions(status, grade_level, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_questions_user_created
  ON public.forum_questions(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_answers_question_created
  ON public.forum_answers(question_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_votes_question_user
  ON public.forum_votes(question_id, user_id);

-- 2) Restrict students to their own grade, while admins still see everything
DROP POLICY IF EXISTS "Everyone can view questions" ON public.forum_questions;
CREATE POLICY "Users can view allowed questions"
  ON public.forum_questions FOR SELECT
  USING (
    status = 'approved'
    AND (
      user_id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.profiles AS admin_profile
        WHERE admin_profile.id = auth.uid()
          AND admin_profile.role IN ('admin', 'super_admin')
      )
      OR EXISTS (
        SELECT 1
        FROM public.profiles AS viewer_profile
        WHERE viewer_profile.id = auth.uid()
          AND viewer_profile.role = 'student'
          AND (
            viewer_profile.grade_level = forum_questions.grade_level
            OR forum_questions.grade_level IS NULL
          )
      )
    )
  );

-- 3) Keep future questions in sync if old code inserts without grade_level
CREATE OR REPLACE FUNCTION public.sync_forum_question_grade_level()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.grade_level IS NULL OR NEW.grade_level = '' THEN
    SELECT grade_level
    INTO NEW.grade_level
    FROM public.profiles
    WHERE id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS forum_questions_sync_grade_level ON public.forum_questions;
CREATE TRIGGER forum_questions_sync_grade_level
  BEFORE INSERT OR UPDATE ON public.forum_questions
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_forum_question_grade_level();

-- 4) Allow admins and the question owner to reply inside the same thread
DROP POLICY IF EXISTS "Admins can create answers" ON public.forum_answers;
CREATE POLICY "Admins and question owner can create answers"
  ON public.forum_answers FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND (
      EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE profiles.id = auth.uid()
          AND profiles.role IN ('admin', 'super_admin')
      )
      OR EXISTS (
        SELECT 1
        FROM public.forum_questions
        WHERE forum_questions.id = forum_answers.question_id
          AND forum_questions.user_id = auth.uid()
      )
    )
  );
