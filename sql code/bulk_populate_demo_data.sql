-- ============================================================
-- SQL Script: Bulk Populate 10 Additional Courses & 10 Books
-- ============================================================

DO $$
DECLARE
    v_instructor_id UUID;
    v_course_id UUID;
    v_lesson_id UUID;
    v_i INT;
    v_j INT;
    
    -- Course Arrays
    v_course_titles TEXT[] := ARRAY[
        'فيزياء 1 ثانوي - القياس والحركة',
        'فيزياء 1 ثانوي - القوى والحركة (الباب الثاني)',
        'فيزياء 2 ثانوي - الحركة الموجية والاهتزازية',
        'فيزياء 2 ثانوي - خواص الضوء (الانعكاس والانكسار)',
        'فيزياء 2 ثانوي - ميكانيكا الموائع والضغط',
        'مراجعة ليلة الامتحان - الصف الأول الثانوي',
        'مراجعة ليلة الامتحان - الصف الثاني الثانوي',
        'كورس أساسيات الفيزياء والرياضيات التحضيري',
        'حل بنك أسئلة الوزارة الشامل - 3 ثانوي',
        'كورس المتفوقين: مهارات التفكير العليا في الفيزياء'
    ];
    
    v_course_grades TEXT[] := ARRAY[
        'الأول الثانوي', 'الأول الثانوي',
        'الثاني الثانوي', 'الثاني الثانوي', 'الثاني الثانوي',
        'الأول الثانوي', 'الثاني الثانوي',
        'الأول الثانوي', 'الثالث الثانوي', 'الثالث الثانوي'
    ];

    v_course_imgs TEXT[] := ARRAY[
        'https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?q=80&w=1074',
        'https://images.unsplash.com/photo-1708011271954-c0d2b3155ded?q=80&w=1173',
        'https://images.unsplash.com/photo-1635372722656-389f87a941b7?q=80&w=1631',
        'https://images.unsplash.com/photo-1517420704952-d9f39e95b43e?q=80&w=1170',
        'https://images.unsplash.com/photo-1527356900876-cae61d8d8462?q=80&w=1176',
        'https://images.unsplash.com/photo-1707135720210-eafd5343e093?q=80&w=1025',
        'https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?q=80&w=1074',
        'https://images.unsplash.com/photo-1708011271954-c0d2b3155ded?q=80&w=1173',
        'https://images.unsplash.com/photo-1635372722656-389f87a941b7?q=80&w=1631',
        'https://images.unsplash.com/photo-1517420704952-d9f39e95b43e?q=80&w=1170'
    ];

    -- Book Arrays
    v_book_titles TEXT[] := ARRAY[
        'كتاب الامتحان فيزياء 1 ثانوي (شرح)',
        'كتاب الامتحان فيزياء 1 ثانوي (أسئلة)',
        'كتاب الامتحان فيزياء 2 ثانوي (شرح)',
        'كتاب الامتحان فيزياء 2 ثانوي (أسئلة)',
        'مذكرة المراجعة النهائية - 1 ثانوي (ترمم أول)',
        'مذكرة المراجعة النهائية - 2 ثانوي (ترم أول)',
        'سلسلة التفوق: 1000 مسألة في الفيزياء',
        'كتاب نيوتن في الفيزياء - 3 ثانوي',
        'كتاب المرجع في الفيزياء - 3 ثانوي',
        'كراسة الملاحظات الذهبية: ملخص القوانين'
    ];
    
    v_book_grades TEXT[] := ARRAY[
        'الأول الثانوي', 'الأول الثانوي',
        'الثاني الثانوي', 'الثاني الثانوي',
        'الأول الثانوي', 'الثاني الثانوي',
        'الثالث الثانوي', 'الثالث الثانوي', 'الثالث الثانوي',
        'الثالث الثانوي'
    ];

    v_book_imgs TEXT[] := ARRAY[
        'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?q=80&w=1000',
        'https://images.unsplash.com/photo-1543004271-4190c1026603?q=80&w=1000',
        'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?q=80&w=1000',
        'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?q=80&w=1000',
        'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?q=80&w=1000',
        'https://images.unsplash.com/photo-1517673132405-a56a62b18caf?q=80&w=1000',
        'https://images.unsplash.com/photo-1535905557558-afc4877a26fc?q=80&w=1000',
        'https://images.unsplash.com/photo-1541963463532-d68292c34b19?q=80&w=1000',
        'https://images.unsplash.com/photo-1512820790803-83ca734da794?q=80&w=1000',
        'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?q=80&w=1000'
    ];

BEGIN
    -- 1. Get Instructor
    SELECT id INTO v_instructor_id FROM profiles WHERE role IN ('admin', 'super_admin') LIMIT 1;

    -- 2. Bulk Insert 10 Courses
    FOR v_i IN 1..10 LOOP
        v_course_id := gen_random_uuid();
        INSERT INTO courses (id, title, description, thumbnail_url, price, grade_level, status, subject, created_at)
        VALUES (
            v_course_id,
            v_course_titles[v_i],
            'كورس متخصص لطلاب ' || v_course_grades[v_i] || ' يتضمن شرح المنهج وحل تدريبات مكثفة بنظام التعليم الحديث.',
            v_course_imgs[v_i],
            (100 + (v_i * 10)),
            v_course_grades[v_i],
            'published',
            'فيزياء',
            now()
        );

        -- Insert 3 Dummy Lessons per new course
        FOR v_j IN 1..3 LOOP
            v_lesson_id := gen_random_uuid();
            INSERT INTO lessons (id, course_id, title, order_index)
            VALUES (v_lesson_id, v_course_id, 'المحاضرة ' || v_j || ': شرح الجزء ' || v_j, v_j-1);
            
            -- Insert 1 Video Content per lesson
            INSERT INTO lesson_contents (lesson_id, title, content_type, video_url, video_duration_seconds, order_index)
            VALUES (v_lesson_id, 'فيديو الشرح', 'video', 'https://www.youtube.com/watch?v=0pL0m0eLp0c', 1500, 0);
        END LOOP;
    END LOOP;

    -- 3. Bulk Insert 10 Books
    FOR v_i IN 1..10 LOOP
        INSERT INTO public.books (title, description, author, price, discount_price, grade_level, subject, stock_quantity, cover_image_url, status)
        VALUES (
            v_book_titles[v_i],
            'أفضل مراجع الفيزياء لطلاب ' || v_book_grades[v_i] || '. جودة عالية في الطباعة وتنسيق مريح للعين.',
            'أحمد سمارة',
            (120 + (v_i * 5)),
            (110 + (v_i * 5)),
            v_book_grades[v_i],
            'فيزياء',
            100,
            v_book_imgs[v_i],
            'published'
        );
    END LOOP;

END $$;
