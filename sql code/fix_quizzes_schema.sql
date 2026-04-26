-- =====================================================
-- إصلاح جدول الاختبارات (quizzes) - أضف الأعمدة المفقودة
-- شغّل هذا الكود في Supabase SQL Editor
-- =====================================================

-- 1. إضافة عمود passing_score (درجة النجاح)
ALTER TABLE public.quizzes 
ADD COLUMN IF NOT EXISTS passing_score integer DEFAULT 50;

-- 2. إضافة عمود is_public (تفعيل الرابط العام)
ALTER TABLE public.quizzes 
ADD COLUMN IF NOT EXISTS is_public boolean DEFAULT false;

-- 3. إضافة عمود public_link_id (رابط الاختبار العام)
ALTER TABLE public.quizzes 
ADD COLUMN IF NOT EXISTS public_link_id text;

-- 4. إضافة عمود total_points (إجمالي الدرجات)
ALTER TABLE public.quizzes 
ADD COLUMN IF NOT EXISTS total_points integer DEFAULT 0;

-- 5. جعل course_id اختياري (لأن بعض الاختبارات "حرة" غير مرتبطة بدورة)
ALTER TABLE public.quizzes 
ALTER COLUMN course_id DROP NOT NULL;

-- 6. جعل duration_minutes اختياري مع قيمة افتراضية
ALTER TABLE public.quizzes 
ALTER COLUMN duration_minutes SET DEFAULT 30;

-- 7. جعل max_score اختياري مع قيمة افتراضية (للتوافق مع الكود القديم)
ALTER TABLE public.quizzes 
ALTER COLUMN max_score SET DEFAULT 0;

-- تأكيد النتيجة
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'quizzes' 
ORDER BY ordinal_position;
