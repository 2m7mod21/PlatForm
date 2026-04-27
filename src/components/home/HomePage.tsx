"use client";

import React, { useState, useEffect } from "react";
import "./HomePage.css";

// Normal imports for stability
import { HomeNavbar } from "./HomeNavbar";
import { HomeHero } from "./HomeHero";
import { HomeAbout } from "./HomeAbout";
import { HomeGrades } from "./HomeGrades";
import { HomeFeatures } from "./HomeFeatures";
import { HomeCourses } from "./HomeCourses";
import { HomeFooter } from "./HomeFooter";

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

  useEffect(() => {
    setIsMounted(true);

    // 1. SCROLL PROGRESS
    const handleScroll = () => {
      const h = document.documentElement;
      const scrollBar = document.getElementById("scroll-bar");
      if (h && scrollBar) {
        const p = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100;
        scrollBar.style.width = p + "%";
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    // 2. REVEAL ANIMATIONS
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
          }
        });
      },
      { threshold: 0.1 }
    );

    const observeElements = () => {
      document.querySelectorAll(".reveal:not(.visible)").forEach((el) => {
        revealObserver.observe(el);
      });
    };

    // Initial check + MutationObserver to catch everything
    setTimeout(observeElements, 200);
    
    const mutationObserver = new MutationObserver(() => {
      observeElements();
    });

    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      revealObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, []);

  return (
    <div className="ahmed-alsharif-page">
      <div id="scroll-bar" />
      
      <HomeNavbar />
      
      <main>
        <HomeHero />
        <HomeAbout />
        <HomeGrades />
        <HomeFeatures />
        <HomeCourses initialCourses={initialCourses} />
      </main>

      <HomeFooter />
    </div>
  );
}
