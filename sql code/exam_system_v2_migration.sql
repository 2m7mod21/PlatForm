-- =====================================================
-- EXAM SYSTEM v2 — Database Migration
-- Run in Supabase SQL Editor
-- =====================================================

-- 1. Add 'percentage' column to quiz_attempts (if missing)
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS percentage integer DEFAULT 0;

-- 2. Add 'max_score' column to quiz_attempts (stores snapshot of max at submission time)
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS max_score integer DEFAULT 0;

-- 3. Ensure quiz_attempts has 'status' column with default 'submitted'
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'submitted'
  CHECK (status IN ('submitted', 'graded', 'pending'));

-- 4. Ensure quiz_attempts has 'answers' column (raw submitted answers, JSON)
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS answers jsonb DEFAULT '{}'::jsonb;

-- 5. Ensure question_results uses correct structure
-- (Already JSONB — just ensure it exists)
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS question_results jsonb DEFAULT '{}'::jsonb;

-- 6. Ensure 'passing_score' exists on quizzes table
ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS passing_score integer DEFAULT 50;

-- 7. Ensure quizzes has title_ar
ALTER TABLE public.quizzes
  ADD COLUMN IF NOT EXISTS title_ar text;

-- 8. Update any existing attempts that are missing percentage
UPDATE public.quiz_attempts
SET percentage = CASE 
  WHEN max_score > 0 THEN ROUND((total_score::numeric / max_score::numeric) * 100)::integer
  ELSE 0
END
WHERE percentage IS NULL OR percentage = 0;

-- 9. RLS Policies for quiz_attempts
-- Students can see only their own attempts
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'quiz_attempts' AND policyname = 'Students can view own attempts'
  ) THEN
    CREATE POLICY "Students can view own attempts"
      ON public.quiz_attempts FOR SELECT
      USING (student_id = auth.uid());
  END IF;
END $$;

-- Students CAN insert their own attempts (needed for submit action via admin client)
-- Admins bypass via service role key

-- Questions SELECT policy — all authenticated users can read
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'questions' AND policyname = 'Authenticated users can view questions'
  ) THEN
    CREATE POLICY "Authenticated users can view questions"
      ON public.questions FOR SELECT
      USING (auth.role() = 'authenticated');
  END IF;
END $$;

-- 10. Verify
SELECT 
  column_name, data_type, column_default, is_nullable
FROM information_schema.columns
WHERE table_name IN ('quiz_attempts', 'quizzes', 'questions')
  AND table_schema = 'public'
ORDER BY table_name, ordinal_position;
