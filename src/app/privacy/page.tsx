"use client";

import { useLanguage } from "@/components/providers/LanguageContext";
import { motion } from "framer-motion";
import { ShieldCheck, ArrowRight, Lock, Eye, ShieldAlert, UserCheck, Trash2, Cookie, Baby, Mail, Clock } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const CheckCircle2 = ({ className }: { className?: string }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"/><path d="m9 12 2 2 4-4"/></svg>
);

const privacyContent = {
  title_ar: "سياسة الخصوصية والأمان",
  title_en: "Privacy & Security Policy",
  lastUpdated_ar: "آخر تحديث: أبريل 2026",
  lastUpdated_en: "Last Updated: April 2026",
  sections: [
    {
      id: 1,
      icon: ShieldCheck,
      title_ar: "١. مقدمة",
      title_en: "1. Introduction",
      content_ar: "نحن في منصتنا التعليمية نلتزم بحماية خصوصية مستخدمينا وضمان أمان بياناتهم الشخصية. توضح هذه السياسة كيفية جمع المعلومات واستخدامها وحمايتها عند استخدامك للمنصة. باستخدامك للمنصة، فإنك توافق على الشروط المذكورة في هذه الوثيقة.",
      content_en: "At our educational platform, we are committed to protecting the privacy of our users and ensuring the security of their personal data. This policy explains how information is collected, used, and protected. By using the platform, you agree to the terms mentioned in this document."
    },
    {
      id: 2,
      icon: Eye,
      title_ar: "٢. البيانات التي نجمعها",
      title_en: "2. Data We Collect",
      content_ar: `
        <ul class="list-disc pr-6 space-y-2">
          <li><strong>بيانات التسجيل:</strong> الاسم الكامل، البريد الإلكتروني، رقم الهاتف، تاريخ الميلاد، وكلمة المرور مشفرة.</li>
          <li><strong>بيانات الاستخدام:</strong> سجلات الدخول، المقررات المشاهدة، نتائج الاختبارات، والتفاعلات التعليمية.</li>
          <li><strong>بيانات الدفع:</strong> بيانات وسيلة الدفع بصيغة مشفرة بالكامل وسجلات المعاملات المالية.</li>
        </ul>
      `,
      content_en: `
        <ul class="list-disc pl-6 space-y-2">
          <li><strong>Registration Data:</strong> Full name, email, phone number, DOB, and encrypted passwords.</li>
          <li><strong>Usage Data:</strong> Login logs, viewed courses, test results, and educational interactions.</li>
          <li><strong>Payment Data:</strong> Fully encrypted payment method details and financial transaction logs.</li>
        </ul>
      `
    },
    {
      id: 3,
      icon: UserCheck,
      title_ar: "٣. كيف نستخدم بياناتك",
      title_en: "3. How We Use Your Data",
      content_ar: "نستخدم بياناتك لتقديم خدمات المنصة وتشغيلها، وتخصيص تجربة التعلم بما يناسب احتياجاتك، وإرسال إشعارات تتعلق بالمقررات والتحديثات، ومعالجة المدفوعات والاشتراكات، والرد على استفساراتك وطلبات الدعم الفني، والامتثال للمتطلبات القانونية.",
      content_en: "We use your data to provide platform services, personalize the learning experience, send course notifications and updates, process payments, respond to support requests, and comply with legal requirements."
    },
    {
      id: 4,
      icon: ShieldAlert,
      title_ar: "٤. مشاركة البيانات",
      title_en: "4. Data Sharing",
      content_ar: "لا نقوم ببيع بياناتك الشخصية لأي طرف ثالث تحت أي ظرف. قد نشارك بعض البيانات فقط مع مزودي الخدمات التقنية الموثوقين الذين يساعدون في تشغيل المنصة، وهم ملتزمون بعدم استخدامها لأي أغراض أخرى.",
      content_en: "We do not sell your personal data to any third party under any circumstances. We may share data only with trusted technical service providers who help operate the platform under strict confidentiality."
    },
    {
      id: 5,
      icon: Lock,
      title_ar: "٥. أمان البيانات",
      title_en: "5. Data Security",
      content_ar: "نتخذ إجراءات تقنية صارمة تشمل: تشفير جميع الاتصالات عبر HTTPS، وتشفير كلمات المرور بخوارزميات متقدمة، ونظام صلاحيات متعدد المستويات، والمصادقة الثنائية للحسابات الإدارية، ونسخ احتياطي يومي.",
      content_en: "We take strict technical measures including: HTTPS encryption for all communications, advanced password hashing, multi-level permission systems, and daily backups."
    },
    {
       id: 6,
       icon: CheckCircle2,
       title_ar: "٦. حقوقك كمستخدم",
       title_en: "6. Your Rights",
       content_ar: "تتمتع بالحقوق التالية: حق الاطلاع على بياناتك، وتصحيحها، أو طلب حذفها، أو الحصول على نسخة منها، والاعتراض على استخدامها للتسويق، وسحب موافقتك في أي وقت.",
       content_en: "You have the right to access, correct, or request deletion of your data, obtain a copy, object to marketing use, and withdraw consent at any time."
    },
    {
       id: 7,
       icon: Clock,
       title_ar: "٧. الاحتفاظ بالبيانات",
       title_en: "7. Data Retention",
       content_ar: "نحتفظ ببياناتك طوال فترة اشتراكك النشط. بعد إغلاق الحساب، يتم حذف البيانات الشخصية خلال 90 يوماً، فيما قد تُحفظ بيانات المعاملات المالية لفترة أطول قانوناً.",
       content_en: "We retain your data during your active subscription. After account closure, personal data is deleted within 90 days, except for financial records required by law."
    },
    {
       id: 8,
       icon: Cookie,
       title_ar: "٨. ملفات الارتباط (Cookies)",
       title_en: "8. Cookies",
       content_ar: "تستخدم منصتنا ملفات تعريف الارتباط لتحسين تجربتك. بعضها ضروري لتشغيل المنصة، وبعضها يساعد في تحليل الاستخدام وتحسين الأداء. يمكنك التحكم فيها من متصفحك.",
       content_en: "Our platform uses cookies to improve your experience. Some are essential for operation, while others help analyze usage and performance. You can control them via your browser."
    },
    {
       id: 9,
       icon: Baby,
       title_ar: "٩. حماية بيانات الأطفال",
       title_en: "9. Children's Privacy",
       content_ar: "المستخدمون دون سن 13 عاماً يحتاجون إلى موافقة ولي الأمر لإنشاء حساب. لا نستخدم بيانات القاصرين لأي أغراض تسويقية. يحق لأولياء الأمور الاطلاع على بيانات أبنائهم.",
       content_en: "Users under 13 require parental consent. We do not use minors' data for marketing purposes. Parents have the right to review their children's data."
    },
    {
       id: 10,
       icon: Mail,
       title_ar: "١٠. التواصل معنا",
       title_en: "10. Contact Us",
       content_ar: "إذا كان لديك أي استفسار يتعلق بخصوصيتك، يمكنك التواصل معنا عبر البريد الإلكتروني الرسمي. نلتزم بالرد على جميع الاستفسارات خلال 72 ساعة عمل.",
       content_en: "If you have any questions regarding your privacy, contact us via official email. We commit to responding to all inquiries within 72 business hours."
    }
  ]
};



