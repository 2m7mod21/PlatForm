-- =====================================================
-- EXAM SYSTEM — Course Integration + External Links
-- Run in Supabase SQL Editor
-- =====================================================

-- 1. Add quiz content type support to lesson_contents
ALTER TABLE public.lesson_contents
  ADD COLUMN IF NOT EXISTS quiz_id uuid REFERENCES public.quizzes(id) ON DELETE SET NULL;

-- 2. is_mandatory already exists on lesson_contents per the code, but ensure it's there
ALTER TABLE public.lesson_contents
  ADD COLUMN IF NOT EXISTS is_mandatory boolean DEFAULT false;

-- 3. Extend content_type to allow 'quiz' values  
-- (if there's a CHECK constraint, drop and recreate it)
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage
    WHERE table_name = 'lesson_contents' AND constraint_name LIKE '%content_type%'
  ) THEN
    -- Drop any existing check constraint on content_type
    ALTER TABLE public.lesson_contents
      DROP CONSTRAINT IF EXISTS lesson_contents_content_type_check;
  END IF;
END $$;

ALTER TABLE public.lesson_contents
  ADD CONSTRAINT lesson_contents_content_type_check
  CHECK (content_type IN ('video', 'pdf', 'quiz'));

-- 4. Add external link support to quizzes
ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS is_public boolean DEFAULT false;

ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS share_token text;

-- 5. Generate unique share tokens for all quizzes that don't have one
UPDATE public.quizzes
SET share_token = gen_random_uuid()::text
WHERE share_token IS NULL;

-- 6. Create unique index on share_token for fast lookup
CREATE UNIQUE INDEX IF NOT EXISTS quizzes_share_token_idx ON public.quizzes(share_token)
WHERE share_token IS NOT NULL;

-- 7. RLS: Allow public access to quiz data (for external links) when is_public = true
DROP POLICY IF EXISTS "Public quizzes viewable by all" ON public.quizzes;
CREATE POLICY "Public quizzes viewable by all"
  ON public.quizzes FOR SELECT
  USING (is_public = true OR auth.role() = 'authenticated');

-- Public questions access (read-only for authenticated + public quizzes)
DROP POLICY IF EXISTS "Authenticated users can view questions" ON public.questions;
CREATE POLICY "Authenticated users can view questions"
  ON public.questions FOR SELECT
  USING (
    auth.role() = 'authenticated'
    OR EXISTS (
      SELECT 1 FROM public.quizzes q
      WHERE q.id = quiz_id AND q.is_public = true
    )
  );

-- Verify
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name IN ('lesson_contents', 'quizzes')
  AND table_schema = 'public'
  AND column_name IN ('quiz_id', 'is_mandatory', 'is_public', 'share_token', 'content_type')
ORDER BY table_name, column_name;
