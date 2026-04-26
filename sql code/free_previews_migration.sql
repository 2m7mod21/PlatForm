-- Migration: Add is_free_preview to lessons and lesson_contents
-- Purpose: Allow students to view specific lessons/videos without full enrollment/subscription.

ALTER TABLE public.lessons ADD COLUMN IF NOT EXISTS is_free_preview BOOLEAN DEFAULT false;
ALTER TABLE public.lesson_contents ADD COLUMN IF NOT EXISTS is_free_preview BOOLEAN DEFAULT false;
