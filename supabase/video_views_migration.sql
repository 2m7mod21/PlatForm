-- ═══════════════════════════════════════════════════════════════════
-- Migration: Video View Tracking System
-- ═══════════════════════════════════════════════════════════════════
-- Run this SQL in the Supabase SQL Editor (Dashboard → SQL Editor)
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. Add view-limit columns to lesson_contents ─────────────────────────
-- These columns allow admins to control view limits per individual lesson.
ALTER TABLE public.lesson_contents
  ADD COLUMN IF NOT EXISTS max_views          integer DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS view_limit_enabled boolean DEFAULT false;

-- ── 2. Create video_views table ──────────────────────────────────────────
-- Tracks every unique watch event (one row per student+content per day).
-- A "view" is only recorded when the student watches ≥ 40% of the video.
CREATE TABLE IF NOT EXISTS public.video_views (
  id           uuid    DEFAULT uuid_generate_v4() PRIMARY KEY,
  student_id   uuid    REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  content_id   uuid    REFERENCES public.lesson_contents(id) ON DELETE CASCADE NOT NULL,
  view_date    date    DEFAULT CURRENT_DATE NOT NULL,
  viewed_at    timestamp with time zone DEFAULT NOW() NOT NULL,

  -- Prevent duplicate views per student per content per day
  UNIQUE(student_id, content_id, view_date)
);

-- ── 3. Row Level Security ────────────────────────────────────────────────
ALTER TABLE public.video_views ENABLE ROW LEVEL SECURITY;

-- Students can only see and insert their own view records
CREATE POLICY "Students can manage their own views"
  ON public.video_views
  FOR ALL
  USING (auth.uid() = student_id);

-- Admins can see all view records (for analytics)
CREATE POLICY "Admins can view all video views"
  ON public.video_views
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND role IN ('admin', 'super_admin')
    )
  );

-- ── 4. Indexes for performance ───────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_video_views_student    ON public.video_views(student_id);
CREATE INDEX IF NOT EXISTS idx_video_views_content    ON public.video_views(content_id);
CREATE INDEX IF NOT EXISTS idx_video_views_student_content ON public.video_views(student_id, content_id);

-- ── 5. Example: Set view limits via admin SQL or dashboard ───────────────
-- To enable view limit for a specific lesson content:
--   UPDATE public.lesson_contents
--   SET view_limit_enabled = true, max_views = 3
--   WHERE id = 'YOUR_CONTENT_ID_HERE';
--
-- To disable view limit for a specific lesson:
--   UPDATE public.lesson_contents
--   SET view_limit_enabled = false
--   WHERE id = 'YOUR_CONTENT_ID_HERE';

-- ── 6. Helper view: Total views per student per content ──────────────────
CREATE OR REPLACE VIEW public.student_video_view_counts AS
SELECT
  student_id,
  content_id,
  COUNT(*)::integer AS total_views,
  MAX(viewed_at)    AS last_viewed_at
FROM public.video_views
GROUP BY student_id, content_id;
