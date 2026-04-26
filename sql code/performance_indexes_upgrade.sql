-- Performance indexes for high-traffic dashboards and student activity

CREATE INDEX IF NOT EXISTS idx_forum_questions_status_created_at
  ON public.forum_questions(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_questions_status_category_created_at
  ON public.forum_questions(status, category_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_questions_status_user_created_at
  ON public.forum_questions(status, user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_answers_question_created_at
  ON public.forum_answers(question_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_answers_user_created_at
  ON public.forum_answers(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_forum_votes_question_vote_type
  ON public.forum_votes(question_id, vote_type);

CREATE INDEX IF NOT EXISTS idx_profiles_grade_level
  ON public.profiles(grade_level);

CREATE INDEX IF NOT EXISTS idx_profiles_role
  ON public.profiles(role);

CREATE INDEX IF NOT EXISTS idx_payments_status_created_at
  ON public.payments(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_payments_user_created_at
  ON public.payments(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read_created
  ON public.notifications(user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_courses_grade_status_created
  ON public.courses(grade_level, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_books_grade_status_created
  ON public.books(grade_level, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_book_orders_status_created
  ON public.book_orders(status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_enrollments_student_course
  ON public.enrollments(student_id, course_id);

CREATE INDEX IF NOT EXISTS idx_student_sessions_student_created
  ON public.student_sessions(student_id, created_at DESC);
