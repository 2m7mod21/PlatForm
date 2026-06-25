"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { 
  CreditCard, 
  Wallet, 
  ShieldCheck, 
  Loader2, 
  CheckCircle2, 
  Smartphone,
  ChevronLeft,
  Image as ImageIcon,
  Copy,
  X,
  HelpCircle,
  LayoutDashboard,
  MessageCircle,
  ExternalLink,
  ChevronRight,
  Info,
  Check,
  PlayCircle,
  QrCode,
  BookOpen
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { incrementCouponUsage } from "@/app/actions/coupon";
import { PaymentPolicies } from "@/components/shared/PaymentPolicies";
import { invalidateMyCoursesCacheAfterPurchase } from "@/app/actions/checkout";

export default function CheckoutPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.id as string;
  const supabase = createClient();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [course, setCourse] = useState<any>(null);
  const [user, setUser] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<"card" | "wallet" | "code" | "platform_wallet" | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [enrollmentCode, setEnrollmentCode] = useState("");
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [paymentRef, setPaymentRef] = useState<string | null>(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [showPolicies, setShowPolicies] = useState(false);
  const [agreedToPolicies, setAgreedToPolicies] = useState(false);

  const walletNumber = "01021481077"; 

  const [walletForm, setWalletForm] = useState({
    senderName: "",
    senderPhone: "",
    screenshot: null as File | null
  });

  const checkUser = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        toast.error("يرجى تسجيل الدخول أولاً");
        router.push("/login?redirect=/courses/" + courseId + "/checkout");
        return;
    }
    setUser(user);
    // Fetch profile for balance
    const { data: profile } = await supabase.from('profiles').select('wallet_balance').eq('id', user.id).single();
    if (profile) setWalletBalance(profile.wallet_balance || 0);
  }, [supabase, router, courseId]);

  const fetchCourse = useCallback(async () => {
    const { data } = await supabase.from("courses").select("*").eq("id", courseId).single();
    if (data) setCourse(data);
  }, [courseId, supabase]);

  useEffect(() => { 
    checkUser();
    fetchCourse(); 
  }, [fetchCourse, checkUser]);

  const applyPromoCode = async () => {
    if (!promoCode || !course) return;
    setIsApplyingPromo(true);
    try {
      const { data: coupon, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', promoCode.trim().toUpperCase())
        .single();

      if (error || !coupon) {
        toast.error("كود الخصم غير صحيح أو غير موجود");
        setDiscount(0);
        return;
      }
      
      // Check Usage & Expiry
      if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
        toast.error("لقد وصل هذا الكود لأقصى عدد استخدام مسموح به");
        setDiscount(0);
        return;
      }
      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        toast.error("انتهت صلاحية هذا الكود");
        setDiscount(0);
        return;
      }
      if (coupon.course_id && coupon.course_id !== courseId) {
        toast.error("هذا الكود غير مخصص لهذا الكورس");
        setDiscount(0);
        return;
      }

      let calculatedDiscount = 0;
      if (coupon.discount_type === 'full_access') {
        calculatedDiscount = course.price;
      } else if (coupon.discount_type === 'fixed_amount') {
        calculatedDiscount = coupon.discount_value;
      } else {
        // Percentage discount
        calculatedDiscount = Math.round((course.price * coupon.discount_value) / 100);
      }
      
      calculatedDiscount = Math.min(calculatedDiscount, course.price);
      setDiscount(calculatedDiscount);
      toast.success("تم تطبيق الخصم بنجاح! 🎉");
    } catch (err) {
      toast.error("حدث خطأ أثناء فحص الكود");
    } finally {
      setIsApplyingPromo(false);
    }
  };

  const copyNumber = () => {
    navigator.clipboard.writeText(walletNumber);
    toast.success("تم نسخ الرقم بنجاح! 📋");
  };

  const nextStep = () => {
    if (currentStep === 1 && !paymentMethod) return toast.warning("يرجى اختيار وسيلة الدفع");
    if (currentStep === 1 && paymentMethod === 'platform_wallet' && walletBalance < (course.price - discount)) {
       return toast.error("رصيدك الحالي غير كافٍ للاشتراك. يمكنك شحن المحفظة أولاً.");
    }
    if (currentStep === 2 && paymentMethod === 'wallet' && (!walletForm.senderName || !walletForm.senderPhone || !walletForm.screenshot)) {
       return toast.warning("يرجى إكمال البيانات ورفع صورة الإيصال");
    }
    if (currentStep === 2 && paymentMethod === 'code' && !enrollmentCode) {
       return toast.warning("يرجى إدخال كود التفعيل");
    }
    if (currentStep === 3 && !agreedToPolicies) {
       return toast.warning("يرجى الموافقة على سياسة الدفع والاسترجاع أولاً");
    }
    setCurrentStep(prev => prev + 1);
  };

  const prevStep = () => setCurrentStep(prev => prev - 1);

  const handleFinalPayment = async () => {
    if (!user || !course) return;
    setIsLoading(true);
    try {
        if (paymentMethod === 'code') {
           if (!enrollmentCode) throw new Error("يرجى إدخل كود التفعيل");
           
           // Fetch the coupon from the database
           const { data: coupon, error: fetchError } = await supabase
              .from('coupons')
              .select('*')
              .eq('code', enrollmentCode.trim().toUpperCase())
              .single();

           if (fetchError || !coupon) throw new Error("كود تفعيل غير صحيح");
           
           // Validate Type
           if (coupon.discount_type !== 'full_access') throw new Error("هذا الكود غير صالح للتفعيل المباشر");

           // Check Usage & Expiry
           if (coupon.max_uses && coupon.used_count >= coupon.max_uses) throw new Error("انتهت صلاحية استخدام هذا الكود");
           if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) throw new Error("لقد انتهت صلاحية هذا الكود");
           if (coupon.course_id && coupon.course_id !== courseId) throw new Error("هذا الكود غير صالح لهذا الكورس");

           // Enroll Student
           const { error: enrollError } = await supabase.from('enrollments').insert([{
              student_id: user.id,
              course_id: courseId
           }]);
           if (enrollError) throw enrollError;

           // Increment Used Count via secure Server Action
           await incrementCouponUsage(coupon.code);

           // Invalidate My Courses cache so student sees new course immediately
           void invalidateMyCoursesCacheAfterPurchase();

           setIsSuccess(true);
           toast.success("مبارك! تم تفعيل الكورس بنجاح باستخدام كود الاشتراك. ✨");
           return;
        }

        if (paymentMethod === 'platform_wallet') {
           const finalCost = course.price - discount;
           if (walletBalance < finalCost) throw new Error("الرصيد غير كافٍ");

           // 1. Update Profile Balance
           const { error: balError } = await supabase
              .from('profiles')
              .update({ wallet_balance: walletBalance - finalCost })
              .eq('id', user.id);
           if (balError) throw balError;

           // 2. Create Instant Payment Record
           const { data: pData, error: payError } = await supabase
              .from('payments')
              .insert({
                  user_id: user.id,
                  amount_egp: finalCost,
                  method: 'wallet',
                  status: 'paid',
                  processed_at: new Date().toISOString(),
                  metadata: { type: 'wallet_purchase', course_id: course.id, course_title: course.title }
              })
              .select('id')
              .single();
           if (payError) throw payError;

           // 3. Enroll Student
           const { error: enrollError } = await supabase.from('enrollments').insert({
              student_id: user.id,
              course_id: course.id,
           });
           if (enrollError) throw enrollError;

           // Increment coupon if used via secure Server Action
           if (promoCode) {
              await incrementCouponUsage(promoCode);
           }

           // Invalidate My Courses cache so student sees new course immediately
           void invalidateMyCoursesCacheAfterPurchase();

           setPaymentRef(pData?.id || null);
           setIsSuccess(true);
           toast.success("تم الخصم من المحفظة وتفعيل الكورس فوراً! ⚡");
           return;
        }

        let screenshotUrl = null;
        if (walletForm.screenshot) {
            const fileExt = walletForm.screenshot.name.split('.').pop();
            const fileName = `${user.id}-${Math.random()}.${fileExt}`;
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('payment_proofs')
                .upload(fileName, walletForm.screenshot);
            if (uploadError) throw uploadError;
            const { data: { publicUrl } } = supabase.storage.from('payment_proofs').getPublicUrl(fileName);
            screenshotUrl = publicUrl;
        }

        const { data: pData, error: paymentError } = await supabase
            .from('payments')
            .insert({
                user_id: user.id,
                amount_egp: course.price - discount,
                method: paymentMethod === 'wallet' ? 'vodafone_cash' : 'card',
                status: 'pending',
                metadata: {
                    sender_name: walletForm.senderName,
                    sender_phone: walletForm.senderPhone,
                    screenshot_url: screenshotUrl,
                    course_id: course.id,
                    course_title: course.title,
                    promo_used: promoCode || null
                }
            })
            .select('id')
            .single();

        if (paymentError) throw paymentError;

        // Increment coupon if used via secure Server Action
        if (promoCode) {
            await incrementCouponUsage(promoCode);
        }

        setPaymentRef(pData?.id || null);
        setIsSuccess(true);
        toast.success("تم إرسال طلبك للمراجعة بنجاح! 🎉");
    } catch (err: any) {
        toast.error("فشل إرسال الطلب: " + err.message);
    } finally {
        setIsLoading(false);
    }
  };

  if (!course) return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-slate-950">
       <Loader2 className="animate-spin text-emerald-600 w-8 h-8" />
    </div>
  );

  const finalPrice = course.price - discount;
  const steps = [
    { id: 1, name: "الوسيلة" },
    { id: 2, name: "البيانات" },
    { id: 3, name: "التأكيد" }
  ];

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-[#FDFDFD] dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-right rtl" dir="rtl">
         <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-2xl p-10 md:p-16 text-center space-y-10"
         >
            <div className="relative">
               <div className="w-24 h-24 bg-emerald-100 dark:bg-emerald-900/30 rounded-[2rem] flex items-center justify-center mx-auto text-emerald-600 rotate-6 shadow-xl shadow-emerald-500/10">
                  <CheckCircle2 className="w-12 h-12" />
               </div>
            </div>

            <div className="space-y-4">
               <h2 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter uppercase">{paymentMethod === 'code' ? 'تم التفعيل بنجاح! 🎉' : 'تم استلام طلبك بنجاح! 🎉'}</h2>
               <p className="text-slate-500 font-bold text-lg leading-relaxed max-w-lg mx-auto">
                  {paymentMethod === 'code' 
                    ? 'لقد تم تفعيل الكورس فوراً باستخدام كود الاشتراك. يمكنك البدء في التعلم الآن.'
                    : 'تم حفظ بيانات التحويل وإرسالها للإدارة. سيتم تفعيل الكورس فور التأكد من صحة العملية.'}
               </p>
            </div>

            {paymentRef && (
               <div className="bg-slate-50 dark:bg-slate-800/50 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 max-w-sm mx-auto space-y-4">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">كود التتبع المرجعي</p>
                  <div className="flex items-center justify-between bg-white dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-inner">
                     <span className="text-lg font-black text-blue-600 font-mono tracking-tighter tabular-nums uppercase">#{paymentRef.slice(0, 8)}</span>
                     <button 
                       onClick={() => {
                         navigator.clipboard.writeText(paymentRef);
                         toast.success("تم نسخ الكود! 📋");
                       }}
                       className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center hover:bg-blue-100 transition-all active:scale-90"
                     >
                        <Copy className="w-5 h-5" />
                     </button>
                  </div>
                  <p className="text-[10px] font-bold text-slate-500 bg-amber-500/5 p-2 rounded-xl">🔒 يرجى الاحتفاظ بهذا الكود والمتابعة من خلال صفحة الملف الشخصي.</p>
               </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6">
                <Link href={paymentMethod === 'code' ? `/courses/${courseId}/learn` : `/tracking?id=${paymentRef}`} className="w-full">
                  <Button className="w-full h-16 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-lg gap-3 shadow-xl shadow-emerald-500/10 active:scale-[0.98] transition-all">
                     {paymentMethod === 'code' ? <PlayCircle className="w-6 h-6" /> : <LayoutDashboard className="w-6 h-6" />} {paymentMethod === 'code' ? 'ابدأ التعلم الآن 🚀' : 'تتبع حالة الدفع 📊'}
                  </Button>
               </Link>
               <Button variant="outline" className="w-full h-16 rounded-2xl border-slate-200 border-2 font-black text-lg gap-3 text-slate-700 dark:text-slate-300 hover:bg-slate-50 transition-all">
                  <MessageCircle className="w-6 h-6 text-emerald-600" /> تواصل مع الدعم
               </Button>
            </div>
         </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFDFD] dark:bg-slate-950 font-sans text-right pb-20 rtl selection:bg-emerald-100" dir="rtl">
      <PaymentPolicies 
        isOpen={showPolicies} 
        onClose={() => setShowPolicies(false)} 
        type="course"
      />
      <AnimatePresence>
        {showHelpModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowHelpModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden relative z-10 p-8 space-y-6">
               <div className="flex items-center justify-between">
                  <h3 className="text-xl font-black text-slate-900 dark:text-white">طريقة التحويل بالتفصيل 📽️</h3>
                  <button onClick={() => setShowHelpModal(false)} className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center"><X className="w-4 h-4 text-slate-400" /></button>
               </div>
               <div className="aspect-video bg-slate-100 dark:bg-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-400 border border-slate-200 dark:border-slate-700">
                  <PlayCircle className="w-12 h-12 opacity-20" />
                  <p className="text-[10px] font-black uppercase mt-3 tracking-widest leading-none">فيديو الشرح التوضيحي</p>
               </div>
               <div className="space-y-3">
                  {["افتح تطبيق المحفظة الخاص بك.", "انسخ الرقم الموضح في صفحة الدفع.", "حول المبلغ المطلوب بدقة.", "صور الشاشة وارفعها في الخطوة التالية."].map((s, i) => (
                     <div key={i} className="flex gap-3 items-center">
                        <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 text-[10px] font-black flex items-center justify-center shrink-0">{i+1}</span>
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-400">{s}</p>
                     </div>
                  ))}
               </div>
               <Button onClick={() => setShowHelpModal(false)} className="w-full h-12 bg-slate-900 hover:bg-black text-white rounded-xl font-black">فهمت، شكراً لك</Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <header className="border-b border-slate-100 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.back()} className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-900 flex items-center justify-center hover:bg-slate-100 transition-all group">
               <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-slate-900" />
            </button>
            <div>
               <h1 className="text-sm font-black text-slate-900 dark:text-white leading-none">إتمام الاشتراك الآمن</h1>
               <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest leading-none">خطوات بسيطة للبدء</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-emerald-50 dark:bg-emerald-900/20 px-3 md:px-4 py-2 rounded-xl">
             <ShieldCheck className="w-4 h-4 text-emerald-600" />
             <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest leading-none hidden sm:inline">تشفير بمستوى البنوك</span>
             <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest leading-none sm:hidden">آمن</span>
          </div>
        </div>
      </header>

      <div className="max-w-[1400px] mx-auto px-6 py-10">
         <div className="grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-8 space-y-6">
               <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
                  <div className="bg-slate-50/50 dark:bg-slate-800/50 px-4 md:px-8 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between overflow-x-auto no-scrollbar">
                     <div className="flex items-center gap-3 md:gap-4 shrink-0">
                        {steps.map((step, idx) => (
                           <React.Fragment key={step.id}>
                              <div className="flex items-center gap-2">
                                 <div className={cn(
                                    "w-7 h-7 md:w-8 md:h-8 rounded-lg flex items-center justify-center text-[10px] md:text-xs font-black transition-all",
                                    currentStep === step.id ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20" : 
                                    currentStep > step.id ? "bg-emerald-100 text-emerald-700" : "bg-white dark:bg-slate-900 text-slate-300 border border-slate-100 dark:border-slate-800"
                                 )}>
                                    {currentStep > step.id ? <Check className="w-4 h-4" /> : step.id}
                                 </div>
                                 <span className={cn(
                                    "text-[10px] md:text-[11px] font-black uppercase tracking-widest leading-none hidden xs:inline",
                                    currentStep === step.id ? "text-slate-900 dark:text-white" : "text-slate-300"
                                 )}>{step.name}</span>
                              </div>
                              {idx < steps.length - 1 && <ChevronLeft className="w-3 h-3 text-slate-200 shrink-0" />}
                           </React.Fragment>
                        ))}
                     </div>
                     <button onClick={() => setShowHelpModal(true)} className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 md:px-3 py-1.5 rounded-xl hover:bg-indigo-100 transition-all flex items-center gap-1 md:gap-2 uppercase tracking-widest leading-none shrink-0 ml-4">
                        <HelpCircle className="w-3.5 h-3.5" /> <span className="hidden sm:inline">مساعدة؟</span>
                     </button>
                  </div>

                  <div className="p-8 md:p-12 min-h-[400px]">
                     <AnimatePresence mode="wait">
                        {currentStep === 1 && (
                           <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
                              <div className="space-y-2">
                                 <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">اختر وسيلة الدفع المناسبة 💳</h2>
                                 <p className="text-sm font-bold text-slate-400 max-w-lg leading-relaxed">حدد الوسيلة التي تفضلها لإتمام عملية الاشتراك في ثوانٍ معدودة.</p>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2">
                                 <div onClick={() => setPaymentMethod('card')} className={cn("relative p-6 rounded-[2rem] border-2 transition-all duration-300 group cursor-pointer", paymentMethod === 'card' ? "border-emerald-600 bg-emerald-50/5 shadow-xl shadow-emerald-500/5" : "border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-200")}>
                                    <div className="flex flex-col items-center gap-4 text-center">
                                       <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white transition-all shadow-md", paymentMethod === 'card' ? "bg-emerald-600" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                                          <CreditCard className="w-6 h-6" />
                                       </div>
                                       <div>
                                          <h3 className="font-black text-slate-900 dark:text-white text-base leading-none">البطاقة البنكية</h3>
                                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-2 leading-none">فيزا / ماستركارد</p>
                                       </div>
                                    </div>
                                 </div>
                                 <div onClick={() => setPaymentMethod('wallet')} className={cn("relative p-6 rounded-[2rem] border-2 transition-all duration-300 group cursor-pointer", paymentMethod === 'wallet' ? "border-emerald-600 bg-emerald-50/5 shadow-xl shadow-emerald-500/5" : "border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-200")}>
                                    <div className="flex flex-col items-center gap-4 text-center">
                                       <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white transition-all shadow-md", paymentMethod === 'wallet' ? "bg-emerald-600" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                                          <Smartphone className="w-6 h-6" />
                                       </div>
                                       <div>
                                          <h3 className="font-black text-slate-900 dark:text-white text-base leading-none">المحافظ الإلكترونية</h3>
                                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-2 leading-none">فودافون كاش / الخ</p>
                                       </div>
                                    </div>
                                 </div>
                                 <div onClick={() => setPaymentMethod('platform_wallet')} className={cn("relative p-6 rounded-[2rem] border-2 transition-all duration-300 group cursor-pointer", paymentMethod === 'platform_wallet' ? "border-emerald-600 bg-emerald-50/5 shadow-xl shadow-emerald-500/5" : "border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-200")}>
                                     <div className="flex flex-col items-center gap-4 text-center">
                                        <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white transition-all shadow-md", paymentMethod === 'platform_wallet' ? "bg-emerald-600" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                                           <Wallet className="w-6 h-6" />
                                        </div>
                                        <div>
                                           <h3 className="font-black text-slate-900 dark:text-white text-base leading-none">محفظة المنصة</h3>
                                           <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mt-2 leading-none">رصيدك: {walletBalance} ج.م</p>
                                        </div>
                                     </div>
                                 </div>
                                 <div onClick={() => setPaymentMethod('code')} className={cn("relative p-6 rounded-[2rem] border-2 transition-all duration-300 group cursor-pointer", paymentMethod === 'code' ? "border-emerald-600 bg-emerald-50/5 shadow-xl shadow-emerald-500/5" : "border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-200")}>
                                    <div className="flex flex-col items-center gap-4 text-center">
                                       <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white transition-all shadow-md", paymentMethod === 'code' ? "bg-emerald-600" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                                          <QrCode className="w-6 h-6" />
                                       </div>
                                       <div>
                                          <h3 className="font-black text-slate-900 dark:text-white text-base leading-none">كود الاشتراك</h3>
                                          <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-2 leading-none">تفعيل فوري بالكود</p>
                                       </div>
                                    </div>
                                 </div>
                              </div>
                           </motion.div>
                        )}
                        {currentStep === 2 && (
                           <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
                              {paymentMethod === 'wallet' ? (
                                 <div className="space-y-8">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                       <div className="p-6 bg-slate-950 text-white rounded-[2rem] space-y-5 border border-slate-800 shadow-2xl relative overflow-hidden group">
                                          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full blur-3xl -mr-12 -mt-12" />
                                          <div className="space-y-1 relative z-10">
                                             <p className="text-[9px] font-black uppercase text-emerald-400 tracking-widest leading-none mb-1">القيمة المطلوب تحويلها</p>
                                             <div className="flex items-baseline gap-2">
                                                <h4 className="text-4xl font-black tracking-tight leading-none">{finalPrice}</h4>
                                                <span className="text-[10px] font-bold opacity-40 leading-none">ج.م</span>
                                             </div>
                                          </div>
                                          <div className="space-y-2 relative z-10">
                                              <p className="text-[10px] font-bold text-white/50 leading-none">رقم التحويل الرسمي:</p>
                                              <div className="flex items-center justify-between bg-white/5 border border-white/10 p-3 rounded-2xl group-hover:border-emerald-500/50 transition-all">
                                                 <span className="text-xl font-black tracking-widest tabular-nums leading-none">{walletNumber}</span>
                                                 <button onClick={copyNumber} className="w-9 h-9 bg-emerald-600 rounded-xl flex items-center justify-center hover:bg-emerald-500 transition-all active:scale-90 shadow-lg"><Copy className="w-4 h-4" /></button>
                                              </div>
                                          </div>
                                       </div>
                                       <div className="space-y-4 flex flex-col justify-center">
                                          <div className="space-y-2">
                                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2 leading-none">اسمك في المحفظة</label>
                                             <Input value={walletForm.senderName} onChange={e => setWalletForm({...walletForm, senderName: e.target.value})} className="h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 font-bold text-slate-900 dark:text-white" placeholder="الاسم ثلاثي" />
                                          </div>
                                          <div className="space-y-2">
                                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2 leading-none">الرقم المحول منه</label>
                                             <Input value={walletForm.senderPhone} onChange={e => setWalletForm({...walletForm, senderPhone: e.target.value})} className="h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 font-bold tracking-widest text-slate-900 dark:text-white" placeholder="01XXX..." dir="ltr" />
                                          </div>
                                       </div>
                                    </div>
                                    <div className="space-y-2">
                                       <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2 leading-none">إيصال التحويل (Screenshot)</label>
                                       <div 
                                          onClick={() => fileInputRef.current?.click()}
                                          className={cn(
                                             "relative border-2 border-dashed rounded-2xl p-6 md:p-8 transition-all text-center group cursor-pointer",
                                             walletForm.screenshot ? "border-emerald-500 bg-emerald-50/10" : "border-slate-100 dark:border-slate-800 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 hover:border-emerald-400"
                                          )}
                                       >
                                          <input 
                                             type="file" 
                                             ref={fileInputRef}
                                             className="hidden" 
                                             accept="image/*"
                                             onChange={e => setWalletForm({...walletForm, screenshot: e.target.files?.[0] || null})} 
                                          />
                                          <div className="flex flex-col items-center">
                                             <ImageIcon className={cn("w-8 h-8 mb-2 transition-transform group-hover:scale-110", walletForm.screenshot ? "text-emerald-500" : "text-slate-200")} />
                                             <p className={cn("text-[10px] font-black uppercase tracking-widest leading-none", walletForm.screenshot ? "text-emerald-600" : "text-slate-400")}>
                                                {walletForm.screenshot ? `تم اختيار: ${walletForm.screenshot.name}` : "اضغط هنا لرفع صورة الإيصال"}
                                             </p>
                                             {walletForm.screenshot && (
                                                <p className="text-[8px] text-emerald-500 mt-2">انقر لتغيير الصورة</p>
                                             )}
                                          </div>
                                       </div>
                                    </div>
                                 </div>
                              ) : paymentMethod === 'code' ? (
                                 <div className="py-20 text-center space-y-8 max-w-md mx-auto">
                                    <div className="w-20 h-20 bg-emerald-50 rounded-[2rem] flex items-center justify-center mx-auto text-emerald-600 shadow-xl shadow-emerald-500/5">
                                       <QrCode className="w-10 h-10" />
                                    </div>
                                    <div className="space-y-2">
                                       <h3 className="text-2xl font-black text-slate-900 dark:text-white">أدخل كود التفعيل 🔑</h3>
                                       <p className="text-sm font-bold text-slate-400">إذا كنت تمتلك كارت اشتراك، أدخل الكود المكون من حروف وأرقام.</p>
                                    </div>
                                    <Input 
                                       value={enrollmentCode} 
                                       onChange={e => setEnrollmentCode(e.target.value)} 
                                       className="h-16 rounded-2xl bg-white dark:bg-slate-900 border-2 border-slate-100 dark:border-slate-800 font-black text-center text-2xl tracking-widest uppercase placeholder:text-slate-200" 
                                       placeholder="BIOLOGY-DNA" 
                                    />
                                 </div>
                              ) : (
                                 <div className="py-20 text-center space-y-4">
                                    <ShieldCheck className="w-12 h-12 text-emerald-600 mx-auto animate-pulse" />
                                    <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tighter">
                                       {paymentMethod === 'platform_wallet' ? 'سيتم الخصم من رصيد محفظتك' : 'سيتم توجيهك للدفع بالبطاقة البنكية'}
                                    </h3>
                                    <p className="text-sm font-bold text-slate-400">تأكد من مراجعة ملخص الفاتورة على اليسار قبل الاستمرار.</p>
                                 </div>
                              )}
                           </motion.div>
                        )}
                        {currentStep === 3 && (
                           <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="py-10 text-center space-y-8">
                              <div className="w-16 h-16 bg-emerald-600 rounded-[1.5rem] flex items-center justify-center mx-auto text-white shadow-xl shadow-emerald-500/20 rotate-3"><CheckCircle2 className="w-8 h-8" /></div>
                              <div className="space-y-2">
                                 <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter uppercase">تأكيد نهائي للبيانات ✅</h2>
                                 <p className="text-sm font-bold text-slate-400 max-w-sm mx-auto leading-relaxed">يرجى التأكد أن كافة المعلومات المرفوعة صحيحة لضمان سرعة التفعيل.</p>
                              </div>

                              <div className="max-w-md mx-auto pt-6">
                                 <label 
                                   className={cn(
                                     "flex items-start gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer group",
                                     agreedToPolicies ? "border-emerald-600 bg-emerald-50/5" : "border-slate-100 dark:border-slate-800 hover:border-emerald-200"
                                   )}
                                 >
                                    <div className="pt-0.5">
                                       <div className={cn(
                                          "w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all",
                                          agreedToPolicies ? "bg-emerald-600 border-emerald-600" : "border-slate-300 dark:border-slate-700"
                                       )}>
                                          {agreedToPolicies && <Check className="w-3.5 h-3.5 text-white" />}
                                       </div>
                                       <input 
                                          type="checkbox" 
                                          className="hidden" 
                                          checked={agreedToPolicies} 
                                          onChange={(e) => setAgreedToPolicies(e.target.checked)} 
                                       />
                                    </div>
                                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400 leading-relaxed text-right">
                                       أوافق على <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowPolicies(true); }} className="text-emerald-600 underline decoration-dotted underline-offset-4 hover:text-emerald-700">سياسة الدفع والاسترجاع وقوانين المنصة</button> وأتعهد بالالتزام بها.
                                    </p>
                                 </label>
                              </div>
                           </motion.div>
                        )}
                     </AnimatePresence>
                  </div>

                  <div className="px-8 pb-10 flex flex-col md:flex-row gap-3">
                     {currentStep > 1 && (
                        <Button onClick={prevStep} variant="ghost" className="h-14 px-8 rounded-2xl font-black text-xs text-slate-400 uppercase tracking-widest leading-none">رجوع للخلف</Button>
                     )}
                      <Button 
                        onClick={currentStep === 3 ? handleFinalPayment : nextStep} 
                        disabled={isLoading || (currentStep === 3 && !agreedToPolicies)} 
                        className={cn("flex-1 h-14 rounded-2xl font-black text-lg transition-all active:scale-[0.98] outline-none", currentStep === 3 ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl shadow-emerald-500/20" : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-xl shadow-indigo-600/10")}
                      >
                         {isLoading ? <Loader2 className="animate-spin w-6 h-6" /> : (currentStep === 3 ? "إرسال وإنهاء الاشتراك 🎉" : "الخطوة التالية 🚀")}
                      </Button>
                  </div>
               </div>
            </div>

            <div className="lg:col-span-4 space-y-6">
               <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2rem] shadow-sm p-6 space-y-8">
                  <h3 className="font-black text-lg text-slate-900 dark:text-white tracking-tight flex items-center gap-2"><Info className="w-4 h-4 text-slate-400" /> ملخص الفاتورة</h3>
                  <div className="flex gap-4 p-4 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-slate-100 dark:border-slate-800 group">
                     <div className="w-16 h-16 rounded-xl overflow-hidden border border-white dark:border-slate-700 shadow-sm shrink-0">
                        <img src={course.thumbnail_url} className="w-full h-full object-cover group-hover:scale-105 transition-transform" alt={course.title || "صورة الكورس"} />
                     </div>
                     <div className="space-y-1 py-1">
                        <h4 className="font-black text-[12px] text-slate-800 dark:text-white leading-tight line-clamp-2">{course.title}</h4>
                        <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest leading-none">تفعيل فوري ودائم</p>
                     </div>
                  </div>
                  <div className="space-y-4 pt-4 border-t border-slate-50 dark:border-slate-800">
                     <div className="flex justify-between items-center text-xs font-bold text-slate-400"><span>سعر الكورس</span><span className="font-black text-slate-900 dark:text-white">{course.price} ج.م</span></div>
                     <div className="space-y-3">
                        <div className="flex gap-2"><Input placeholder="كود الخصم" value={promoCode} onChange={e => setPromoCode(e.target.value)} className="h-10 text-[10px] font-black border-slate-100 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white" /><Button onClick={applyPromoCode} disabled={isApplyingPromo} className="h-10 bg-slate-900 hover:bg-black text-white px-4 rounded-xl font-black text-[10px]">تفعيل</Button></div>
                        {discount > 0 && <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex justify-between items-center px-3 py-2 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100/50 rounded-xl text-emerald-600 font-black"><span className="text-[10px] uppercase leading-none">كوبون فعال ✨</span><span className="text-xs leading-none">-{discount} ج.م</span></motion.div>}
                     </div>
                     <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center"><div><span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block leading-none mb-2">الإجمالي المستحق</span><div className="text-3xl font-black text-emerald-600 tracking-tighter tabular-nums leading-none">{finalPrice}</div></div><div className="text-[10px] font-black text-slate-400/50 uppercase tracking-widest rotate-90 origin-right whitespace-nowrap leading-none">جنية مصري</div></div>
                  </div>
               </div>
            </div>
         </div>
      </div>
    </div>
  );
}
