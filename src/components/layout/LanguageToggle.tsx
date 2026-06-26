"use client";

import * as React from "react";
import { Languages } from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageContext";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";

export function LanguageToggle() {
  const { locale, setLocale, isRTL } = useLanguage();

  return (
    <Button
      variant="ghost"
      onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
      className="relative h-10 px-4 rounded-xl bg-[var(--muted)] hover:bg-[var(--accent)] transition-colors border border-[var(--border)] flex items-center gap-2 group"
    >
      <Languages className="w-4 h-4 text-[var(--muted-foreground)] group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={locale}
          initial={{ opacity: 0, x: isRTL ? 10 : -10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: isRTL ? -10 : 10 }}
          className="text-sm font-bold text-slate-700 dark:text-slate-300"
        >
          {locale === "ar" ? "العربية" : "English"}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
