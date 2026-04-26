"use client";

import { useLanguage } from "@/components/providers/LanguageContext";
import { motion } from "framer-motion";
import { Info, ArrowRight, Sparkles } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

const staticContent = {
  title_ar: "عن المنصة التعليمية",
  title_en: "About the Academy",
  content_ar: `
    <div class="space-y-6">
      <section>
        <h2 class="text-3xl font-black text-[var(--primary)] dark:text-primary mb-4">رؤيتنا وأهدافنا</h2>
        <p>تعتبر منصتنا التعليمية هي الخيار الأول لطلاب الثانوية العامة الساعين للتفوق في مادة اللغة الإنجليزية. بفضل خبرة مستر أحمد سماره التي تمتد لأكثر من 25 عاماً، نقدم منهجاً متطوراً يجمع بين الفهم العميق للقواعد والتمكن من المفردات.</p>
      </section>
      
      <section>
        <h3 class="text-2xl font-bold text-slate-800 dark:text-white mb-3">لماذا تختارنا؟</h3>
        <ul class="list-disc pr-6 space-y-2">
          <li>شروحات فيديو حديثة بدقة 4K تضمن وصول المعلومة بأفضل جودة.</li>
          <li>متابعة دورية وتقارير مستمرة تصل لولي الأمر لمواكبة مستوى الطالب.</li>
          <li>بنك أسئلة ذكي يحتوي على آلاف الأسئلة التي تحاكي نظام الامتحان الحديث.</li>
          <li>دعم أكاديمي وفني مباشر للرد على كافة الاستفسارات على مدار الساعة.</li>
        </ul>
      </section>
    </div>
  `,
  content_en: `
    <div class="space-y-6">
      <section>
        <h2 class="text-3xl font-black text-[var(--primary)] dark:text-primary mb-4">Our Vision</h2>
        <p>Our educational platform is the premier choice for high school students seeking excellence in English. With over 25 years of experience, we provide a modern curriculum that combines deep grammatical understanding with vocabulary mastery.</p>
      </section>
      
      <section>
        <h3 class="text-2xl font-bold text-slate-800 dark:text-white mb-3">Why Choose Us?</h3>
        <ul class="list-disc pl-6 space-y-2">
          <li>Modern 4K video explanations for best learning quality.</li>
          <li>Regular follow-ups and student reports for parents.</li>
          <li>An intelligent question bank simulating the latest exams.</li>
          <li>Direct academic and technical support available 24/7.</li>
        </ul>
      </section>
    </div>
  `
};

export default function AboutPage() {
  const { isRTL } = useLanguage();

  return (
    <main className="min-h-screen bg-white dark:bg-slate-950 py-24 px-6 font-sans rtl overflow-hidden relative">
      {/* Background blobs */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/5 blur-[120px] rounded-full -z-10 animate-pulse"></div>
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-600/5 blur-[120px] rounded-full -z-10"></div>

      <div className="max-w-5xl mx-auto space-y-16">
        <div className="flex flex-col items-center text-center space-y-8">
           <div className="w-20 h-20 rounded-[2rem] bg-primary flex items-center justify-center text-[var(--primary-foreground)] shadow-2xl shadow-primary/30">
             <Sparkles className="w-12 h-12" />
           </div>
           
           <div className="space-y-4">
              <h1 className="text-5xl md:text-7xl font-black text-slate-900 dark:text-white tracking-tighter">
                {isRTL ? staticContent.title_ar : staticContent.title_en}
              </h1>
              <div className="h-1.5 w-32 bg-primary rounded-full mx-auto"></div>
           </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-slate-50 dark:bg-slate-900 rounded-[4rem] p-12 md:p-20 shadow-2xl border border-slate-100 dark:border-slate-800 relative z-10"
        >
          <div className="prose prose-slate dark:prose-invert max-w-none">
            <div 
              className="text-slate-800 dark:text-slate-200 leading-relaxed text-xl"
              dangerouslySetInnerHTML={{ 
                __html: isRTL ? staticContent.content_ar : staticContent.content_en 
              }}
            />
          </div>
          
          <div className="mt-16 flex flex-col md:flex-row items-center justify-between gap-8 pt-10 border-t border-slate-200 dark:border-slate-800">
             <div className="flex items-center gap-6">
                <div className="flex -space-x-4 rtl:space-x-reverse">
                   {[1,2,3,4].map(i => (
                     <div key={i} className="w-12 h-12 rounded-full border-4 border-white dark:border-slate-900 bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <Image src={`https://api.dicebear.com/7.x/notionists/svg?seed=${i}&backgroundColor=transparent`} alt={`صورة طالب ${i}`} width={48} height={48} className="w-full h-full object-cover" unoptimized />
                     </div>
                   ))}
                </div>
                <p className="text-sm font-black text-slate-500 uppercase tracking-widest">
                   Join 10k+ <span className="text-indigo-600">Active Students</span>
                </p>
             </div>
             
             <Button asChild size="lg" className="h-14 px-10 rounded-2xl bg-primary hover:opacity-90 text-[var(--primary-foreground)] shadow-xl shadow-primary/20 font-black">
                <Link href="/register">
                   {isRTL ? "ابدأ رحلتك الآن" : "Start Your Journey"}
                   <ArrowRight className="w-5 h-5 ml-2 rtl:rotate-180" />
                </Link>
             </Button>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
