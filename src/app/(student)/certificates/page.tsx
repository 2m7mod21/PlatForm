"use client";

import { useLanguage } from "@/components/providers/LanguageContext";
import { Award, Download, Calendar, CheckCircle2, Star, Share2, Medal, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import Link from "next/link";

// Mockup Data
const mockCertificates = [
  {
    id: "cert_1",
    course_name: "الفيزياء المتقدمة - الفصل الدراسي الأول",
    issue_date: "2024-01-15",
    grade: "امتياز",
    score: 95,
  },
  {
    id: "cert_2",
    course_name: "الكيمياء العضوية - أساسيات وتطبيقات",
    issue_date: "2023-11-20",
    grade: "جيد جداً",
    score: 88,
  }
];

export default function CertificatesPage() {
  const { t, isRTL } = useLanguage();

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, scale: 0.95, y: 20 },
    show: { opacity: 1, scale: 1, y: 0 }
  };

  return (
    <motion.div 
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-12 pb-20"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
             <div className="w-2 h-10 bg-amber-500 rounded-full"></div>
             <h1 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tight">{t("nav.certificates")}</h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">سجل إنجازاتك والشهادات التي حصلت عليها لتفوقك الدراسي المستحق</p>
        </div>
        
        <div className="bg-amber-50 dark:bg-amber-900/10 px-6 py-3 rounded-2xl border-2 border-amber-200/50 dark:border-amber-800/30 flex items-center gap-4">
           <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center shadow-lg shadow-amber-500/20">
              <Trophy className="w-6 h-6 text-white" />
           </div>
           <div>
              <p className="text-[10px] font-black text-amber-600 dark:text-amber-500 uppercase tracking-widest">إجمالي الشهادات</p>
              <p className="text-xl font-black text-slate-900 dark:text-white leading-none">{mockCertificates.length}</p>
           </div>
        </div>
      </div>

      {mockCertificates.length === 0 ? (
        <motion.div 
          variants={itemVariants}
          className="bg-white dark:bg-slate-900 rounded-[3rem] border-2 border-slate-100 dark:border-slate-800 p-20 text-center flex flex-col items-center justify-center min-h-[500px] shadow-sm relative overflow-hidden"
        >
           <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-amber-200 via-amber-500 to-amber-200 opacity-20"></div>
           <div className="w-32 h-32 bg-slate-50 dark:bg-slate-800 rounded-[2.5rem] flex items-center justify-center mb-8 rotate-12 transition-transform hover:rotate-0 duration-500">
              <Award className="w-16 h-16 text-slate-300 dark:text-slate-700" />
           </div>
           <h3 className="text-3xl font-black text-slate-900 dark:text-white mb-4 tracking-tight">لا توجد شهادات بعد 🎓</h3>
           <p className="text-slate-500 dark:text-slate-400 max-w-md text-lg font-medium leading-relaxed">
              لم تقم بإتمام أي دورة حتى الآن. استمر في المذاكرة واجتز الاختبارات النهائية لتحصل على شهاداتك المعتمدة وتزين بها مسيرتك.
           </p>
           <Button asChild className="mt-10 h-14 px-10 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-lg shadow-xl shadow-blue-500/20">
              <Link href="/courses">ابدأ رحلة التعلم الآن</Link>
           </Button>
        </motion.div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-10">
           {mockCertificates.map((cert) => (
              <motion.div 
                key={cert.id} 
                variants={itemVariants}
                whileHover={{ y: -10 }}
                className="bg-white dark:bg-slate-900 rounded-[2.5rem] border-2 border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-2xl transition-all duration-500 group flex flex-col"
              >
                 <div className="h-56 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 dark:from-black dark:via-slate-900 dark:to-indigo-950 p-8 flex flex-col items-center justify-center text-center relative overflow-hidden">
                    <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-400 via-transparent to-transparent"></div>
                    <div className="absolute top-4 right-4 opacity-5 group-hover:opacity-10 transition-opacity duration-700">
                       <Award className="w-40 h-40 text-white" />
                    </div>
                    <div className="w-16 h-16 bg-amber-400/20 backdrop-blur-md rounded-2xl flex items-center justify-center mb-4 border border-amber-400/30 group-hover:rotate-12 transition-transform duration-500">
                       <Medal className="w-10 h-10 text-amber-400" />
                    </div>
                    <h3 className="text-white font-black text-xl leading-snug relative z-10 tracking-tight group-hover:text-amber-400 transition-colors">
                      {cert.course_name}
                    </h3>
                    <div className="absolute bottom-0 left-0 w-full h-1.5 bg-amber-400"></div>
                 </div>
                 
                 <div className="p-8 space-y-6 flex-1 flex flex-col">
                    <div className="grid grid-cols-2 gap-4">
                       <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-center">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">التقدير</span>
                          <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">{cert.grade}</span>
                       </div>
                       <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center text-center">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الدرجة</span>
                          <span className="text-lg font-black text-slate-900 dark:text-white">{cert.score}%</span>
                       </div>
                    </div>

                    <div className="flex items-center justify-center gap-3 text-sm font-bold text-slate-500 dark:text-slate-400">
                       <Calendar className="w-4 h-4 text-blue-500" />
                       <span>{t("common.issueDate")}: {new Date(cert.issue_date).toLocaleDateString(isRTL ? "ar-EG" : "en-US", { year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    </div>

                    <div className="mt-auto pt-6 flex gap-3">
                       <Button className="flex-1 h-14 gap-3 font-black text-white bg-slate-900 dark:bg-white dark:text-slate-900 hover:bg-black dark:hover:bg-slate-100 rounded-2xl shadow-xl transition-all active:scale-95 group/btn">
                          <Download className="w-5 h-5 transition-transform group-hover/btn:translate-y-1" />
                          تحميل PDF
                       </Button>
                       <Button variant="outline" className="h-14 w-14 rounded-2xl border-2 border-slate-100 dark:border-slate-800 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                          <Share2 className="w-5 h-5" />
                       </Button>
                    </div>
                 </div>
              </motion.div>
           ))}
        </div>
      )}
    </motion.div>
  );
}
