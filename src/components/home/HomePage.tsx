"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Trophy, BookOpen, GraduationCap, CheckCircle2, Mail, Phone, Target, Award, Menu, X, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type CoursePreview = {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  grade_level: string | null;
  price: number | null;
};

type HomePageProps = {
  initialCourses?: CoursePreview[];
};

export default function HomePage({ initialCourses = [] }: HomePageProps) {
  const [isMounted, setIsMounted] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [realCourses, setRealCourses] = useState<CoursePreview[]>(initialCourses);
  const [loadingCourses, setLoadingCourses] = useState(initialCourses.length === 0);
  const mathSymbolsRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    // SCROLL PROGRESS
    const handleScroll = () => {
      const h = document.documentElement;
      const p = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100;
      const scrollBar = document.getElementById("scroll-bar");
      if (scrollBar) scrollBar.style.width = p + "%";
    };
    window.addEventListener("scroll", handleScroll);

    // MATH SYMBOLS
    const symbols = ["∫", "π", "Σ", "√", "∞", "α", "β", "θ", "Δ", "λ", "x²", "f(x)", "∂"];
    const container = mathSymbolsRef.current;
    if (container && container.childNodes.length === 0) {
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
        container.appendChild(el);
      });
    }

    // INTERSECTION OBSERVER REVEAL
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

    // COUNT-UP ANIMATION
    const countObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target as HTMLElement;
          const target = parseInt(el.dataset.count || "0");
          if (!target) return;
          let current = 0;
          const step = Math.ceil(target / 60);
          const timer = setInterval(() => {
            current = Math.min(current + step, target);
            el.textContent = "+" + current.toLocaleString("ar-EG");
            if (current >= target) clearInterval(timer);
          }, 25);
          countObserver.unobserve(el);
        });
      },
      { threshold: 0.5 }
    );

    document.querySelectorAll("[data-count]").forEach((el) => countObserver.observe(el));

    // FETCH REAL COURSES
    const fetchCourses = async () => {
      try {
        const { data, error } = await supabase
          .from("courses")
          .select("*")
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

    return () => {
      window.removeEventListener("scroll", handleScroll);
      observer.disconnect();
      countObserver.disconnect();
    };
  }, [initialCourses.length, supabase]);

  return (
    <div suppressHydrationWarning>
      <style dangerouslySetInnerHTML={{ __html: `
        :root {
          --bg: #07090F;
          --surface: #0C121E;
          --surface-elevated: #111827;
          --border: rgba(255,255,255,0.05);
          --border-glow: rgba(59, 130, 246, 0.3);
          --accent: #3b82f6;
          --accent-glow: rgba(59, 130, 246, 0.15);
          --accent-cyan: #18AEDD;
          --accent-purple: #3b82f6;
          --text: #ffffff;
          --text-secondary: #8896b3;
          --text-muted: #334155;
          --success: #10b981;
          --gold: #F59E0B;
          --font-ar: 'Cairo', sans-serif;
          --font-heading: 'Cairo', serif;
          --font-en: 'DM Sans', sans-serif;
        }

        .ahmed-alsharif-page {
          background: var(--bg);
          color: var(--text);
          font-family: var(--font-ar) !important;
          direction: rtl;
          overflow-x: hidden;
          line-height: 1.6;
        }

        .ahmed-alsharif-page * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
          font-family: inherit !important;
        }

        .ahmed-alsharif-page #scroll-bar {
          position: fixed;
          top: 0; right: 0;
          height: 2px;
          width: 0%;
          background: linear-gradient(90deg, var(--accent), var(--accent-cyan));
          z-index: 9999;
          transition: width 0.1s linear;
        }

        .ahmed-alsharif-page nav {
          position: fixed;
          top: 0; left: 0; right: 0;
          z-index: 1000;
          backdrop-filter: blur(20px);
          -webkit-backdrop-filter: blur(20px);
          background: rgba(7, 9, 15, 0.85);
          border-bottom: 1px solid rgba(255,255,255,0.05);
          padding: 0 5%;
          height: 72px;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .ahmed-alsharif-page .nav-logo {
          font-family: var(--font-heading) !important;
          font-size: 1.4rem;
          color: var(--text);
          text-decoration: none;
          display: flex;
          align-items: center;
          gap: 8px;
          font-weight: 900;
        }

        .ahmed-alsharif-page .nav-logo span {
          color: var(--accent);
          background: linear-gradient(135deg, var(--accent), var(--accent-cyan));
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .ahmed-alsharif-page .nav-links {
          display: flex;
          align-items: center;
          gap: 36px;
          list-style: none;
        }

        .ahmed-alsharif-page .nav-links a {
          color: var(--text-secondary);
          text-decoration: none;
          font-size: 0.95rem;
          font-weight: 700;
          position: relative;
          transition: color 0.2s;
        }

        .ahmed-alsharif-page .nav-links a::after {
          content: '';
          position: absolute;
          bottom: -4px;
          right: 0;
          width: 0;
          height: 1.5px;
          background: var(--accent);
          transition: width 0.3s ease;
        }

        .ahmed-alsharif-page .nav-links a:hover { color: var(--text); }
        .ahmed-alsharif-page .nav-links a:hover::after { width: 100%; }

        .ahmed-alsharif-page .nav-actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .ahmed-alsharif-page .mobile-toggle {
          display: none;
          color: var(--text);
          cursor: pointer;
          z-index: 1001;
        }

        .ahmed-alsharif-page .nav-actions-mobile {
          display: none;
        }

        .ahmed-alsharif-page .btn-ghost {
          padding: 8px 20px;
          border: 1px solid var(--border);
          background: transparent;
          color: var(--text-secondary);
          border-radius: 12px;
          font-size: 0.9rem;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s;
          text-decoration: none;
        }

        .ahmed-alsharif-page .btn-ghost:hover {
          border-color: var(--accent);
          color: var(--text);
          background: var(--accent-glow);
        }

        .ahmed-alsharif-page .btn-primary {
          padding: 8px 22px;
          background: var(--accent);
          color: #fff;
          border: none;
          border-radius: 12px;
          font-size: 0.9rem;
          font-weight: 900;
          cursor: pointer;
          transition: all 0.2s;
          text-decoration: none;
          box-shadow: 0 4px 15px rgba(59, 130, 246, 0.3);
        }

        .ahmed-alsharif-page .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 25px rgba(59, 130, 246, 0.4);
          background: var(--accent-cyan);
        }

        .ahmed-alsharif-page .hero {
          min-height: 100vh;
          padding: 120px 5% 80px;
          display: flex;
          align-items: center;
          position: relative;
          overflow: hidden;
        }

        .ahmed-alsharif-page .hero-bg {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 0;
        }

        .ahmed-alsharif-page .orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(120px);
          opacity: 0.12;
        }

        .ahmed-alsharif-page .orb-1 {
          width: 600px; height: 600px;
          background: var(--accent);
          top: -100px; right: -100px;
        }

        .ahmed-alsharif-page .orb-2 {
          width: 500px; height: 500px;
          background: var(--accent-cyan);
          bottom: -100px; left: 100px;
        }

        .ahmed-alsharif-page .grid-lines {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px);
          background-size: 60px 60px;
        }

        .ahmed-alsharif-page .hero-inner {
          position: relative;
          z-index: 1;
          display: grid;
          grid-template-columns: 55% 45%;
          gap: 60px;
          align-items: center;
          width: 100%;
          max-width: 1280px;
          margin: 0 auto;
        }

        .ahmed-alsharif-page .hero-h1 {
          font-size: clamp(3rem, 5vw, 5rem);
          line-height: 1.1;
          margin-bottom: 24px;
          color: var(--text);
          font-weight: 900;
        }

        .ahmed-alsharif-page .hero-h1 .gradient-text {
          background: linear-gradient(135deg, var(--accent), var(--accent-cyan));
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        .ahmed-alsharif-page .hero-desc {
          font-size: 1.1rem;
          color: var(--text-secondary);
          max-width: 500px;
          margin-bottom: 40px;
          line-height: 1.8;
          font-weight: 600;
        }

        .ahmed-alsharif-page .btn-hero {
          padding: 16px 40px;
          background: var(--accent);
          color: #fff;
          border: none;
          border-radius: 16px;
          font-size: 1.1rem;
          font-weight: 900;
          cursor: pointer;
          transition: all 0.3s;
          text-decoration: none;
          display: inline-block;
          box-shadow: 0 10px 30px rgba(59, 130, 246, 0.4);
        }

        .ahmed-alsharif-page .btn-hero:hover {
          transform: translateY(-4px);
          box-shadow: 0 15px 40px rgba(59, 130, 246, 0.5);
          background: var(--accent-cyan);
        }

        .ahmed-alsharif-page .teacher-hero-img-wrap {
          position: relative;
          width: 100%;
          aspect-ratio: 1;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .ahmed-alsharif-page .teacher-hero-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 3rem;
          box-shadow: 0 40px 100px rgba(0,0,0,0.4);
          border: 1px solid rgba(255,255,255,0.1);
        }

        .ahmed-alsharif-page .teacher-img-glow {
          position: absolute;
          inset: -20px;
          background: var(--accent);
          filter: blur(60px);
          opacity: 0.2;
          z-index: -1;
          border-radius: 3rem;
        }

        /* ABOUT SECTION */
        .ahmed-alsharif-page .about-section {
          background: var(--surface);
          padding: 120px 5%;
          position: relative;
          overflow: hidden;
        }

        .ahmed-alsharif-page .about-grid {
          max-width: 1280px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 80px;
          align-items: flex-start;
        }

        .ahmed-alsharif-page .about-content {
          text-align: right;
        }

        .ahmed-alsharif-page .about-bio-card {
          background: rgba(255,255,255,0.02);
          border: 1px solid var(--border);
          border-radius: 2rem;
          padding: 40px;
          backdrop-filter: blur(10px);
          box-shadow: 0 20px 50px rgba(0,0,0,0.1);
          margin-bottom: 30px;
        }

        .ahmed-alsharif-page .about-bio-p {
          font-size: 1.1rem;
          color: var(--text-secondary);
          line-height: 2;
          margin-bottom: 24px;
          font-weight: 500;
        }

        .ahmed-alsharif-page .about-badge {
          display: inline-block;
          padding: 6px 16px;
          background: var(--accent-glow);
          color: var(--accent);
          border-radius: 99px;
          font-size: 0.85rem;
          font-weight: 800;
          margin-bottom: 16px;
        }

        .ahmed-alsharif-page .metrics-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 24px;
        }

        .ahmed-alsharif-page .metric-span-2 {
          grid-column: span 2;
        }

        .ahmed-alsharif-page .metric-box {
          background: var(--bg);
          border: 1px solid var(--border);
          border-radius: 1.5rem;
          padding: 30px;
          text-align: center;
          transition: all 0.3s;
        }

        .ahmed-alsharif-page .metric-box:hover {
          transform: translateY(-8px);
          border-color: var(--accent);
          box-shadow: 0 15px 30px rgba(59, 130, 246, 0.1);
        }

        .ahmed-alsharif-page .metric-val {
          font-size: 2.5rem;
          font-weight: 900;
          color: var(--accent);
          display: block;
          margin-bottom: 8px;
        }

        .ahmed-alsharif-page .metric-lab {
          color: var(--text-secondary);
          font-weight: 700;
          font-size: 0.95rem;
        }

        /* COURSES SECTION */
        .ahmed-alsharif-page .courses-section {
          padding: 120px 5%;
          background: var(--bg);
        }

        .ahmed-alsharif-page .course-grid-new {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 30px;
          max-width: 1280px;
          margin: 60px auto 0;
        }

        .ahmed-alsharif-page .course-card-new {
          position: relative;
          flex-direction: column;
          display: flex;
          height: 100%;
          background: transparent;
          transition: all 0.3s;
        }

        .ahmed-alsharif-page .course-card-thumb {
          position: relative;
          aspect-ratio: 16/11;
          overflow: hidden;
          border-radius: 1.5rem;
          z-index: 10;
          transition: transform 0.5s;
          box-shadow: 0 15px 40px rgba(0,0,0,0.12);
        }

        .ahmed-alsharif-page .course-card-new:hover .course-card-thumb {
          transform: scale(1.02);
        }

        .ahmed-alsharif-page .course-card-content {
          margin: -48px 12px 16px;
          padding: 24px;
          background: var(--surface);
          border-radius: 1.8rem;
          border: 1px solid var(--border);
          box-shadow: 0 20px 50px rgba(0,0,0,0.2);
          position: relative;
          z-index: 20;
          flex: 1;
          display: flex;
          flex-direction: column;
          text-align: right;
          transition: transform 0.3s;
        }

        .ahmed-alsharif-page .course-card-new:hover .course-card-content {
          transform: translateY(-8px);
        }

        .ahmed-alsharif-page .course-card-title {
          font-size: 1.15rem;
          font-weight: 900;
          margin-bottom: 12px;
          color: var(--text);
        }

        .ahmed-alsharif-page .course-card-desc {
          font-size: 0.85rem;
          color: var(--text-secondary);
          font-weight: 600;
          line-height: 1.6;
          margin-bottom: 24px;
          flex: 1;
        }

        .ahmed-alsharif-page .btn-course-details {
          width: 100%;
          padding: 12px;
          border-radius: 99px;
          border: 2px solid rgba(24, 174, 221, 0.3);
          color: var(--accent-cyan);
          background: transparent;
          font-weight: 900;
          font-size: 0.8rem;
          margin-bottom: 12px;
          cursor: pointer;
          transition: all 0.2s;
          text-decoration: none;
          display: block;
          text-align: center;
        }

        .ahmed-alsharif-page .btn-course-details:hover {
          background: rgba(24, 174, 221, 0.05);
        }

        .ahmed-alsharif-page .btn-course-enroll {
          width: 100%;
          padding: 12px;
          border-radius: 99px;
          background: var(--accent-cyan);
          color: #fff;
          border: none;
          font-weight: 900;
          font-size: 0.8rem;
          cursor: pointer;
          transition: opacity 0.2s;
          text-decoration: none;
          display: block;
          text-align: center;
          box-shadow: 0 10px 20px rgba(24, 174, 221, 0.2);
        }

        .ahmed-alsharif-page .btn-course-enroll:hover {
          opacity: 0.9;
        }

        .ahmed-alsharif-page .course-card-footer {
          margin-top: 20px;
          padding-top: 20px;
          border-top: 1px solid var(--border);
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .ahmed-alsharif-page .course-price-tag {
          background: #00A8A8;
          color: #fff;
          padding: 6px 14px;
          border-radius: 10px;
          font-weight: 900;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .ahmed-alsharif-page .course-meta-info {
          font-size: 0.75rem;
          color: var(--text-secondary);
          font-weight: 800;
        }

        /* FOOTER */
        .ahmed-alsharif-page footer {
          background: #050709;
          padding: 80px 5% 40px;
          border-top: 1px solid var(--border);
        }

        .ahmed-alsharif-page .footer-mahmoud {
          color: var(--accent);
          font-weight: 900;
          font-size: 1rem;
          text-decoration: none;
          transition: color 0.2s;
        }

        .ahmed-alsharif-page .footer-mahmoud:hover {
          color: var(--accent-cyan);
        }

        .ahmed-alsharif-page .reveal {
          opacity: 0;
          transform: translateY(30px);
          transition: all 0.8s ease;
        }

        .ahmed-alsharif-page .reveal.visible {
          opacity: 1;
          transform: translateY(0);
        }

        .ahmed-alsharif-page .math-sym {
          position: absolute;
          z-index: 1;
          color: var(--accent);
          opacity: 0.1;
          pointer-events: none;
          animation: float-math linear infinite;
        }

        @keyframes float-math {
          from { transform: translateY(0) rotate(0deg); opacity: 0.1; }
          to { transform: translateY(-300px) rotate(360deg); opacity: 0; }
        }

        .ahmed-alsharif-page .features-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 24px;
        }

        .ahmed-alsharif-page .feature-card {
          background: rgba(255,255,255,0.02);
          border: 1px solid var(--border);
          border-radius: 2rem;
          padding: 40px;
          transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
          position: relative;
          overflow: hidden;
          z-index: 1;
          display: flex;
          flex-direction: column;
          text-align: right;
        }

        .ahmed-alsharif-page .feature-card::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0; bottom: 0;
          background: linear-gradient(135deg, rgba(59, 130, 246, 0.1), transparent);
          opacity: 0;
          transition: opacity 0.4s;
          z-index: -1;
        }

        .ahmed-alsharif-page .feature-card:hover {
          transform: translateY(-10px);
          border-color: var(--accent);
          box-shadow: 0 20px 40px rgba(0,0,0,0.3), 0 0 20px rgba(59, 130, 246, 0.15);
        }

        .ahmed-alsharif-page .feature-card:hover::before {
          opacity: 1;
        }

        .ahmed-alsharif-page .feature-icon-box {
          width: 64px;
          height: 64px;
          background: var(--accent-glow);
          border-radius: 1.2rem;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 2rem;
          margin-bottom: 24px;
          border: 1px solid rgba(59, 130, 246, 0.2);
          transition: transform 0.4s;
        }

        .ahmed-alsharif-page .feature-card:hover .feature-icon-box {
          transform: scale(1.1) rotate(-5deg);
          box-shadow: 0 10px 20px rgba(59, 130, 246, 0.2);
        }

        .ahmed-alsharif-page .feature-title {
          font-size: 1.3rem;
          font-weight: 900;
          margin-bottom: 12px;
          color: var(--text);
        }

        .ahmed-alsharif-page .feature-desc {
          font-size: 0.95rem;
          color: var(--text-secondary);
          font-weight: 600;
          line-height: 1.7;
        }

        .ahmed-alsharif-page .feature-step {
          position: absolute;
          top: 20px;
          left: 20px;
          font-size: 3rem;
          font-weight: 900;
          color: var(--accent);
          opacity: 0.03;
          font-family: var(--font-en) !important;
          pointer-events: none;
        }

        .ahmed-alsharif-page .info-item {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-bottom: 16px;
          color: var(--text-secondary);
          font-weight: 700;
        }

        .ahmed-alsharif-page .info-item svg {
          color: var(--accent);
        }

        @media (max-width: 1024px) {
          .ahmed-alsharif-page .nav-links { gap: 20px; }
          .ahmed-alsharif-page .features-grid { grid-template-columns: repeat(2, 1fr); }
          .ahmed-alsharif-page .hero-inner { grid-template-columns: 1fr; text-align: center; }
          .ahmed-alsharif-page .hero-desc { margin: 0 auto 40px; }
          .ahmed-alsharif-page .teacher-hero-img-wrap { max-width: 400px; margin: 40px auto 0; }
          .ahmed-alsharif-page .about-grid { grid-template-columns: 1fr; gap: 40px; }
          .ahmed-alsharif-page .section-title { font-size: 2.8rem !important; }
        }

        @media (max-width: 768px) {
          .ahmed-alsharif-page nav { padding: 0 20px; }
          .ahmed-alsharif-page .mobile-toggle { display: block; }
          
          .ahmed-alsharif-page .nav-links {
            position: fixed;
            top: 0;
            right: -100%;
            width: 80%;
            height: 100vh;
            background: var(--surface);
            flex-direction: column;
            justify-content: center;
            gap: 40px;
            transition: right 0.4s cubic-bezier(0.4, 0, 0.2, 1);
            z-index: 1000;
            box-shadow: -10px 0 30px rgba(0,0,0,0.5);
          }

          .ahmed-alsharif-page .nav-links.active {
            right: 0;
          }

          .ahmed-alsharif-page .nav-actions {
            display: none;
          }

          .ahmed-alsharif-page .nav-actions-mobile {
             display: flex;
             flex-direction: column;
             gap: 15px;
             width: 80%;
          }

          .ahmed-alsharif-page .features-grid { grid-template-columns: 1fr; }
          .ahmed-alsharif-page .hero-h1 { font-size: 2.8rem; }
          .ahmed-alsharif-page .section-title { font-size: 2.2rem !important; }
          
          .ahmed-alsharif-page .hero { padding: 100px 20px 60px; }
          .ahmed-alsharif-page .about-section { padding: 60px 20px; }
          .ahmed-alsharif-page .features-section { padding: 60px 20px !important; }
          .ahmed-alsharif-page .courses-section { padding: 60px 20px; }
          .ahmed-alsharif-page footer { padding: 60px 20px 40px; }
          
          .ahmed-alsharif-page .metrics-grid { grid-template-columns: 1fr; }
          .ahmed-alsharif-page .metric-span-2 { grid-column: span 1; }
          .ahmed-alsharif-page .metric-box { padding: 20px; }
          
          .ahmed-alsharif-page .footer-grid-container { 
            grid-template-columns: 1fr !important; 
            text-align: center !important;
            gap: 40px !important;
          }
          .ahmed-alsharif-page .footer-col { text-align: center !important; }
          .ahmed-alsharif-page .footer-col p { margin: 0 auto !important; }
          .ahmed-alsharif-page .contact-li { justify-content: center !important; }
          .ahmed-alsharif-page .footer-mahmoud { justify-content: center; }
          
          .ahmed-alsharif-page .subject-tags div { justify-content: center !important; }
        }

        @media (max-width: 480px) {
          .ahmed-alsharif-page .hero-h1 { font-size: 2.2rem; }
          .ahmed-alsharif-page .section-title { font-size: 1.8rem !important; }
          .ahmed-alsharif-page .about-badge { font-size: 0.75rem; }
          .ahmed-alsharif-page .hero-desc { font-size: 1rem; }
          .ahmed-alsharif-page .btn-hero { padding: 12px 28px; font-size: 1rem; }
        }
      ` }} />

      <div className="ahmed-alsharif-page">
        <div id="scroll-bar"></div>

        <nav>
          <Link href="/" className="nav-logo">أ. <span>سامي</span></Link>
          
          <div className="mobile-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
            {mobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
          </div>

          <ul className={`nav-links ${mobileMenuOpen ? 'active' : ''}`}>
            <li><a href="#about" onClick={() => setMobileMenuOpen(false)}>عن المدرس</a></li>
            <li><a href="#features" onClick={() => setMobileMenuOpen(false)}>المميزات</a></li>
            <li><a href="#courses" onClick={() => setMobileMenuOpen(false)}>الكورسات</a></li>
            <li><a href="#contact" onClick={() => setMobileMenuOpen(false)}>تواصل</a></li>
            
            {/* Mobile Actions */}
            <li className="nav-actions-mobile">
              <Link href="/login" className="btn-ghost" style={{ textAlign: 'center' }}>تسجيل الدخول</Link>
              <Link href="/register" className="btn-primary" style={{ textAlign: 'center' }}>إنشاء حساب</Link>
            </li>
          </ul>

          <div className="nav-actions">
            <Link href="/login" className="btn-ghost">تسجيل الدخول</Link>
            <Link href="/register" className="btn-primary">إنشاء حساب</Link>
          </div>
        </nav>

        {/* HERO SECTION */}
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
                quality={70}
                priority
              />
            </div>
          </div>
        </section>

        {/* ABOUT SECTION */}
        <section className="about-section" id="about">
          <div className="about-grid">
            <div className="metrics-grid reveal">
              <div className="metric-box">
                <span className="metric-val" data-count="5000">٠</span>
                <span className="metric-lab">طالب مسجّل</span>
              </div>
              <div className="metric-box">
                <span className="metric-val" data-count="10">٠</span>
                <span className="metric-lab">سنة خبرة</span>
              </div>
              <div className="metric-box">
                <span className="metric-val">٩٨٪</span>
                <span className="metric-lab">نسبة النجاح</span>
              </div>
              <div className="metric-box">
                <span className="metric-val">٤.٩★</span>
                <span className="metric-lab">تقييم الطلاب</span>
              </div>
              
              <div className="about-bio-card metric-span-2" style={{ background: 'rgba(59, 130, 246, 0.05)', borderColor: 'rgba(59, 130, 246, 0.2)' }}>
                <h4 style={{ color: 'var(--accent)', fontWeight: 900, marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Target size={20} /> الرؤية التعليمية
                </h4>
                <p className="about-bio-p" style={{ fontSize: '1rem', margin: 0 }}>
                  نؤمن أن كل طالب لديه القدرة على النجاح إذا حصل على التوجيه الصحيح، ونسعى دائمًا لخلق بيئة تعليمية ممتعة تشجع على التفكير والإبداع.
                </p>
              </div>
            </div>

            <div className="about-content">
              <div className="about-badge reveal">About Me</div>
              <h2 className="section-title reveal" style={{ fontSize: '3rem', marginBottom: '30px' }}>من هو <span className="gradient-text">الأستاذ أحمد؟</span></h2>
              <div className="about-bio-card reveal">
                <p className="about-bio-p">
                  أحمد سامي هو مدرس رياضيات متميز يمتلك خبرة تمتد لأكثر من عشر سنوات في تدريس المراحل الإعدادية والثانوية. يتميز بأسلوبه السهل والبسيط في شرح المفاهيم المعقدة، مما يساعد الطلاب على الفهم السريع وتحقيق نتائج متميزة.
                </p>
                
                <div style={{ marginTop: '20px', borderTop: '1px solid var(--border)', paddingTop: '20px' }}>
                   <div className="info-item"><Award size={18} /> <span>بكالوريوس علوم وتربية – قسم الرياضيات</span></div>
                   <div className="info-item"><CheckCircle2 size={18} /> <span>دبلوم مهني في طرق التدريس الحديثة</span></div>
                </div>
              </div>
              
              <div className="subject-tags reveal" style={{ marginTop: '20px' }}>
                <h4 style={{ fontSize: '1.1rem', fontWeight: 900, marginBottom: '15px', color: 'var(--text)' }}>المهارات والخبرات:</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {["تبسيط المعلومات", "استخدام التكنولوجيا", "إدارة الوقت", "تحفيز الطلاب", "تأسيس رياضيات"].map(tag => (
                    <span key={tag} className="subject-tag" style={{ padding: '8px 16px', fontSize: '0.85rem', fontWeight: 800 }}>{tag}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* GRADES SECTION */}
        <section id="grades" className="grades-section" style={{ padding: '100px 5%', background: 'var(--surface)' }}>
          <div className="reveal" style={{ textAlign: 'center', marginBottom: '60px' }}>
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
            <div className="stage-block reveal">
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
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section className="features-section" id="features" style={{ padding: '120px 5%', position: 'relative' }}>
          <div className="grid-lines" style={{ opacity: 0.05 }}></div>
          <div style={{ textAlign: 'center', marginBottom: '80px', position: 'relative', zIndex: 2 }}>
            <div className="about-badge reveal">Features</div>
            <h2 className="section-title reveal" style={{ fontSize: '3.5rem' }}>لماذا <span className="gradient-text">تختارنا؟</span></h2>
            <p className="reveal" style={{ color: 'var(--text-secondary)', fontWeight: 700, marginTop: '10px' }}>نحن نقدم لك تجربة تعليمية متكاملة تضمن لك التفوق</p>
          </div>
          <div className="features-grid" style={{ maxWidth: '1280px', margin: '0 auto', position: 'relative', zIndex: 2 }}>
            {[
              { icon: "🎬", title: "شرح مرئي احترافي", desc: "فيديوهات عالية الجودة تسهل وصول المعلومة بوضوح وبساطة." },
              { icon: "🧪", title: "تجارب تفاعلية", desc: "ربط القوانين الرياضية بالواقع الملموس لترسيخ الفهم العميق." },
              { icon: "📱", title: "تعلم من أي مكان", desc: "منصة متطورة تعمل بسلاسة على جميع أجهزة الموبايل والتابلت." },
              { icon: "📝", title: "اختبارات دورية", desc: "تقييم مستمر لمستوى الطالب مع تصحيح فوري وتحليل للأخطاء." },
              { icon: "💎", title: "محتوى حصري", desc: "ملخصات وملازم شاملة تغطي كل جوانب المنهج والامتحانات." },
              { icon: "🤝", title: "دعم مستمر", desc: "فريق متخصص للرد على استفسارات الطلاب العلمية في أي وقت." }
            ].map((f, i) => (
              <div key={i} className="feature-card reveal">
                <div className="feature-step">0{i + 1}</div>
                <div className="feature-icon-box">{f.icon}</div>
                <h3 className="feature-title">{f.title}</h3>
                <p className="feature-desc">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* COURSES SECTION */}
        <section className="courses-section" id="courses">
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <div className="about-badge reveal">Courses</div>
            <h2 className="section-title reveal" style={{ fontSize: '3rem' }}>اكتشف <span className="gradient-text">كورساتنا</span></h2>
          </div>

          <div className="course-grid-new">
            {loadingCourses ? (
               <div style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '20px', padding: '100px 0' }}>
                 <Loader2 size={40} className="animate-spin" style={{ color: 'var(--accent)' }} />
                 <p style={{ fontWeight: 800, color: 'var(--text-secondary)' }}>جاري تحميل الكورسات...</p>
               </div>
            ) : realCourses.length > 0 ? (
              realCourses.map(course => (
                <div key={course.id} className="course-card-new reveal">
                  <div className="course-card-thumb">
                    {course.thumbnail_url ? (
                      <Image 
                        src={course.thumbnail_url} 
                        alt={course.title} 
                        fill 
                        sizes="(max-width: 768px) 92vw, 30vw"
                        style={{ objectFit: 'cover' }}
                      />
                    ) : (
                      <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #0f172a, #1e293b)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '3rem', color: 'rgba(255,255,255,0.1)' }}>
                        <BookOpen size={60} style={{ opacity: 0.2 }} />
                      </div>
                    )}
                  </div>
                  <div className="course-card-content">
                    <h3 className="course-card-title">{course.title}</h3>
                    <div style={{ width: '100%', height: '1px', background: 'rgba(255,255,255,0.05)', marginBottom: '16px' }}></div>
                    <p className="course-card-desc" style={{ 
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      {course.description || "لا يوجد وصف متاح حالياً لهذا الكورس."}
                    </p>
                    
                    <div style={{ marginBottom: '20px' }}>
                      <Link href={`/courses/${course.id}`} className="btn-course-details">الدخول للكورس</Link>
                      <Link href={`/courses/${course.id}`} className="btn-course-enroll">اشترك الآن !</Link>
                    </div>

                    <div className="course-card-footer">
                      <div className="course-meta-info">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                          <GraduationCap size={14} className="text-secondary" />
                          <span>{course.grade_level}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Trophy size={14} className="text-secondary" />
                          <span>منهج كامل</span>
                        </div>
                      </div>
                      <div className="course-price-tag">
                        <span style={{ fontSize: '0.7rem' }}>جنيهاً</span>
                        <span style={{ fontSize: '1.2rem' }}>{course.price}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '60px 0' }}>
                <p style={{ fontWeight: 800, color: 'var(--text-secondary)' }}>لا يوجد كورسات متاحة حالياً.</p>
              </div>
            )}
          </div>

          <div className="reveal" style={{ textAlign: 'center', marginTop: '60px' }}>
            <Link href="/courses" className="btn-hero" style={{ padding: '16px 50px', fontSize: '1.2rem' }}>
              عرض جميع الكورسات
            </Link>
          </div>
        </section>

        {/* FOOTER */}
        <footer id="contact">
          <div className="footer-grid-container" style={{ maxWidth: '1280px', margin: '0 auto', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '60px', marginBottom: '60px' }}>
            <div className="footer-col" style={{ textAlign: 'right' }}>
              <Link href="/" className="nav-logo" style={{ marginBottom: '20px', display: 'inline-block' }}>أ. <span>سامي</span></Link>
              <p style={{ color: 'var(--text-secondary)', fontWeight: 600, maxWidth: '400px', margin: '0 auto 0 0' }}>
                المنصة التعليمية للأستاذ أحمد سامي. نؤمن أن كل طالب لديه القدرة على النجاح إذا حصل على التوجيه الصحيح.
              </p>
            </div>
            <div className="footer-col">
              <h4 style={{ fontWeight: 900, marginBottom: '24px', fontSize: '1.1rem' }}>روابط سريعة</h4>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <li><a href="#about" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600 }}>عن المدرس</a></li>
                <li><a href="#features" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600 }}>المميزات</a></li>
                <li><a href="#courses" style={{ color: 'var(--text-secondary)', textDecoration: 'none', fontWeight: 600 }}>الكورسات</a></li>
              </ul>
            </div>
            <div className="footer-col">
              <h4 style={{ fontWeight: 900, marginBottom: '24px', fontSize: '1.1rem' }}>تواصل معنا</h4>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <li style={{ color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-start' }} className="contact-li">
                  <Mail size={16} /> <span>ahmed.samy@example.com</span>
                </li>
                <li style={{ color: 'var(--text-secondary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'flex-start' }} className="contact-li">
                  <Phone size={16} /> <span>01000000000</span>
                </li>
              </ul>
            </div>
          </div>
          <div style={{ maxWidth: '1280px', margin: '0 auto', paddingTop: '40px', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', fontWeight: 700 }}>© ٢٠٢٥ أحمد سامي عبد الرحمن. جميع الحقوق محفوظة.</p>
            <p style={{ fontSize: '0.9rem', fontWeight: 800 }}>
              Developed by <a href="https://facebook.com/msh3x" target="_blank" className="footer-mahmoud">Mahmoud</a>
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
