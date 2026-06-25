"use client";

import React from "react";
import { motion } from "framer-motion";

export function HomeFeatures() {
  const features = [
    { 
      icon: <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.934a.5.5 0 0 0-.777-.416L16 11"/><rect width="16" height="14" x="0" y="5" rx="3"/></svg>, 
      title: "شرح مرئي احترافي", 
      desc: "فيديوهات عالية الجودة تسهل وصول المعلومة بوضوح وبساطة." 
    },
    { 
      icon: <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>, 
      title: "تجارب تفاعلية", 
      desc: "ربط القوانين اللغوية بالواقع الملموس لترسيخ الفهم العميق." 
    },
    { 
      icon: <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>, 
      title: "تعلم من أي مكان", 
      desc: "منصة متطورة تعمل بسلاسة على جميع أجهزة الموبايل والتابلت." 
    },
    { 
      icon: <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="16" x2="8" y1="13" y2="13"/><line x1="16" x2="8" y1="17" y2="17"/><line x1="10" x2="8" y1="9" y2="9"/></svg>, 
      title: "اختبارات دورية", 
      desc: "تقييم مستمر لمستوى الطالب مع تصحيح فوري وتحليل للأخطاء." 
    },
    { 
      icon: <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>, 
      title: "محتوى حصري", 
      desc: "ملخصات وملازم شاملة تغطي كل جوانب المنهج والامتحانات." 
    },
    { 
      icon: <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l4 4V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v10z"/></svg>, 
      title: "دعم مستمر", 
      desc: "فريق متخصص للرد على استفسارات الطلاب العلمية في أي وقت." 
    }
  ];

  return (
    <section className="features-section" id="features">
      <div className="grid-lines" style={{ opacity: 0.05 }}></div>
      
      {/* Decorative Motifs */}
      <motion.div className="calligraphy-motif motif-dad" style={{ top: '5%', left: '5%', width: '10rem', height: '10rem' }} animate={{ y: [0, -20, 0] }} transition={{ duration: 8, repeat: Infinity }} />
      <motion.div className="calligraphy-motif motif-ain" style={{ bottom: '10%', right: '5%', width: '14rem', height: '14rem' }} animate={{ y: [0, 20, 0] }} transition={{ duration: 10, repeat: Infinity }} />

      <div className="container">
        <div style={{ textAlign: 'center', marginBottom: '60px' }}>
          <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} className="about-badge">نظام تعليمي متكامل</motion.div>
          <motion.h2 initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} className="section-title">لماذا <span className="gradient-text">تختارنا؟</span></motion.h2>
          <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} style={{ color: 'var(--text-secondary)', fontWeight: 700, marginTop: '10px' }}>نحن نقدم لك تجربة تعليمية متكاملة تضمن لك التفوق</motion.p>
        </div>

        <motion.div 
          className="features-grid"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          variants={{
            visible: { transition: { staggerChildren: 0.1 } }
          }}
        >
          {features.map((f, i) => (
            <motion.div 
              key={i} 
              className="feature-card premium-glass-card"
              variants={{
                hidden: { opacity: 0, y: 20 },
                visible: { opacity: 1, y: 0 }
              }}
              whileHover={{ y: -10, transition: { duration: 0.3 } }}
            >
              <div className="feature-step">0{i + 1}</div>
              <div className="feature-icon-box" style={{ color: 'var(--accent)' }}>{f.icon}</div>
              <h3 className="feature-title">{f.title}</h3>
              <p className="feature-desc">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
