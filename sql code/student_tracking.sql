-- ============================================================
-- Student Tracking System - Run this in Supabase SQL Editor
-- ============================================================

-- 1. Track daily platform session time
CREATE TABLE IF NOT EXISTS student_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  session_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  session_end TIMESTAMPTZ,
  duration_minutes INT GENERATED ALWAYS AS (
    CASE
      WHEN session_end IS NOT NULL
      THEN EXTRACT(EPOCH FROM (session_end - session_start)) / 60
      ELSE NULL
    END
  ) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can insert own sessions" ON student_sessions;
CREATE POLICY "Students can insert own sessions" ON student_sessions
  FOR INSERT WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students can update own sessions" ON student_sessions;
CREATE POLICY "Students can update own sessions" ON student_sessions
  FOR UPDATE USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Admins can view all sessions" ON student_sessions;
CREATE POLICY "Admins can view all sessions" ON student_sessions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND role IN ('admin', 'super_admin')
    )
    OR auth.uid() = student_id
  );

-- 2. Indexes for performance
CREATE INDEX IF NOT EXISTS idx_sessions_student ON student_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_sessions_start ON student_sessions(session_start);

-- 3. View: Student summary stats for admin
DROP VIEW IF EXISTS admin_student_stats CASCADE;
CREATE OR REPLACE VIEW admin_student_stats AS
SELECT
  p.id AS student_id,
  p.full_name AS name,
  p.phone,
  p.grade_level,
  p.approval_status,
  p.created_at AS registered_at,
  p.avatar_url,
  -- Use subqueries to avoid Cartesian product multiplication (Only count sessions >= 15 mins)
  (SELECT COALESCE(SUM(duration_minutes), 0) FROM student_sessions WHERE student_id = p.id AND duration_minutes >= 15) AS total_minutes,
  (SELECT COUNT(DISTINCT lesson_id) FROM lesson_progress WHERE student_id = p.id AND completed_at IS NOT NULL) AS completed_lessons,
  (SELECT COUNT(*) FROM quiz_attempts WHERE student_id = p.id) AS total_quizzes,
  (
    SELECT COALESCE(AVG((qa.total_score::float / NULLIF(q.max_score, 0)) * 100), 0)
    FROM quiz_attempts qa
    JOIN quizzes q ON q.id = qa.quiz_id
    WHERE qa.student_id = p.id
  ) AS avg_quiz_score,
  (
    SELECT COALESCE(MAX((qa.total_score::float / NULLIF(q.max_score, 0)) * 100), 0)
    FROM quiz_attempts qa
    JOIN quizzes q ON q.id = qa.quiz_id
    WHERE qa.student_id = p.id
  ) AS best_quiz_score,
  (SELECT MAX(created_at) FROM student_sessions WHERE student_id = p.id) AS last_active
FROM profiles p
WHERE p.role = 'student'
GROUP BY p.id, p.full_name, p.phone, p.grade_level, p.approval_status, p.created_at, p.avatar_url;

-- Grant access to admin_student_stats view
GRANT SELECT ON admin_student_stats TO authenticated;

-- 4. Function to get student detail for admin
CREATE OR REPLACE FUNCTION get_student_detail(p_student_id UUID)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT json_build_object(
    'profile', row_to_json(p.*),
    'total_minutes', COALESCE(SUM(ss.duration_minutes), 0),
    'completed_lessons', COUNT(DISTINCT lp.lesson_id),
    'total_quizzes', COUNT(DISTINCT qa.id),
    'avg_score', COALESCE(AVG(qa.total_score), 0)
  )
  INTO result
  FROM profiles p
  LEFT JOIN student_sessions ss ON ss.student_id = p.id
  LEFT JOIN lesson_progress lp ON lp.student_id = p.id AND lp.completed_at IS NOT NULL
  LEFT JOIN quiz_attempts qa ON qa.student_id = p.id
  WHERE p.id = p_student_id
  GROUP BY p.id;

  RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
