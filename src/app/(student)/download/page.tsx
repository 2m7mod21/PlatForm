"use client";

import React from "react";
import { 
  Smartphone, 
  Download, 
  ArrowLeft, 
  Zap, 
  Bell, 
  Play, 
  ShieldCheck, 
  Sparkles, 
  SmartphoneIcon,
  CheckCircle,
  HelpCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { motion } from "framer-motion";

export default function DownloadAppPage() {
  return (
    <div className="relative min-h-[85vh] w-full overflow-hidden text-[var(--foreground)] rtl" dir="rtl">
      {/* Dynamic Background Gradients */}
      <div className="absolute top-0 left-1/4 -z-10 w-96 h-96 bg-primary/10 rounded-full blur-3xl opacity-60 animate-pulse" />
      <div className="absolute bottom-10 right-1/4 -z-10 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl opacity-50" />

      {/* Main Container */}
      <div className="max-w-6xl mx-auto px-4 py-8 md:py-16">
        
        {/* Breadcrumb / Top Bar */}
        <div className="flex items-center gap-2 mb-10 md:mb-16">
          <Link 
            href="/dashboard" 
            className="flex items-center gap-1.5 text-xs font-black text-slate-400 hover:text-primary transition-colors bg-[var(--muted)]/50 px-4 py-2 rounded-xl"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:-scale-x-100" />
            <span>العودة للرئيسية</span>
          </Link>
        </div>

        {/* Hero Section Grid */}
        <div className="grid lg:grid-cols-12 gap-12 items-center">
          
          {/* Left Column: Heading, Info, Actions */}
          <div className="lg:col-span-7 space-y-8 text-right">
            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-primary/20 via-indigo-500/20 to-transparent p-2 pr-4 pl-6 rounded-2xl border border-primary/20">
              <Sparkles className="w-4.5 h-4.5 text-primary animate-spin" />
              <span className="text-xs font-black text-primary uppercase tracking-wide">النسخة الجديدة 1.0.0</span>
            </div>

            <div className="space-y-4">
              <h1 className="text-3xl md:text-5xl lg:text-6xl font-black leading-tight">
                تطبيق <span className="bg-gradient-to-r from-primary to-indigo-500 bg-clip-text text-transparent">عيون الصقر</span>
                <br />
                على هاتفك الذكي 📱
              </h1>
              <p className="text-sm md:text-base text-slate-500 dark:text-slate-400 font-bold leading-relaxed max-w-xl">
                تجربة تعليمية أسرع وأكثر مرونة! الآن يمكنك متابعة حصصك، اختباراتك، رصيد محفظتك، ومناقشاتك مع زملائك على المنتدى في أي وقت ومن أي مكان مع تطبيق الهاتف المخصص.
              </p>
            </div>

            {/* Download Actions */}
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              {/* Android Download button */}
              <a 
                href="/منصة عيون الصقر.apk" // Direct local link representing the APK
                download 
                className="group relative flex-1 sm:flex-initial flex items-center justify-center gap-3 bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/90 hover:to-indigo-500 text-white font-black py-4 px-8 rounded-2.5xl shadow-xl shadow-primary/20 hover:shadow-primary/30 transition-all hover:-translate-y-0.5 active:translate-y-0"
              >
                <div className="bg-white/10 p-2 rounded-xl group-hover:scale-110 transition-transform">
                  <Download className="w-5 h-5" />
                </div>
                <div className="text-right">
                  <p className="text-[10px] opacity-75 font-medium leading-none">تحميل مباشر لأجهزة</p>
                  <p className="text-sm font-black mt-1 leading-none">أندرويد Android (APK)</p>
                </div>
              </a>

              {/* iOS Coming soon */}
              <div 
                className="flex-1 sm:flex-initial flex items-center justify-center gap-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600 font-black py-4 px-8 rounded-2.5xl cursor-not-allowed"
              >
                <div className="bg-slate-200 dark:bg-slate-800/80 p-2 rounded-xl">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="text-right">
                  <p className="text-[10px] opacity-75 font-medium leading-none">متوفر قريباً على</p>
                  <p className="text-sm font-black mt-1 leading-none">متجر App Store (iOS)</p>
                </div>
              </div>
            </div>

            {/* Verification & Security Badge */}
            <div className="flex items-center gap-3 bg-[var(--card)] border border-[var(--border)] p-4 rounded-2xl max-w-md">
              <ShieldCheck className="w-6 h-6 text-emerald-500 shrink-0" />
              <div className="text-right">
                <h4 className="text-xs font-black text-[var(--foreground)]">ملف آمن بنسبة 100%</h4>
                <p className="text-[10px] text-slate-400 font-bold mt-0.5">الملف مشفر ومفحوص بالكامل ضد أي برمجيات ضارة لضمان أمان جهازك.</p>
              </div>
            </div>

          </div>

          {/* Right Column: Modern Phone Interface Mockup */}
          <div className="lg:col-span-5 flex justify-center relative">
            <div className="absolute inset-0 bg-indigo-500/10 blur-3xl rounded-full -z-10" />
            
            {/* Phone Container */}
            <div className="relative w-[300px] h-[600px] rounded-[3rem] border-[12px] border-slate-900 dark:border-slate-800 bg-slate-950 shadow-2xl overflow-hidden flex flex-col group">
              
              {/* Speaker / Camera Notch */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-900 dark:bg-slate-800 rounded-b-2xl z-20 flex items-center justify-center">
                <div className="w-12 h-1 bg-black rounded-full mb-1" />
              </div>

              {/* Status Bar Mock */}
              <div className="h-10 pt-4 px-6 flex items-center justify-between text-white/50 text-[10px] font-bold z-10 select-none">
                <div>9:41</div>
                <div className="flex items-center gap-1.5">
                  <span>5G</span>
                  <div className="w-4 h-2.5 bg-white/40 rounded-sm" />
                </div>
              </div>

              {/* Mock App Content */}
              <div className="flex-1 px-4 py-2 text-right text-slate-200 overflow-y-auto no-scrollbar space-y-4">
                
                {/* Mock Header */}
                <div className="flex items-center justify-between">
                  <div className="w-8 h-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center"><Bell className="w-4 h-4" /></div>
                  <div className="text-right">
                    <p className="text-[8px] text-slate-400 font-bold">أهلاً بك</p>
                    <p className="text-xs font-black text-white">طالب عيون الصقر 👋</p>
                  </div>
                </div>

                {/* Mock Balance Card */}
                <div className="bg-gradient-to-br from-primary to-indigo-600 rounded-2xl p-4 text-white space-y-2">
                  <p className="text-[8px] opacity-75 font-bold">رصيد المحفظة</p>
                  <p className="text-base font-black">150.00 جنيه</p>
                </div>

                {/* Mock Courses Widget */}
                <div className="space-y-2">
                  <p className="text-[9px] font-black text-slate-400 tracking-wider">دوراتي المستمرة</p>
                  
                  {/* Course Item 1 */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center gap-3">
                    <div className="flex-1 text-right">
                      <p className="text-[10px] font-black text-white">فيزياء: الباب الثالث</p>
                      <div className="w-full bg-slate-800 h-1 rounded-full mt-1.5 overflow-hidden">
                        <div className="bg-primary w-[75%] h-full rounded-full" />
                      </div>
                    </div>
                    <div className="w-9 h-9 bg-primary/10 rounded-lg flex items-center justify-center font-black text-primary text-xs shrink-0">%٧٥</div>
                  </div>

                  {/* Course Item 2 */}
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex items-center gap-3">
                    <div className="flex-1 text-right">
                      <p className="text-[10px] font-black text-white">كيمياء: العضوية</p>
                      <div className="w-full bg-slate-800 h-1 rounded-full mt-1.5 overflow-hidden">
                        <div className="bg-indigo-500 w-[40%] h-full rounded-full" />
                      </div>
                    </div>
                    <div className="w-9 h-9 bg-indigo-500/10 rounded-lg flex items-center justify-center font-black text-indigo-400 text-xs shrink-0">%٤٠</div>
                  </div>
                </div>

                {/* Mock Exam Alert Widget */}
                <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex gap-3 items-center">
                  <div className="flex-1 text-right">
                    <p className="text-[10px] font-black text-amber-400">امتحان الفيزياء التجريبي</p>
                    <p className="text-[8px] text-slate-400 mt-0.5">مفتوح الآن لفترة محدودة</p>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-amber-500 text-black flex items-center justify-center shrink-0">
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </div>
                </div>

              </div>

              {/* Home Indicator bar */}
              <div className="h-6 flex items-center justify-center">
                <div className="w-32 h-1 bg-white/20 rounded-full" />
              </div>

            </div>

          </div>

        </div>

        {/* Feature Grid Section */}
        <div className="mt-20 md:mt-32 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="text-2xl md:text-3xl font-black">لماذا تستخدم تطبيق الهاتف؟</h2>
            <p className="text-xs md:text-sm text-slate-400 font-bold">مزايا حصرية صُممت لتمنح الطالب أقصى فاعلية دراسية.</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Feature 1 */}
            <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl text-right space-y-4 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all">
              <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Zap className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base">سرعة تصفح مضاعفة</h3>
              <p className="text-xs text-slate-400 font-bold leading-relaxed">
                استجابة فائقة فورية للواجهات مع استهلاك أقل بنسبة 50% لبيانات باقة الإنترنت الخاصة بك.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl text-right space-y-4 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                <Bell className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base">إشعارات فورية بكافة المستجدات</h3>
              <p className="text-xs text-slate-400 font-bold leading-relaxed">
                تلقي إشعارات الاعلانات المنبثقة، نزول الامتحانات، وشحن الرصيد مباشرة على هاتفك فور حدوثها.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl text-right space-y-4 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <Play className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base">مشغل فيديو مطور</h3>
              <p className="text-xs text-slate-400 font-bold leading-relaxed">
                اختيار الجودة المناسبة لاتصالك بالشبكة تلقائياً مع خيار تكبير وعرض مريح للدروس.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-3xl text-right space-y-4 shadow-sm hover:border-slate-300 dark:hover:border-slate-700 transition-all">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-black text-base">حماية وربط بالهاتف</h3>
              <p className="text-xs text-slate-400 font-bold leading-relaxed">
                تأمين حسابك وربطه بـ Device ID لجهاز موبايل واحد لضمان أمان حسابك وعدم استخدامه من جهات مجهولة.
              </p>
            </div>

          </div>
        </div>

        {/* Installation Steps Guide */}
        <div className="mt-20 md:mt-28 bg-gradient-to-br from-indigo-950/20 via-[#0C111F] to-transparent border border-white/5 p-8 md:p-12 rounded-[2.5rem] text-right space-y-8">
          <div className="space-y-2">
            <h3 className="text-xl md:text-2xl font-black">خطوات التثبيت السريعة لأجهزة الأندرويد</h3>
            <p className="text-xs text-slate-400 font-bold">دليل تفعيل وتثبيت ملف التطبيق في أقل من دقيقة.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center font-black text-sm">١</div>
              <h4 className="font-black text-sm text-white">تنزيل الملف (APK)</h4>
              <p className="text-xs text-slate-400 font-medium leading-relaxed">اضغط على زر التحميل في أعلى الصفحة لحفظ ملف الـ APK الخاص بالتطبيق مباشرة على هاتفك.</p>
            </div>

            {/* Step 2 */}
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-full bg-indigo-500 text-white flex items-center justify-center font-black text-sm">٢</div>
              <h4 className="font-black text-sm text-white">السماح بالمصادر المجهولة</h4>
              <p className="text-xs text-slate-400 font-medium leading-relaxed">عند بدء تشغيل الملف، تأكد من إعطاء متصفحك أو مدير الملفات صلاحية "تثبيت تطبيقات من مصادر غير معروفة" إذا طلبها النظام.</p>
            </div>

            {/* Step 3 */}
            <div className="space-y-3">
              <div className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center font-black text-sm">٣</div>
              <h4 className="font-black text-sm text-white">تسجيل الدخول والمذاكرة!</h4>
              <p className="text-xs text-slate-400 font-medium leading-relaxed">بعد انتهاء التثبيت، افتح التطبيق وسجل دخولك بنفس رقم الهاتف أو البريد الإلكتروني وكلمة المرور الخاصة بك.</p>
            </div>
          </div>

          {/* Warning / Notes */}
          <div className="pt-4 border-t border-white/5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-400 font-bold">
              <HelpCircle className="w-4 h-4 text-slate-500 shrink-0" />
              <span>هل واجهت أي مشاكل أثناء التنزيل أو التثبيت؟</span>
            </div>
            <Link href="/about">
              <Button variant="ghost" className="text-xs text-primary font-black hover:text-primary transition-all">تواصل مع الدعم الفني ➜</Button>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}
