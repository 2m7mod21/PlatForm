"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { Smartphone, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

/**
 * /device-limit page (kept for backwards-compatible redirects)
 *
 * Under the new single-session model this page is no longer the primary
 * enforcement mechanism — that is handled by the SSE guard. However any
 * old bookmarks or cookie-relying redirects still land here and this page
 * simply explains what happened and sends the user back to login.
 */
export default function DeviceLimitPage() {
  const router = useRouter();

  // If somehow an authenticated user lands here, just send them to dashboard
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Allow the page to render if coming from a session_conflict
    if (!params.get("reason")) {
      router.replace("/dashboard");
    }
  }, [router]);

  return (
    <div
      className="min-h-screen bg-[#FDFDFD] dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6 text-right rtl"
      dir="rtl"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-3xl sm:rounded-[3rem] border-2 border-amber-100 dark:border-amber-900/30 shadow-2xl p-6 sm:p-10 md:p-16 text-center space-y-8"
      >
        <div className="w-20 h-20 sm:w-24 sm:h-24 bg-amber-50 dark:bg-amber-900/20 text-amber-500 rounded-[1.5rem] sm:rounded-[2rem] flex items-center justify-center mx-auto shadow-xl">
          <Smartphone className="w-10 h-10 sm:w-12 sm:h-12" />
        </div>

        <div className="space-y-4">
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tighter uppercase leading-tight">
            تم تسجيل الدخول من جهاز آخر 📱
          </h2>
          <p className="text-slate-500 dark:text-slate-400 font-bold text-base sm:text-lg leading-relaxed max-w-md mx-auto">
            تم تسجيل الدخول إلى حسابك من جهاز آخر. تم تسجيل خروجك تلقائياً لضمان أمان حسابك. يُسمح بجلسة نشطة واحدة فقط لكل حساب في نفس الوقت.
          </p>
        </div>

        <Button
          onClick={() => router.replace("/login")}
          className="w-full h-16 bg-amber-600 hover:bg-amber-700 text-white rounded-2xl font-black text-lg gap-3 shadow-xl shadow-amber-500/10 active:scale-[0.98] transition-all"
        >
          <LogIn className="w-6 h-6" />
          تسجيل الدخول مجدداً
        </Button>

        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
          🔒 نظام حماية الحسابات — منصة مستر مسعود شوقي
        </p>
      </motion.div>
    </div>
  );
}
