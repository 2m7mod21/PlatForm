-- ============================================================
-- SQL Script: Fix Broken Course Images
-- ============================================================

UPDATE courses 
SET thumbnail_url = 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1000'
WHERE title = 'حل بنك أسئلة الوزارة الشامل - 3 ثانوي';

UPDATE courses 
SET thumbnail_url = 'https://images.unsplash.com/photo-1507413245164-6160d8298b31?q=80&w=1000'
WHERE title = 'كورس المتفوقين: مهارات التفكير العليا في الفيزياء';
