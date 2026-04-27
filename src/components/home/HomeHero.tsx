"use client";

import React, { useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";

export function HomeHero() {
  const mathSymbolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Generate symbols only on the client to avoid hydration mismatch
    const symbols = ["∫", "π", "Σ", "√", "∞", "α", "β", "θ", "Δ", "λ", "x²", "f(x)", "∂"];
    const container = mathSymbolsRef.current;
    
    if (container && container.childNodes.length === 0) {
      const fragment = document.createDocumentFragment();
      symbols.forEach((sym) => {
        const el = document.createElement("div");
        el.className = "math-sym";
        el.textContent = sym;
        el.style.cssText = `
          right: ${10 + Math.random() * 80}%;
          bottom: -50px;
          animation-duration: ${8 + Math.random() * 12}s;
          animation-delay: ${Math.random() * 8}s;
          font-size: ${1 + Math.random() * 1.5}rem;
        `;
        fragment.appendChild(el);
      });
      container.appendChild(fragment);
    }
  }, []);

  return (
    <section className="hero">
      <div className="hero-bg">
        <div className="orb orb-1"></div>
        <div className="orb orb-2"></div>
        <div className="grid-lines"></div>
        <div className="math-symbols" id="mathSymbols" ref={mathSymbolsRef}></div>
      </div>

      <div className="hero-inner">
        <div className="hero-text">
          <div className="about-badge reveal">مدرس موثّق • خبير الرياضيات</div>
          <h1 className="hero-h1 reveal">
            أحمد<br /><span className="gradient-text">سامي عبد الرحمن</span>
          </h1>
          <p className="hero-desc reveal">
            مدرس رياضيات متميز متخصص في تبسيط المفاهيم المعقدة للمرحلة الإعدادية والثانوية. نساعدك على تحقيق التميز الدراسي بأحدث الوسائل التعليمية.
          </p>
          <div className="hero-cta reveal">
            <Link href="/register" className="btn-hero">ابدأ رحلة التفوق الآن</Link>
          </div>
        </div>

        <div className="teacher-hero-img-wrap reveal">
          <div className="teacher-img-glow"></div>
          <Image 
            src="/images/teacher.png" 
            alt="أحمد سامي عبد الرحمن" 
            width={600} 
            height={600} 
            className="teacher-hero-img"
            sizes="(max-width: 768px) 92vw, 45vw"
            quality={75}
            priority
          />
        </div>
      </div>
    </section>
  );
}
