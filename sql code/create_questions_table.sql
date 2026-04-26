-- =====================================================
-- إنشاء جدول الأسئلة (questions) في قاعدة البيانات
-- لحل مشكلة "Could not find the table 'public.questions'"
-- =====================================================

CREATE TABLE IF NOT EXISTS public.questions (
  id uuid default gen_random_uuid() primary key,
  quiz_id uuid references public.quizzes(id) on delete cascade not null,
  prompt_ar text not null,
  type text not null check (type in ('mcq', 'true_false', 'essay')),
  options jsonb,
  correct_answer text,
  points integer default 1,
  image_url text,
  order_index integer default 0,
  created_at timestamp with time zone default now()
);

-- تفعيل سياسات الأمان (Row Level Security)
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

-- 1. السماح للجميع بقراءة الأسئلة (لكي تظهر في الرابط العام وللطلاب)
CREATE POLICY "Anyone can view questions" 
  ON public.questions FOR SELECT 
  USING (true);

-- 2. السماح للمشرفين (Admins) بالإضافة والتعديل والحذف
CREATE POLICY "Admins can manage questions" 
  ON public.questions FOR ALL 
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('admin', 'super_admin')
    )
  );
