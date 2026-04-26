-- ==========================================
-- Forum System Admin Policies - FIX
-- Run this in Supabase SQL Editor
-- ==========================================

-- 1. Policies for forum_categories
DROP POLICY IF EXISTS "Admins can manage categories" ON forum_categories;
CREATE POLICY "Admins can manage categories" ON forum_categories
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND (role = 'admin' OR role = 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND (role = 'admin' OR role = 'super_admin')
    )
  );

-- 2. Policies for forum_settings (for AI toggle)
DROP POLICY IF EXISTS "Everyone can view settings" ON forum_settings;
CREATE POLICY "Everyone can view settings" ON forum_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage settings" ON forum_settings;
CREATE POLICY "Admins can manage settings" ON forum_settings
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND (role = 'admin' OR role = 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND (role = 'admin' OR role = 'super_admin')
    )
  );

-- 3. Policies for forum_questions (Admin moderation)
DROP POLICY IF EXISTS "Admins can manage all questions" ON forum_questions;
CREATE POLICY "Admins can manage all questions" ON forum_questions
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND (role = 'admin' OR role = 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND (role = 'admin' OR role = 'super_admin')
    )
  );

-- 4. Policies for forum_answers (Admin moderation)
DROP POLICY IF EXISTS "Admins can manage all answers" ON forum_answers;
CREATE POLICY "Admins can manage all answers" ON forum_answers
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND (role = 'admin' OR role = 'super_admin')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND (role = 'admin' OR role = 'super_admin')
    )
  );
