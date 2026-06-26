"use client";

import React, { useRef, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";

export function HomeHero() {
  const mathSymbolsRef = useRef<HTMLDivElement>(null);
  const [particles, setParticles] = useState<{ char: string; motifClass: string; left: string; top: string; fontSize: string; delay: number; duration: number }[]>([]);
  const [isMobile, setIsMobile] = useState(true);

  useEffect(() => {
    // تحقق من حجم الشاشة
    const mobile = window.innerWidth < 768;
    setIsMobile(mobile);
    
    // على الموبايل: لا نُظهر أي جسيمات
    if (mobile) return;

    const arabicChars = [
      { char: 'ض', cls: 'motif-dad' },
      { char: 'ع', cls: 'motif-ain' },
      { char: 'أ', cls: 'motif-alef' },
      { char: 'ب', cls: 'motif-beh' },
    ];
    // 5 جسيمات فقط بدلاً من 14
    const newParticles = Array.from({ length: 5 }).map(() => {
      const pick = arabicChars[Math.floor(Math.random() * arabicChars.length)];
      return {
        char: pick.char,
        motifClass: pick.cls,
        left: `${Math.random() * 90}%`,
        top: `${Math.random() * 90}%`,
        fontSize: `${2 + Math.random() * 2}rem`,
        delay: Math.random() * 4,
        duration: 12 + Math.random() * 8
      };
    });
    setParticles(newParticles);
  }, []);

  const calligraphyLetters = [
    { char: 'ض', motif: 'motif-dad', top: '12%', left: '4%', fontSize: '14rem', delay: 0 },
    { char: 'ع', motif: 'motif-ain', top: '58%', right: '2%', fontSize: '16rem', delay: 2 },
  ];

  return (
    <section className="hero">
      {/* Dynamic Background */}
      <div className="hero-bg">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
        <div className="grid-lines"></div>
        {/* دوران الخلفية - ديسكتوب فقط */}
        {!isMobile && <div className="bg-glow-animated"></div>}
        
        {/* الجسيمات - ديسكتوب فقط */}
        {!isMobile && particles.map((p, i) => (
          <motion.div
            key={i}
            className={`arabic-particle ${p.motifClass}`}
            style={{ left: p.left, top: p.top, fontSize: p.fontSize }}
            animate={{ 
              y: [0, -30, 0], 
              opacity: [0.03, 0.08, 0.03],
            }}
            transition={{ duration: p.duration, repeat: Infinity, delay: p.delay, ease: "easeInOut" }}
          >
            {p.char}
          </motion.div>
        ))}

        {/* الحروف الخطية الكبيرة - ديسكتوب فقط */}
        {!isMobile && (
          <>
            <div
              className="calligraphy-motif motif-dad"
              style={{ top: '12%', left: '4%', fontSize: '10rem' }}
            >ض</div>
            <div
              className="calligraphy-motif motif-ain"
              style={{ top: '58%', right: '2%', fontSize: '12rem' }}
            >ع</div>
          </>
        )}

        {/* موجة SVG السفلية */}
        <div className="absolute bottom-0 left-0 w-full opacity-10">
          <svg viewBox="0 0 1440 320" xmlns="http://www.w3.org/2000/svg">
            <path fill="var(--accent)" fillOpacity="1" d="M0,224L48,213.3C96,203,192,181,288,181.3C384,181,480,203,576,213.3C672,224,768,224,864,208C960,192,1056,160,1152,144C1248,128,1344,128,1392,128L1440,128L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"></path>
          </svg>
        </div>
      </div>

      <div className="hero-inner" style={{ zIndex: 10 }}>
        <motion.div 
          className="hero-text"
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
        >
          <motion.div 
            className="about-badge"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
                 منصة الأستاذ مسعود شوقي
          </motion.div>
          <motion.h1 
            className="hero-h1"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            أطلق شغفك للتميز<br /><span className="gradient-text">في اللغة العربية</span>
          </motion.h1>
          <motion.p 
            className="hero-desc"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
          >
            استمتع برحلة تعليمية فريدة تجمع بين متعة التعلم وأصالة اللغة مع الأستاذ مسعود شوقي. مناهجنا مصممة لتجعل منك خبيراً لغوياً ومبدعاً.
          </motion.p>
          <motion.div 
            className="hero-cta"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
          >
            <Link href="/register" className="btn-hero" style={{ marginRight: '0' }}>ابدأ مغامرتك العلمية الآن</Link>
          </motion.div>
        </motion.div>

        <motion.div 
          className="teacher-hero-img-wrap"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          <div className="teacher-img-glow"></div>
          
          <div className="relative group">
            {/* Main Image */}
            <Image
              src="/mr.png"
              alt="الأستاذ مسعود شوقي"
              width={600}
              height={600}
              className="teacher-hero-img z-10"
              sizes="(max-width: 768px) 92vw, 45vw"
              quality={85}
              priority
            />

            {/* العناصر العائمة - ديسكتوب فقط */}
            {!isMobile && (
              <>
                <motion.div 
                  className="absolute -top-6 -left-6 bg-white dark:bg-slate-800 p-3 rounded-2xl shadow-2xl border border-accent/20 flex items-center justify-center z-20"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 4, repeat: Infinity }}
                >
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
                </motion.div>

                <motion.div 
                  className="absolute -bottom-6 -right-6 bg-white dark:bg-slate-800 p-3 rounded-2xl shadow-2xl border border-accent/20 flex items-center justify-center z-20"
                  animate={{ y: [0, 10, 0] }}
                  transition={{ duration: 5, repeat: Infinity, delay: 1 }}
                >
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>
                </motion.div>

                <div className="absolute top-1/2 -right-6 w-14 h-14 bg-accent/10 backdrop-blur-xl rounded-2xl flex items-center justify-center text-accent font-black text-3xl border border-white/20 shadow-xl z-20 motif-dad" style={{ animation: 'float-ornament 6s infinite ease-in-out' }} />
                <div className="absolute top-1/4 -left-6 w-10 h-10 bg-white/10 backdrop-blur-xl rounded-xl flex items-center justify-center text-accent font-black text-xl border border-white/20 shadow-xl z-20 motif-ain" style={{ animation: 'float-ornament 7s infinite ease-in-out 1s' }} />
              </>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
