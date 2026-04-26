"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const SupportWidgetController = dynamic(
  () =>
    import("./SupportWidgetController").then(
      (module) => module.SupportWidgetController
    ),
  { ssr: false }
);

export function FloatingSupportButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [supportReady, setSupportReady] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const onIdle = () => setSupportReady(true);
    const idleId =
      "requestIdleCallback" in window
        ? window.requestIdleCallback(onIdle, { timeout: 15000 })
        : null;
    const fallbackTimer = window.setTimeout(onIdle, 15000);

    return () => {
      if (idleId !== null) {
        window.cancelIdleCallback(idleId);
      }
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  const ensureSupportReady = useCallback(() => {
    setSupportReady(true);
  }, []);

  return (
    <>
      {supportReady && (
        <SupportWidgetController
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          onUnreadChange={setUnreadCount}
        />
      )}

      <AnimatePresence>
        {!isOpen && (
          <motion.button
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onMouseEnter={ensureSupportReady}
            onFocus={ensureSupportReady}
            onClick={() => {
              ensureSupportReady();
              setIsOpen(true);
            }}
            className="fixed bottom-32 lg:bottom-8 left-8 z-50 w-16 h-16 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-[1.5rem] shadow-2xl shadow-[var(--primary-glow)] flex items-center justify-center transition-colors group"
          >
            <span className="absolute inset-0 rounded-[1.5rem] animate-ping bg-[var(--primary-glow)] duration-1000" />
            
            <MessageCircle className="w-7 h-7 relative z-10 group-hover:scale-110 transition-transform" />
            
            {unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="absolute -top-1 -right-1 w-6 h-6 bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white dark:border-slate-950 z-20"
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </motion.span>
            )}
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
