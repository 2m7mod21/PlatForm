-- ============================================================
-- SQL Script: Populate Demo Courses for Physics (3rd Secondary)
-- Run this in Supabase SQL Editor
-- ============================================================

DO $$
DECLARE
    v_instructor_id UUID;
    v_course_1_id UUID := gen_random_uuid();
    v_course_2_id UUID := gen_random_uuid();
    v_course_3_id UUID := gen_random_uuid();
    v_course_4_id UUID := gen_random_uuid();
    v_course_5_id UUID := gen_random_uuid();
    v_course_6_id UUID := gen_random_uuid();
    
    v_lesson_id UUID;
    v_i INT;
    v_j INT;
    v_course_ids UUID[] := ARRAY[v_course_1_id, v_course_2_id, v_course_3_id, v_course_4_id, v_course_5_id, v_course_6_id];
    v_course_titles TEXT[] := ARRAY[
        'التيار الكهربي وقانون أوم وقانونا كيرشوف',
        'التأثير المغناطيسي للتيار الكهربي وأجهزة القياس',
        'الحث الكهرومغناطيسي (فصل القمة)',
        'دوائر التيار المتردد والمنطق الرقمي',
        'ازدواجية الموجة والجسيم والفيزياء الحديثة',
        'الفيزياء الذرية والليزر والإلكترونيات'
    ];
    v_course_images TEXT[] := ARRAY[
        'https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?q=80&w=1074',
        'https://images.unsplash.com/photo-1708011271954-c0d2b3155ded?q=80&w=1173',
        'https://images.unsplash.com/photo-1635372722656-389f87a941b7?q=80&w=1631',
        'https://images.unsplash.com/photo-1517420704952-d9f39e95b43e?q=80&w=1170',
        'https://images.unsplash.com/photo-1527356900876-cae61d8d8462?q=80&w=1176',
        'https://images.unsplash.com/photo-1707135720210-eafd5343e093?q=80&w=1025'
    ];
    v_vids TEXT[] := ARRAY[
        'https://www.youtube.com/watch?v=0pL0m0eLp0c',
        'https://www.youtube.com/watch?v=X3pXQ0S3w8A',
        'https://www.youtube.com/watch?v=9_X5_3_R_8A',
        'https://www.youtube.com/watch?v=5W_9_X5_3_R',
        'https://www.youtube.com/watch?v=X3pXQ0S3w8A'
    ];
BEGIN
    -- 1. Get an instructor ID
    SELECT id INTO v_instructor_id FROM profiles WHERE role IN ('admin', 'super_admin') LIMIT 1;
    
    IF v_instructor_id IS NULL THEN
        RAISE EXCEPTION 'No instructor found. Please create an admin account first.';
    END IF;

    -- 2. Insert Courses
    -- 2. Insert Courses
    FOR v_i IN 1..6 LOOP
        INSERT INTO courses (id, title, description, thumbnail_url, price, grade_level, status, subject, created_at)
        VALUES (
            v_course_ids[v_i],
            v_course_titles[v_i],
            'كورس شامل لمنهج الفيزياء الصف الثالث الثانوي، يتضمن شرح مفصل وأمثلة تطبيقية وحلول لأسئلة بنك المعرفة.',
            v_course_images[v_i],
            (150 + (v_i * 20)), -- Dynamic price
            'الثالث الثانوي',
            'published',
            'فيزياء',
            now()
        );
        
        -- 3. Insert 5 Lessons per Course
        FOR v_j IN 1..5 LOOP
            v_lesson_id := gen_random_uuid();
            INSERT INTO lessons (id, course_id, title, order_index, created_at)
            VALUES (
                v_lesson_id,
                v_course_ids[v_i],
                'المحاضرة ' || v_j || ': ' || (CASE WHEN v_j=1 THEN 'تمهيد وأساسيات' WHEN v_j=2 THEN 'شرح القوانين' WHEN v_j=3 THEN 'تطبيقات عملية' WHEN v_j=4 THEN 'حل مسائل متقدمة' ELSE 'مراجعة الفصل' END),
                v_j - 1,
                now()
            );
            
            -- 4. Insert Content for each Lesson (1 Video + 1 PDF)
            INSERT INTO lesson_contents (lesson_id, title, content_type, video_url, video_duration_seconds, order_index, is_mandatory)
            VALUES (
                v_lesson_id,
                'شرح المحاضرة بالفيديو',
                'video',
                v_vids[v_j],
                1200 + (v_j * 100),
                0,
                true
            );
            
            INSERT INTO lesson_contents (lesson_id, title, content_type, pdf_url, order_index, is_mandatory)
            VALUES (
                v_lesson_id,
                'ملخص المحاضرة PDF',
                'pdf',
                'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                1,
                false
            );
        END LOOP;
    END LOOP;
END $$;
