"use client";

import React, { useState } from "react";
import { 
  ShieldCheck, 
  HelpCircle, 
  X, 
  CheckCircle2, 
  AlertCircle,
  ChevronDown,
  Info,
  ScrollText,
  ShieldAlert,
  ArrowLeftRight
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PolicyType = 'course' | 'book' | 'wallet' | 'account';

interface PaymentPoliciesProps {
  isOpen: boolean;
  onClose: () => void;
  type?: PolicyType;
}

export const PaymentPolicies = ({ isOpen, onClose, type = "course" }: PaymentPoliciesProps) => {
  const [activeTab, setActiveTab] = useState<"payment" | "refund" | "terms">("payment");

  const policies = {
    payment: {
      title: type === "account" ? "سياسة الخصوصية" : "سياسة الدفع والشحن",
      icon: <ShieldCheck className="w-5 h-5" />,
      color: "text-emerald-600",
      bg: "bg-emerald-50 dark:bg-emerald-900/20",
      content: type === "account" ? [
        "نحن نلتزم بحماية بياناتك الشخصية وعدم مشاركتها مع أي جهة خارجية.",
        "تستخدم البيانات فقط لتحسين تجربتك التعليمية والتواصل معك بشأن الكورسات.",
        "يتم تشفير كلمات المرور والبيانات الحساسة باستخدام أعلى معايير الأمان.",
        "يحق لك طلب حذف حسابك وبياناتك في أي وقت من خلال الدعم الفني."
      ] : type === "book" ? [
        "يتم تأكيد طلبات الكتب خلال 24 ساعة عمل من وقت الطلب.",
        "في حالة الدفع عند الاستلام، يتم التواصل هاتفياً لتأكيد العنوان.",
        "تستغرق عملية الشحن من 3 إلى 5 أيام عمل لجميع المحافظات.",
        "يرجى التأكد من دفع المبلغ الموضح في الفاتورة بدقة شاملة مصاريف الشحن."
      ] : type === "wallet" ? [
        "يتم مراجعة طلبات شحن المحفظة يدوياً لضمان الدقة.",
        "تستغرق عملية إضافة الرصيد من 30 دقيقة إلى 6 ساعات كحد أقصى.",
        "يرجى إرفاق صورة واضحة لإيصال التحويل (Screenshot) لتسريع العملية.",
        "الرصيد المضاف للمحفظة غير قابل للسحب كاش، ويستخدم فقط داخل المنصة."
      ] : [
        "يتم تفعيل الكورسات فوراً عند استخدام (محفظة المنصة) أو (كود الاشتراك).",
        "طلبات التحويل عبر فودافون كاش تخضع للمراجعة اليدوية وتستغرق حتى 24 ساعة.",
        "تأكد من كتابة اسمك في المحفظة بشكل صحيح لمطابقة البيانات.",
        "تشفير بيانات الدفع يتم بأعلى معايير الأمان العالمية."
      ]
    },
    refund: {
      title: type === "account" ? "استخدام البيانات" : "سياسة الاسترجاع",
      icon: <ArrowLeftRight className="w-5 h-5" />,
      color: "text-blue-600",
      bg: "bg-blue-50 dark:bg-blue-900/20",
      content: type === "account" ? [
        "نستخدم 'الكوكيز' لتحسين سرعة الموقع وتذكر جلسة الدخول الخاصة بك.",
        "يتم تسجيل رقم الجهاز لضمان عدم مشاركة الحساب مع أشخاص آخرين.",
        "نرسل إشعارات وتنبيهات بخصوص المحاضرات الجديدة أو مواعيد الامتحانات.",
        "لا يتم تخزين أي بيانات مالية (مثل أرقام الفيزا) على خوادمنا نهائياً."
      ] : type === "book" ? [
        "يمكن استبدال الكتاب في حالة وجود عيوب طباعة واضحة خلال 48 ساعة من الاستلام.",
        "لا يمكن استرجاع الكتب بعد فتح التغليف الأصلي إلا لعيوب الصناعة.",
        "في حالة إلغاء الطلب قبل الشحن، يتم رد المبلغ بالكامل للمحفظة.",
        "رسوم الشحن غير مستردة في حالة رفض الاستلام بدون سبب فني."
      ] : type === "wallet" ? [
        "الرصيد المشحون في المحفظة يستخدم حصرياً لشراء الخدمات داخل المنصة.",
        "لا يمكن تحويل الرصيد من حساب طالب إلى حساب طالب آخر.",
        "في حالات استثنائية، يمكن طلب استرداد الرصيد المشحون بشرط عدم استخدامه.",
        "تطبق رسوم إدارية بنسبة 5% عند طلب استرداد رصيد المحفظة للخارج."
      ] : [
        "يمكن طلب استرداد قيمة الكورس خلال 24 ساعة من تاريخ الاشتراك.",
        "يشترط للاسترداد عدم مشاهدة أكثر من 10% من محتوى الكورس.",
        "يتم رد المبالغ كرصيد في محفظة المنصة لتسهيل الاشتراك في دورات أخرى.",
        "العروض الترويجية والخصومات قد لا تخضع لسياسة الاسترداد النقدي."
      ]
    },
    terms: {
      title: type === "account" ? "قوانين العضوية" : "القوانين والخصوصية",
      icon: <ShieldAlert className="w-5 h-5" />,
      color: "text-amber-600",
      bg: "bg-amber-50 dark:bg-amber-900/20",
      content: type === "account" ? [
        "يمنع منعاً باتاً مشاركة الحساب مع أي شخص آخر، والحساب للفرد الواحد فقط.",
        "محاولة تصوير أو تسجيل المحاضرات تعرض صاحبها للمساءلة القانونية وإغلاق الحساب.",
        "يجب الالتزام بالأدب العام في التعليقات والتفاعل مع المدرس أو زملائك.",
        "المنصة غير مسؤولة عن ضياع الحساب في حال تسريب كلمة المرور لأي شخص."
      ] : [
        "الحساب شخصي ويمنع منعاً باتاً مشاركة بيانات الدخول مع أي طرف آخر.",
        "تستخدم المنصة نظام تتبع ذكي للأجهزة (Device Tracking) لحماية المحتوى.",
        "في حالة اكتشاف مشاركة الحساب، يتم حظر المستخدم نهائياً دون رد المبالغ.",
        "يمنع تصوير أو تسجيل المحتوى التعليمي بأي وسيلة كانت تحت طائلة المساءلة.",
        "المنصة غير مسؤولة عن ضياع الأكواد المسلمة يدوياً بعد تفعيلها."
      ]
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 md:p-6 rtl" dir="rtl">
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            onClick={onClose} 
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" 
          />
          
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }} 
            animate={{ opacity: 1, scale: 1, y: 0 }} 
            exit={{ opacity: 0, scale: 0.9, y: 20 }} 
            className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden relative z-10 flex flex-col max-h-[90vh] border border-slate-100 dark:border-slate-800"
          >
            {/* Header */}
            <div className="p-6 md:p-8 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
               <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20 rotate-3">
                     <ScrollText className="w-6 h-6" />
                  </div>
                  <div>
                     <h3 className="text-xl font-black text-slate-900 dark:text-white leading-none">سياسات المنصة وقوانينها</h3>
                     <p className="text-[10px] font-bold text-slate-400 mt-2 uppercase tracking-widest leading-none">يرجى القراءة بعناية لضمان حقوقك</p>
                  </div>
               </div>
               <button onClick={onClose} className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center hover:bg-rose-50 hover:text-rose-500 transition-all shadow-sm"><X className="w-5 h-5" /></button>
            </div>

            {/* Tabs */}
            <div className="flex p-2 gap-2 bg-slate-100 dark:bg-slate-950/50 mx-6 md:mx-8 mt-6 rounded-2xl border border-slate-100 dark:border-slate-800">
               {(["payment", "refund", "terms"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "flex-1 py-3 px-2 rounded-xl text-[11px] md:text-xs font-black transition-all flex items-center justify-center gap-2",
                      activeTab === tab 
                        ? "bg-white dark:bg-slate-800 text-indigo-600 shadow-sm border border-slate-100 dark:border-slate-700" 
                        : "text-slate-400 hover:text-slate-600"
                    )}
                  >
                     {tab === "payment" && <ShieldCheck className="w-4 h-4" />}
                     {tab === "refund" && <ArrowLeftRight className="w-4 h-4" />}
                     {tab === "terms" && <ShieldAlert className="w-4 h-4" />}
                     {policies[tab].title.split(' ')[0]}
                  </button>
               ))}
            </div>

            {/* Content */}
            <div className="p-6 md:p-8 overflow-y-auto custom-scrollbar flex-1">
               <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="space-y-6"
                  >
                     <div className={cn("p-4 rounded-2xl flex items-center gap-4 border border-current/10", policies[activeTab].bg, policies[activeTab].color)}>
                        {policies[activeTab].icon}
                        <h4 className="font-black text-base">{policies[activeTab].title}</h4>
                     </div>

                     <div className="space-y-4">
                        {policies[activeTab].content.map((item, i) => (
                           <div key={i} className="flex gap-4 group">
                              <div className={cn("w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black shrink-0 transition-transform group-hover:scale-110", policies[activeTab].bg, policies[activeTab].color)}>
                                 {i + 1}
                              </div>
                              <p className="text-sm font-bold text-slate-600 dark:text-slate-300 leading-relaxed pt-0.5">
                                 {item}
                              </p>
                           </div>
                        ))}
                     </div>
                  </motion.div>
               </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="p-6 md:p-8 border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-800/20">
               <div className="flex items-center gap-3 p-4 bg-amber-50 dark:bg-amber-950/20 rounded-2xl border border-amber-100 dark:border-amber-900/30 mb-6">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <p className="text-[10px] font-bold text-amber-800 dark:text-amber-400 leading-relaxed">بموافقتك، فإنك تقر بالالتزام الكامل بجميع السياسات والقوانين المذكورة أعلاه لضمان تجربة تعليمية آمنة.</p>
               </div>
               <Button 
                 onClick={onClose} 
                 className="w-full h-14 bg-slate-900 dark:bg-indigo-600 hover:bg-black dark:hover:bg-indigo-700 text-white rounded-2xl font-black text-lg shadow-xl transition-all active:scale-[0.98]"
               >
                  {type === "account" ? "فهمت، استمرار التسجيل 🚀" : "فهمت، استمرار الدفع 🚀"}
               </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
