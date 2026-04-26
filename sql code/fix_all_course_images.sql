-- ============================================================
-- SQL Script: Fix All 10 Broken Course Images
-- ============================================================

DO $$
DECLARE
    v_titles TEXT[] := ARRAY[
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
    
    v_new_imgs TEXT[] := ARRAY[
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
BEGIN
    FOR i IN 1..10 LOOP
        UPDATE courses 
        SET thumbnail_url = v_new_imgs[i]
        WHERE title = v_titles[i];
    END LOOP;
END $$;
