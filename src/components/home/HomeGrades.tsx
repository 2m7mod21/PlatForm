"use client";

import React from "react";
import Link from "next/link";
import { GraduationCap, BookOpen, Target, Award } from "lucide-react";

export function HomeGrades() {
  return (
    <section id="grades" className="grades-section" style={{ padding: '100px 5%', background: 'var(--surface)', position: 'relative', overflow: 'hidden' }}>
      {/* Decorative Motifs */}
      <div className="calligraphy-motif motif-dad" style={{ top: '10%', right: '2%', width: '12rem', height: '12rem', animation: 'float-ornament 10s infinite ease-in-out' }} />
      <div className="calligraphy-motif motif-ain" style={{ bottom: '5%', left: '2%', width: '10rem', height: '10rem', animation: 'float-ornament 12s infinite ease-in-out 1s' }} />

      <div className="reveal" style={{ textAlign: 'center', marginBottom: '60px', position: 'relative', zIndex: 2 }}>
        <div className="about-badge" style={{ margin: '0 auto 16px' }}>اختر صفك الدراسي</div>
        <h2 className="section-title" style={{ fontSize: '3.5rem', fontWeight: 900, color: 'var(--text)' }}>الصفوف <span className="gradient-text">الدراسية</span></h2>
        <p style={{ color: 'var(--text-secondary)', maxWidth: '600px', margin: '10px auto', fontWeight: 600 }}>نقدم محتوى تعليمي متخصص وشامل لجميع صفوف المرحلة الإعدادية والثانوية</p>
      </div>

      <div className="grades-container" style={{ maxWidth: '1280px', margin: '0 auto' }}>
        {/* Secondary Stage */}
        <div className="stage-block reveal" style={{ marginBottom: '60px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '30px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'var(--accent-glow)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent)' }}>
              <GraduationCap size={24} />
            </div>
            <h3 style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--text)' }}>المرحلة الثانوية</h3>
          </div>
          <div className="features-grid">
            {[
              { id: 'sec1', name: 'الأول الثانوي', desc: 'تأسيس قوي في الرياضيات ومنهج متطور لمواكبة النظام الجديد' },
              { id: 'sec2', name: 'الثاني الثانوي', desc: 'شرح مفصل لجميع فروع الرياضيات (بحتة وتطبيقية) للقسمين العلمي والأدبي' },
              { id: 'sec3', name: 'الثالث الثانوي', desc: 'الطريق للدرجة النهائية والتميز في الثانوية العامة مع أقوى المراجعات' },
            ].map((grade) => (
              <div key={grade.id} className="feature-card">
                <div className="feature-icon-box"><BookOpen /></div>
                <h4 className="feature-title">{grade.name}</h4>
                <p className="feature-desc">{grade.desc}</p>
                <Link href={`/courses?grade=${grade.id}`} className="btn-course-details" style={{ marginTop: '20px' }}>استكشف الدروس</Link>
              </div>
            ))}
          </div>
        </div>

        {/* Prep Stage */}
        {/* <div className="stage-block reveal">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '30px' }}>
            <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#10b981' }}>
              <Target size={24} />
            </div>
            <h3 style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--text)' }}>المرحلة الإعدادية</h3>
          </div>
          <div className="features-grid">
            {[
              { id: 'prep1', name: 'الأول الإعدادي', desc: 'تبسيط الرياضيات لأولى خطوات المرحلة الإعدادية بأحدث الأساليب' },
              { id: 'prep2', name: 'الثاني الإعدادي', desc: 'تعميق المفاهيم الرياضية بأسلوب مشوق يضمن الفهم قبل الحفظ' },
              { id: 'prep3', name: 'الثالث الإعدادي', desc: 'مراجعات نهائية وتجهيز شامل للشهادة الإعدادية لضمان التفوق' },
            ].map((grade) => (
              <div key={grade.id} className="feature-card">
                <div className="feature-icon-box" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', borderColor: 'rgba(16, 185, 129, 0.2)' }}><Award /></div>
                <h4 className="feature-title">{grade.name}</h4>
                <p className="feature-desc">{grade.desc}</p>
                <Link href={`/courses?grade=${grade.id}`} className="btn-course-details" style={{ marginTop: '20px', borderColor: 'rgba(16, 185, 129, 0.3)', color: '#10b981' }}>استكشف الدروس</Link>
              </div>
            ))}
          </div>
        </div> */}
      </div>
    </section>
  );
}
