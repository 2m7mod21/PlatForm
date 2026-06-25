"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export default function SplashScreen() {
  const [phase, setPhase] = useState<"visible" | "fading" | "gone">("visible");
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // Detect current theme from <html> class or data-theme attribute
    const html = document.documentElement;
    const checkDark = () =>
      html.classList.contains("dark") ||
      html.getAttribute("data-theme") === "dark";

    setIsDark(checkDark());

    // Watch for theme changes while splash is visible
    const observer = new MutationObserver(() => setIsDark(checkDark()));
    observer.observe(html, { attributes: true, attributeFilter: ["class", "data-theme"] });

    if (sessionStorage.getItem("splashShown")) {
      setPhase("gone");
      observer.disconnect();
      return;
    }

    const fadeTimer = setTimeout(() => setPhase("fading"), 1800);
    const goneTimer = setTimeout(() => {
      setPhase("gone");
      sessionStorage.setItem("splashShown", "1");
      observer.disconnect();
    }, 2400);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(goneTimer);
      observer.disconnect();
    };
  }, []);

  if (phase === "gone") return null;

  const bg = isDark ? "#07090F" : "#ffffff";
  const dotColor = isDark ? "#c9a227" : "#1a3a5c";

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 99999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "28px",
        backgroundColor: bg,
        opacity: phase === "fading" ? 0 : 1,
        transition: "opacity 0.6s ease",
      }}
    >
      <Image
        src="/logo.png"
        alt="مصنة عيون الصقر"
        width={220}
        height={220}
        priority
        style={{ objectFit: "contain" }}
      />

      {/* Three bouncing dots */}
      <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            style={{
              width: 9,
              height: 9,
              borderRadius: "50%",
              backgroundColor: dotColor,
              display: "inline-block",
              animation: "dot-bounce 1.2s ease-in-out infinite",
              animationDelay: `${i * 0.2}s`,
            }}
          />
        ))}
      </div>

      <style>{`
        @keyframes dot-bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.35; }
          40%            { transform: translateY(-10px); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
