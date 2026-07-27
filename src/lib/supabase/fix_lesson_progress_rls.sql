-- ─────────────────────────────────────────────────────────────────────────────
-- Fix: lesson_progress missing UPDATE RLS policy
--
-- Problem: The `upsert` call in markContentAsCompleted() was silently failing
-- because lesson_progress only had INSERT + SELECT policies. When Supabase
-- turns upsert into an UPDATE for existing rows, RLS blocks it → the server
-- action returns { success: false } → the client shows
-- "فشل في مزامنة تقدمك، يرجى التحقق من اتصالك".
--
-- Fix A (applied in code): switched to INSERT + ignore duplicate (23505).
-- Fix B (this file): also add an UPDATE policy so future upserts also work.
-- ─────────────────────────────────────────────────────────────────────────────

-- Allow students to update their own progress rows
CREATE POLICY "Students can update their own progress"
ON lesson_progress FOR UPDATE
USING (auth.uid() = student_id)
WITH CHECK (auth.uid() = student_id);

-- Also ensure the course_id column exists (some older schemas omit it).
-- If it already exists this is a no-op.
ALTER TABLE lesson_progress
  ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES courses(id) ON DELETE CASCADE;
