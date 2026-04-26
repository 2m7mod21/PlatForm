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
      className="relative h-10 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700 flex items-center gap-2 group"
    >
      <Languages className="w-4 h-4 text-slate-500 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" />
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
