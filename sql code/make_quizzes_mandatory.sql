-- =====================================================
-- إضافة عمود is_mandatory لجدول lesson_contents
-- يتيح جعل الكويز أو أي محتوى إلزامياً لفتح المحتوى الذي يليه
-- =====================================================

ALTER TABLE public.lesson_contents ADD COLUMN IF NOT EXISTS is_mandatory BOOLEAN DEFAULT false;

-- To confirm:
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'lesson_contents' AND column_name = 'is_mandatory';
