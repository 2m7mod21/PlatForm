"use client";

import React from "react";
import { WifiOff, RefreshCw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import Link from "next/link";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#07090F] flex flex-col items-center justify-center p-6 text-center rtl" dir="rtl">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-24 h-24 bg-rose-500/10 rounded-full flex items-center justify-center mb-8 border border-rose-500/20"
      >
        <WifiOff size={48} className="text-rose-500" />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="max-w-md space-y-4"
      >
        <h1 className="text-3xl font-black text-white">انقطع الاتصال بالإنترنت</h1>
        <p className="text-[#8896B3] font-bold leading-relaxed">
          يبدو أنك غير متصل بالشبكة حالياً. يرجى التحقق من اتصالك بالإنترنت للمتابعة في دروسك.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="flex flex-col sm:flex-row gap-4 mt-10 w-full max-w-sm"
      >
        <Button
          onClick={() => window.location.reload()}
          className="flex-1 h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black shadow-xl shadow-blue-600/20 gap-2"
        >
          <RefreshCw size={18} />
          إعادة المحاولة
        </Button>
        <Button
          asChild
          variant="outline"
          className="flex-1 h-12 rounded-2xl border-white/5 bg-white/5 text-white font-black hover:bg-white/10"
        >
          <Link href="/">
            <Home size={18} className="ml-2" />
            الرئيسية
          </Link>
        </Button>
      </motion.div>

      <div className="mt-12">
        <p className="text-[10px] font-black text-blue-500/50 uppercase tracking-widest">
          أكاديمية مستر مسعود شوقي | نظام التعلم الذكي
        </p>
      </div>
    </div>
  );
}
