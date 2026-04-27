"use client";

import React from "react";

export function HomeFeatures() {
  const features = [
    { icon: "🎬", title: "شرح مرئي احترافي", desc: "فيديوهات عالية الجودة تسهل وصول المعلومة بوضوح وبساطة." },
    { icon: "🧪", title: "تجارب تفاعلية", desc: "ربط القوانين الرياضية بالواقع الملموس لترسيخ الفهم العميق." },
    { icon: "📱", title: "تعلم من أي مكان", desc: "منصة متطورة تعمل بسلاسة على جميع أجهزة الموبايل والتابلت." },
    { icon: "📝", title: "اختبارات دورية", desc: "تقييم مستمر لمستوى الطالب مع تصحيح فوري وتحليل للأخطاء." },
    { icon: "💎", title: "محتوى حصري", desc: "ملخصات وملازم شاملة تغطي كل جوانب المنهج والامتحانات." },
    { icon: "🤝", title: "دعم مستمر", desc: "فريق متخصص للرد على استفسارات الطلاب العلمية في أي وقت." }
  ];

  return (
    <section className="features-section" id="features" style={{ padding: '120px 5%', position: 'relative' }}>
      <div className="grid-lines" style={{ opacity: 0.05 }}></div>
      <div style={{ textAlign: 'center', marginBottom: '80px', position: 'relative', zIndex: 2 }}>
        <div className="about-badge reveal">Features</div>
        <h2 className="section-title reveal" style={{ fontSize: '3.5rem' }}>لماذا <span className="gradient-text">تختارنا؟</span></h2>
        <p className="reveal" style={{ color: 'var(--text-secondary)', fontWeight: 700, marginTop: '10px' }}>نحن نقدم لك تجربة تعليمية متكاملة تضمن لك التفوق</p>
      </div>
      <div className="features-grid" style={{ maxWidth: '1280px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
        {features.map((f, i) => (
          <div key={i} className="feature-card reveal">
            <div className="feature-step">0{i + 1}</div>
            <div className="feature-icon-box">{f.icon}</div>
            <h3 className="feature-title">{f.title}</h3>
            <p className="feature-desc">{f.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
