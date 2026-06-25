"use client";

import React, { useState, useEffect } from "react";
import { 
  ArrowRight, 
  Sparkles, 
  Zap, 
  ShieldCheck, 
  FileText, 
  SlidersHorizontal,
  Save,
  Bot,
  CheckCircle
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function AdminForumSettings() {
  const supabase = createClient();
  const [aiEnabled, setAiEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      const { data } = await supabase
        .from("forum_settings")
        .select("value")
        .eq("key", "ai_answer_enabled")
        .single();
      
      if (data) {
        setAiEnabled(data.value === true || data.value === "true");
      }
      setIsLoading(false);
    };
    fetchSettings();
  }, [supabase]);

  const handleSave = async () => {
    setIsSaving(true);
    const { error } = await supabase
      .from("forum_settings")
      .upsert({ key: "ai_answer_enabled", value: aiEnabled });

    if (error) {
      toast.error("فشل في حفظ الإعدادات");
    } else {
      toast.success("تم تحديث الإعدادات بنجاح!");
    }
    setIsSaving(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
         <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 rtl pb-20" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-6 bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-sm relative overflow-hidden group">
         <div className="absolute top-0 right-0 w-40 h-40 bg-indigo-500/10 blur-3xl rounded-full" />
         
         <div className="text-right z-10 shrink-0">
            <Link href="/admin/forum" className="flex items-center gap-1 text-slate-400 hover:text-indigo-600 transition-all text-xs font-bold mb-4 flex-row-reverse">
               <ArrowRight className="w-3.5 h-3.5 rotate-180" />
               إدارة المنتدى
            </Link>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white flex items-center gap-3">
               إعدادات الذكاء الاصطناعي
            </h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mt-2">
               تحكم في ميزة الرد الآلي وضبط سلوك روبوت المنتدى.
            </p>
         </div>

         <div className="bg-indigo-50 dark:bg-indigo-950/30 p-5 rounded-2xl border border-indigo-100 dark:border-indigo-800/50 flex flex-col items-center gap-2 z-10 relative">
            <Bot className="w-10 h-10 text-indigo-600 animate-pulse" />
            <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white animate-bounce" />
         </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
         {/* Sidebar Explanation */}
         <div className="col-span-1 space-y-4">
            <div className="bg-slate-900 text-white p-6 rounded-3xl space-y-6 shadow-xl">
               <h3 className="text-lg font-black flex items-center gap-2 flex-row-reverse border-b border-white/10 pb-4">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  عن ميزة الرد الآلي
               </h3>
               
               <p className="text-xs font-bold text-slate-400 leading-relaxed text-right">
                  يقوم الذكاء الاصطناعي بتحليل سؤال الطالب فور طرحه وتوليد إجابة مبدئية خلال ثوانٍ. هذه الميزة تساعد في:
               </p>
               
               <div className="space-y-4">
                  {[
                    "تقليل الضغط على المعلمين للإجابة السريعة.",
                    "توفير مساعدة فورية للطالب في أي وقت.",
                    "تشجيع الطلاب على طرح المزيد من الأسئلة.",
                    "تحسين جودة المحتوى التعليمي في المنتدى."
                  ].map((benefit, i) => (
                    <div key={i} className="flex gap-3 text-right">
                       <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                       <p className="text-[11px] font-black text-slate-300 leading-relaxed">{benefit}</p>
                    </div>
                  ))}
               </div>
            </div>
         </div>

         {/* Settings Form */}
         <div className="col-span-2 space-y-6">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/60 dark:border-slate-800 shadow-lg p-8 space-y-8">
               <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/40 p-6 rounded-2xl border border-slate-100 dark:border-slate-800 group hover:border-indigo-100 dark:hover:border-indigo-900 transition-all">
                  <div className="text-right">
                     <h4 className="font-black text-slate-900 dark:text-white mb-1 flex items-center gap-2 flex-row-reverse">
                        <Zap className="w-4 h-4 text-indigo-600" />
                        تفعيل المساعد الذكي
                     </h4>
                     <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">السماح للذكاء الاصطناعي بالرد فورياً</p>
                  </div>
                  
                  <button 
                    onClick={() => setAiEnabled(!aiEnabled)}
                    className={cn(
                       "relative w-14 h-7 rounded-full transition-all duration-300 shadow-inner",
                       aiEnabled ? "bg-indigo-600" : "bg-slate-200 dark:bg-slate-700"
                    )}
                  >
                     <div className={cn(
                        "absolute top-1 w-5 h-5 bg-white rounded-full transition-all duration-300 shadow-lg",
                        aiEnabled ? "left-8" : "left-1"
                     )} />
                  </button>
               </div>

               <div className="space-y-4 text-right">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 flex-row-reverse mb-1">
                     <FileText className="w-3.5 h-3.5 text-blue-500" />
                     رسالة الترحيب للروبوت
                  </label>
                  <textarea
                    rows={4}
                    defaultValue="هذا رد آلي من الذكاء الاصطناعي لمساعدتك بشكل مبدئي..."
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl py-4 px-6 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all text-right resize-none"
                  />
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">تظهر هذه الرسالة قبل إجابة الروبوت الفعلية.</p>
               </div>

               <div className="pt-4 flex justify-end">
                  <button
                    onClick={handleSave}
                    disabled={isSaving}
                    className={cn(
                       "flex items-center justify-center gap-3 bg-slate-900 dark:bg-indigo-600 text-white rounded-2xl px-12 py-4 font-black shadow-xl shadow-indigo-600/20 hover:scale-[1.02] transition-all active:scale-[0.98]",
                       isSaving && "opacity-70 cursor-not-allowed"
                    )}
                  >
                     {isSaving ? (
                        <>
                           <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                           جاري الحفظ...
                        </>
                     ) : (
                        <>
                           <Save className="w-5 h-5" />
                           حفظ الإعدادات بالكامل
                        </>
                     )}
                  </button>
               </div>
            </div>

            <div className="bg-amber-50 dark:bg-amber-950/20 border-2 border-dashed border-amber-200/50 dark:border-amber-800/50 rounded-3xl p-6 flex flex-col items-center gap-3 text-center">
               <ShieldCheck className="w-10 h-10 text-amber-500" />
               <h4 className="text-sm font-black text-amber-900 dark:text-amber-400">تحذير أمان وفني</h4>
               <p className="text-[10px] font-bold text-amber-600 leading-relaxed max-w-sm">
                  تعديل إعدادات الذكاء الاصطناعي قد يؤثر على سرعة استجابة الموقع. تأكد من ضبط المفاتيح البرمجية (API Keys) في ملفات النظام قبل التغيير.
               </p>
            </div>
         </div>
      </div>
    </div>
  );
}
