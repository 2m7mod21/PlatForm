-- Add question_results column to quiz_attempts if it doesn't exist
-- This column stores the detailed grading results for each question

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'quiz_attempts' 
        AND column_name = 'question_results'
    ) THEN
        ALTER TABLE public.quiz_attempts ADD COLUMN question_results JSONB;
    END IF;
END $$;
