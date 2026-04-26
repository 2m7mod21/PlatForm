-- Add permissions column to profiles table for admin RBAC
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS permissions text[] DEFAULT NULL;

-- Example to grant Super Admin role and full permissions to an existing user:
-- UPDATE public.profiles 
-- SET role = 'super_admin', 
--     permissions = ARRAY['manage_students', 'manage_payments', 'manage_courses', 'manage_library', 'view_reports', 'manage_notifications', 'manage_settings', 'manage_support', 'manage_admins'] 
-- WHERE email = 'admin@example.com';
