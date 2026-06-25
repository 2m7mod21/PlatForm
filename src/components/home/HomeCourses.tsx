"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type CoursePreview = {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  grade_level: string | null;
  price: number | null;
};

type HomeCoursesProps = {
  initialCourses?: CoursePreview[];
};

export function HomeCourses({ initialCourses = [] }: HomeCoursesProps) {
  const [realCourses, setRealCourses] = useState<CoursePreview[]>(initialCourses);
  const [loadingCourses, setLoadingCourses] = useState(initialCourses.length === 0);
  const supabase = createClient();

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const { data, error } = await supabase
          .from("courses")
          .select("id, title, description, thumbnail_url, grade_level, price")
          .eq("status", "published")
          .order("created_at", { ascending: false })
          .limit(3);

        if (error) throw error;
        setRealCourses(data || []);

        // Re-run observer for new elements
        setTimeout(() => {
          const observer = new IntersectionObserver(
            (entries) => {
              entries.forEach((e) => {
                if (e.isIntersecting) {
                  e.target.classList.add("visible");
                }
              });
            },
            { threshold: 0.1 }
          );
          document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));
        }, 100);
      } catch (err) {
        console.error("Error fetching courses:", err);
      } finally {
        setLoadingCourses(false);
      }
    };

    if (initialCourses.length === 0) {
      void fetchCourses();
    }
  }, [initialCourses.length, supabase]);

  return (
    <section className="courses-section" id="courses" style={{ position: 'relative', overflow: 'hidden' }}>
      {/* Decorative Ornaments */}
      <div className="grid-lines" style={{ opacity: 0.03 }}></div>
      <div className="calligraphy-motif" style={{ top: '15%', left: '2%', fontSize: '11rem', animation: 'float-ornament 8s infinite ease-in-out' }}>ض</div>
      <div className="calligraphy-motif" style={{ bottom: '15%', right: '2%', fontSize: '13rem', animation: 'float-ornament 10s infinite ease-in-out 1s' }}>ع</div>

      <div style={{ textAlign: 'center', marginBottom: '60px', position: 'relative', zIndex: 2 }}>
        <div className="about-badge reveal">Latest Courses</div>
        <h2 className="section-title reveal" style={{ fontSize: '3.5rem' }}>احدث <span className="gradient-text">الكورسات</span></h2>
        <p className="reveal" style={{ color: 'var(--text-secondary)', fontWeight: 700, marginTop: '10px' }}>استكشف مجموعة مختارة من أفضل دوراتنا التعليمية</p>
      </div>

      <div className="course-grid-new">
        {loadingCourses ? (
          <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '60px' }}>
            <Loader2 className="animate-spin" size={40} style={{ margin: '0 auto 16px', color: 'var(--accent)' }} />
            <p style={{ color: 'var(--text-secondary)', fontWeight: 800 }}>جاري تحميل الكورسات...</p>
          </div>
        ) : (
          realCourses.map((course) => (
            <div key={course.id} className="course-card-new reveal">
              <div className="course-card-thumb">
                <Image
                  src={course.thumbnail_url || "/images/course-placeholder.jpg"}
                  alt={course.title}
                  width={400}
                  height={275}
                  className="object-cover w-full h-full"
                  loading="lazy"
                />
              </div>
              <div className="course-card-content">
                <h3 className="course-card-title">{course.title}</h3>
                <p className="course-card-desc">{course.description || "لا يوجد وصف متوفر لهذا الكورس حالياً."}</p>

                <Link href={`/courses/${course.id}`} className="btn-course-details">تفاصيل الكورس</Link>
                <Link href={`/register?courseId=${course.id}`} className="btn-course-enroll">اشترك الآن</Link>

                <div className="course-card-footer">
                  <div className="course-price-tag">
                    {course.price || 0} ج.م
                  </div>
                  <div className="course-meta-info">
                    {course.grade_level || "جميع المراحل"}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <div style={{ textAlign: 'center', marginTop: '60px' }}>
        <Link href="/courses" className="btn-hero reveal" style={{ padding: '14px 36px', fontSize: '1rem' }}>مشاهدة جميع الكورسات</Link>
      </div>
    </section>
  );
}