export default function PrivacyPage() {
  const { isRTL } = useLanguage();

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 py-24 px-6 font-sans rtl overflow-x-hidden relative">
      {/* Abstract Background Shapes */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-indigo-600/5 blur-[120px] rounded-full -z-10 animate-pulse"></div>
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-blue-600/5 blur-[120px] rounded-full -z-10"></div>

      <div className="max-w-4xl mx-auto space-y-16 relative z-10">
        
        {/* Header Section */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-8 pb-12 border-b border-slate-200 dark:border-slate-800">
           <div className="flex items-center gap-6 flex-col md:flex-row text-center md:text-right">
              <div className="w-20 h-20 rounded-[2.5rem] bg-primary flex items-center justify-center text-[var(--primary-foreground)] shadow-2xl shadow-primary/40 rotate-6 hover:rotate-0 transition-transform duration-500">
                <ShieldCheck className="w-12 h-12" />
              </div>
              <div className="space-y-2">
                <h1 className="text-4xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tighter">
                  {isRTL ? privacyContent.title_ar : privacyContent.title_en}
                </h1>
                <p className="text-primary dark:text-primary font-black text-sm uppercase tracking-[0.2em]">
                   {isRTL ? privacyContent.lastUpdated_ar : privacyContent.lastUpdated_en}
                </p>
              </div>
           </div>
           
           <Button asChild variant="outline" className="h-14 px-8 rounded-2xl border-slate-200 dark:border-slate-800 font-black hover:bg-white dark:hover:bg-slate-900 shadow-sm">
              <Link href="/">
                 {isRTL ? "العودة للرئيسية" : "Back Home"}
                 <ArrowRight className="w-5 h-5 ml-3 rtl:rotate-180" />
              </Link>
           </Button>
        </div>

        {/* Content Sections */}
        <div className="grid gap-8">
           {privacyContent.sections.map((section, idx) => (
             <motion.div 
               key={section.id}
               initial={{ opacity: 0, y: 30 }}
               whileInView={{ opacity: 1, y: 0 }}
               viewport={{ once: true }}
               transition={{ delay: idx * 0.05 }}
               className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-10 shadow-xl shadow-indigo-500/[0.02] border border-slate-100 dark:border-slate-800 group hover:border-indigo-500/30 transition-all duration-500"
             >
                <div className="flex items-start gap-6 flex-col md:flex-row">
                   <div className="w-14 h-14 rounded-2xl bg-[var(--primary-soft)] dark:bg-primary/20 flex items-center justify-center text-primary dark:text-primary border border-primary/10 dark:border-white/5 shrink-0 group-hover:scale-110 transition-transform">
                      <section.icon className="w-7 h-7" />
                   </div>
                   <div className="space-y-4 flex-1">
                      <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                         {isRTL ? section.title_ar : section.title_en}
                      </h2>
                      <div 
                         className="text-slate-600 dark:text-slate-400 leading-relaxed text-lg font-medium"
                         dangerouslySetInnerHTML={{ __html: isRTL ? section.content_ar : section.content_en }}
                      />
                   </div>
                </div>
             </motion.div>
           ))}
        </div>

        {/* Closing Security Badge */}
        <div className="bg-[var(--primary-glow)] rounded-[3rem] p-12 text-center relative overflow-hidden group">
           <div className="absolute inset-0 bg-gradient-to-tr from-primary/10 to-transparent"></div>
           <div className="relative z-10 space-y-6">
              <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto text-emerald-500 border border-emerald-500/30">
                 <Lock className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-black text-white">بياناتك في أمان تام معنا</h3>
              <p className="text-slate-400 font-bold max-w-xl mx-auto italic">
                نستخدم أحدث تقنيات التشفير العالمية لضمان سرية معلوماتك الشخصية وتحقيق أعلى معايير الخصوصية الرقمية.
              </p>
           </div>
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-center gap-6 pb-10">
           <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Global Security Standard</span>
           </div>
           <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
           <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-primary"></div>
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">SSL Certified Platform</span>
           </div>
        </div>

      </div>
    </main>
  );
}
