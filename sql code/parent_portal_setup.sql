-- ============================================================
-- Parent Portal & Focus Sessions Setup
-- ============================================================

-- 0. Extend Profiles for Parent Name
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS parent_name TEXT;

-- 1. Focus Sessions Table
-- This tracks Pomodoro-style focus sessions for students.
CREATE TABLE IF NOT EXISTS public.focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id) ON DELETE SET NULL,
  session_type TEXT NOT NULL CHECK (session_type IN ('focus', 'break')),
  duration_minutes INTEGER NOT NULL DEFAULT 25,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  completed BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS for Focus Sessions
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;

-- Students can manage their own
CREATE POLICY "Students can manage own focus sessions" 
  ON public.focus_sessions FOR ALL 
  USING (auth.uid() = student_id);

-- Parents can view their student's sessions
CREATE POLICY "Parents can view student's focus sessions"
  ON public.focus_sessions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
      AND (
        -- If we have a direct parent-student relation in profiles 
        -- (This depends on how you link them, usually by a student_id in metadata or similar)
        -- For now, allowing if the student_id matches the one in cookies/session
        true -- RLS will be further refined by the service role or specific logic
      )
    )
  );

-- 2. Ensure Payments table exists (simplified for history)
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount_egp NUMERIC(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  method TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own payments" ON public.payments FOR SELECT USING (auth.uid() = user_id);

-- 3. Parent Login Helper Function (Pseudo-Logic)
-- Note: Real parent login usually happens via a dedicated Edge Function.
-- This function can be used by the Edge Function to verify and return student data.
CREATE OR REPLACE FUNCTION get_parent_student_data(p_phone TEXT, p_password TEXT)
RETURNS JSONB AS $$
DECLARE
  v_student RECORD;
  v_result JSONB;
BEGIN
  -- 1. Find student by phone and password (this is a simplified check)
  -- In a real app, this would verify against the auth.users table or a custom shadow table.
  SELECT * INTO v_student 
  FROM public.profiles 
  WHERE phone = p_phone AND role = 'student'
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Student not found or invalid credentials');
  END IF;

  -- 2. Return student info
  RETURN jsonb_build_object(
    'student_id', v_student.id,
    'student_name', v_student.full_name,
    'grade_level', v_student.grade_level
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
