"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, AlertCircle, LogOut, Smartphone, CheckCircle2, Loader2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export default function DeviceLimitPage() {
  const supabase = createClient();
  const router = useRouter();
  const [deviceCount, setDeviceCount] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRegistering, setIsRegistering] = useState(false);
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    const checkStatus = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        window.location.href = "/login";
        return;
      }

      const [{ count }, { data: profileData }] = await Promise.all([
        supabase.from('user_devices').select('*', { count: 'exact', head: true }).eq('user_id', user.id),
        supabase.from('profiles').select('*').eq('id', user.id).single()
      ]);

      setDeviceCount(count || 0);
      setProfile(profileData);
      setIsLoading(false);
    };

    checkStatus();
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    // Clear cookies
    document.cookie = "manasa-user-profile=; path=/; max-age=0";
    document.cookie = "manasa-user-devices=; path=/; max-age=0";
    window.location.href = "/login";
  };

  const handleRegisterDevice = async () => {
    if (!profile) return;
    setIsRegistering(true);
    
    try {
      const deviceUniqueId = localStorage.getItem('manasa_device_id') || crypto.randomUUID();
      localStorage.setItem('manasa_device_id', deviceUniqueId);
      document.cookie = `manasa_device_id=${deviceUniqueId}; path=/; max-age=31536000; SameSite=Lax`;

      const { error } = await supabase.from('user_devices').insert({
        user_id: profile.id,
        device_id: deviceUniqueId,
        device_name: navigator.userAgent.substring(0, 50) + "..."
      });

      if (error) throw error;

      toast.success("تم تسجيل الجهاز بنجاح!");
      // Clear middleware cache to let them in
      document.cookie = "manasa-user-devices=; path=/; max-age=0";
      window.location.href = "/dashboard";
    } catch (err: any) {
      toast.error("فشل تسجيل الجهاز: " + err.message);
    } finally {
      setIsRegistering(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FDFDFD] dark:bg-slate-950 flex flex-col items-center justify-center p-6 rtl" dir="rtl">
         <Loader2 className="w-12 h-12 text-rose-500 animate-spin mb-4" />
         <p className="text-slate-500 font-bold">جاري فحص حالة الأجهزة...</p>
      </div>
    );
  }

  const hasSpace = (deviceCount || 0) < 2;

  return (
    <div className="min-h-screen bg-[#FDFDFD] dark:bg-slate-950 flex items-center justify-center p-6 text-right rtl" dir="rtl">
      <motion.div 
         initial={{ opacity: 0, scale: 0.9, y: 20 }} 
         animate={{ opacity: 1, scale: 1, y: 0 }}
         className="bg-white dark:bg-slate-900 w-full max-w-xl rounded-[3rem] border-2 border-rose-100 dark:border-rose-900/30 shadow-2xl p-10 md:p-16 text-center space-y-10"
      >
         <div className="relative">
            <div className={`w-24 h-24 ${hasSpace ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-500' : 'bg-rose-50 dark:bg-rose-900/20 text-rose-500'} rounded-[2rem] flex items-center justify-center mx-auto rotate-6 shadow-xl`}>
               {hasSpace ? <AlertCircle className="w-12 h-12" /> : <Shield className="w-12 h-12" />}
            </div>
            <motion.div 
               animate={{ scale: [1, 1.2, 1] }} 
               transition={{ repeat: Infinity, duration: 2 }}
               className={`absolute -top-2 -right-2 w-8 h-8 ${hasSpace ? 'bg-amber-500' : 'bg-rose-500'} text-white rounded-full flex items-center justify-center shadow-lg`}
            >
               <AlertCircle className="w-5 h-5" />
            </motion.div>
         </div>

         <div className="space-y-4">
            <h2 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter uppercase leading-tight">
               {hasSpace ? "تم طرد هذا الجهاز من الحساب! 🛡️" : "عذراً! تم تجاوز الحد الأقصى 🛑"}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 font-bold text-lg leading-relaxed max-w-md mx-auto">
               {hasSpace 
                 ? "لقد قامت الإدارة بإزالة هذا الجهاز من قائمة الأجهزة المسموح لها بالدخول."
                 : "أنت تحاول الدخول من جهاز جديد، ولكن حسابك مسجل بالفعل على جهازين آخرين."}
            </p>
         </div>

         <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 space-y-4 text-right">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
               <AlertCircle className="w-5 h-5 shrink-0" />
               <p className="text-xs font-black">ماذا يجب أن تفعل الآن؟</p>
            </div>
            <ul className="space-y-3">
               {hasSpace ? (
                 <>
                   <li className="flex gap-3 items-start">
                      <span className="w-5 h-5 rounded-lg bg-amber-500 text-white flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">1</span>
                      <p className="text-xs font-bold text-slate-600 dark:text-slate-400">لديك مساحة شاغرة (مسجل {deviceCount} من أصل 2).</p>
                   </li>
                   <li className="flex gap-3 items-start">
                      <span className="w-5 h-5 rounded-lg bg-amber-500 text-white flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">2</span>
                      <p className="text-xs font-bold text-slate-600 dark:text-slate-400">اضغط على "إعادة تسجيل الجهاز" للبدء فوراً.</p>
                   </li>
                 </>
               ) : (
                 <>
                   <li className="flex gap-3 items-start">
                      <span className="w-5 h-5 rounded-lg bg-rose-500 text-white flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">1</span>
                      <p className="text-xs font-bold text-slate-600 dark:text-slate-400">قم بتسجيل الخروج من أحد أجهزتك الحالية.</p>
                   </li>
                   <li className="flex gap-3 items-start">
                      <span className="w-5 h-5 rounded-lg bg-rose-500 text-white flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5">2</span>
                      <p className="text-xs font-bold text-slate-600 dark:text-slate-400">اطلب من الإدارة إزالة الأجهزة القديمة.</p>
                   </li>
                 </>
               )}
            </ul>
         </div>

         <div className="flex flex-col gap-4">
            {hasSpace ? (
              <Button 
                 onClick={handleRegisterDevice}
                 disabled={isRegistering}
                 className="w-full h-16 bg-amber-600 hover:bg-amber-700 text-white rounded-2xl font-black text-lg gap-3 shadow-xl shadow-amber-500/10 active:scale-[0.98] transition-all"
              >
                 {isRegistering ? <Loader2 className="w-6 h-6 animate-spin" /> : <PlusCircle className="w-6 h-6" />}
                 إعادة تسجيل هذا الجهاز
              </Button>
            ) : null}
            
            <Button 
               onClick={handleLogout}
               variant={hasSpace ? "outline" : "default"}
               className={`w-full h-16 rounded-2xl font-black text-lg gap-3 shadow-xl transition-all ${!hasSpace ? 'bg-rose-600 hover:bg-rose-700 text-white' : ''}`}
            >
               <LogOut className="w-6 h-6" /> تسجيل الخروج
            </Button>
         </div>

         <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest pt-4">🔒 نظام حماية الحسابات - منصة مستر أحمد سامي</p>
      </motion.div>
    </div>
  );
}
