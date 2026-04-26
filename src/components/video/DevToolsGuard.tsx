"use client";

import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";

export function DevToolsGuard({ children }: { children: React.ReactNode }) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Detect if devtools are open
    // This is a common heuristic: check the difference between window size and viewport size
    const checkDevTools = () => {
      // Don't trigger if we are in fullscreen (prevents crash on maximize)
      if (document.fullscreenElement) {
        setIsVisible(false);
        document.body.classList.remove("devtools-guard-locked");
        return;
      }

      const threshold = 160;
      const widthDiff = window.outerWidth - window.innerWidth > threshold;
      const heightDiff = window.outerHeight - window.innerHeight > threshold;
      
      if (widthDiff || heightDiff) {
        setIsVisible(true);
        document.body.classList.add("devtools-guard-locked");
      } else {
        setIsVisible(false);
        document.body.classList.remove("devtools-guard-locked");
      }
    };

    // Also block right click and F12
    const handleContextMenu = (e: MouseEvent) => e.preventDefault();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.keyCode === 123 || // F12
        (e.ctrlKey && e.shiftKey && (e.keyCode === 73 || e.keyCode === 74 || e.keyCode === 67)) || // Ctrl+Shift+I/J/C
        (e.ctrlKey && e.keyCode === 85) // Ctrl+U
      ) {
        e.preventDefault();
      }
    };

    window.addEventListener("resize", checkDevTools);
    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("keydown", handleKeyDown);
    
    // Initial check
    checkDevTools();

    // Check periodically for changes that don't trigger resize
    const interval = setInterval(checkDevTools, 1000);

    return () => {
      window.removeEventListener("resize", checkDevTools);
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("keydown", handleKeyDown);
      clearInterval(interval);
      document.body.classList.remove("devtools-guard-locked");
    };
  }, []);

  return (
    <>
      <div className={cn("devtools-guard-overlay", isVisible && "is-visible")}>
        <div className="devtools-guard-box animate-in fade-in zoom-in duration-500">
          <div className="w-20 h-20 bg-blue-500/10 border border-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <Lock className="w-10 h-10 text-blue-500" />
          </div>
          <h3>تم إيقاف عرض الصفحة مؤقتًا</h3>
          <p>يرجى إغلاق أدوات المطور أو نافذة فحص العناصر للمتابعة.</p>
          <div className="mt-8 pt-8 border-t border-white/5">
             <p className="text-[10px] uppercase tracking-widest text-slate-500">Security System Active — Manasa Platform</p>
          </div>
        </div>
      </div>
      <div data-devtools-guard-root className="h-full">
        {children}
      </div>
    </>
  );
}
