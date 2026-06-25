-- Create lesson_progress table to track which items (video, pdf, quiz) a student has completed
CREATE TABLE IF NOT EXISTS lesson_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    lesson_id UUID REFERENCES lessons(id) ON DELETE CASCADE NOT NULL,
    content_id UUID REFERENCES lesson_contents(id) ON DELETE CASCADE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(student_id, content_id)
);

-- Enable RLS
ALTER TABLE lesson_progress ENABLE ROW LEVEL SECURITY;

-- Policies for lesson_progress
CREATE POLICY "Students can view their own progress" 
ON lesson_progress FOR SELECT 
USING (auth.uid() = student_id);

CREATE POLICY "Students can insert their own progress" 
ON lesson_progress FOR INSERT 
WITH CHECK (auth.uid() = student_id);

-- Add updated_at to platform_pages if missing (standard practice)
-- (Already handled in previous migration, but good to ensure)

-- Logic to track course-level progress:
-- We can calculate this on the fly, but having a view might be faster.
CREATE OR REPLACE VIEW student_course_progress AS
SELECT 
    e.student_id,
    e.course_id,
    COUNT(DISTINCT lp.content_id) FILTER (WHERE lc.content_type IN ('video', 'pdf')) as completed_contents,
    (SELECT COUNT(*) FROM lesson_contents lc2 
     JOIN lessons l2 ON lc2.lesson_id = l2.id 
     WHERE l2.course_id = e.course_id AND lc2.content_type IN ('video', 'pdf')) as total_contents
FROM enrollments e
LEFT JOIN lessons l ON l.course_id = e.course_id
LEFT JOIN lesson_contents lc ON lc.lesson_id = l.id
LEFT JOIN lesson_progress lp ON lp.content_id = lc.id AND lp.student_id = e.student_id
GROUP BY e.student_id, e.course_id;
