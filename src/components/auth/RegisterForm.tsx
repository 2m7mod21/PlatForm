"use client";

import { useState, useMemo, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { 
  UploadCloud, 
  Loader2, 
  User, 
  Phone, 
  MapPin, 
  GraduationCap, 
  Lock, 
  ChevronLeft, 
  CheckCircle2, 
  Mail, 
} from "lucide-react";
import { useLanguage } from "@/components/providers/LanguageContext";
import { createClient } from "@/lib/supabase/client";
import { PaymentPolicies } from "@/components/shared/PaymentPolicies";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AnimatePresence } from "framer-motion";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];

const EGYPT_GOVERNORATES: Record<string, string[]> = {
  "القاهرة": ["القاهرة الجديدة", "مدينتي", "مدينة نصر", "مصر الجديدة", "المعادي", "وسط البلد", "حلوان", "المرج", "السلام", "عين شمس", "المطرية", "الزيتون", "شبرا مصر", "روض الفرج", "الشرابية", "الوايلي", "منشأة ناصر", "عابدين", "بولاق", "باب الشعرية"],
  "الجيزة": ["الجيزة", "6 أكتوبر", "الشيخ زايد", "المهندسين", "الدقي", "الهرم", "فيصل", "العمرانية", "البدرشين", "الصف", "أطفيح", "العياط", "منشأة القناطر", "أوسيم", "كرداسة", "أبو النمرس", "الحوامدية", "الواحات البحرية"],
  "الإسكندرية": ["حي المنتزة", "حي شرق", "حي وسط", "حي غرب", "حي العجمي", "العامرية", "برج العرب", "سيدي بشر", "ميامي", "لوران", "سموحة"],
  "القليوبية": ["بنها", "قليوب", "شبرا الخيمة", "القناطر الخيرية", "الخانكة", "كفر شكر", "طوخ", "شبين القناطر", "العبور", "قها"],
  "المنوفية": ["شبين الكوم", "منوف", "قويسنا", "بركة السبع", "تلا", "الشهداء", "أشمون", "الباجور", "مدينة السادات"],
  "الشرقية": ["الزقازيق", "بلبيس", "منيا القمح", "أبو حماد", "فاقوس", "أبو كبير", "ههيا", "مشتول السوق", "ديرب نجم", "الإبراهيمية", "كفر صقر", "أولاد صقر", "منشأة أبو عمر", "الحسينية", "صان الحجر", "القرين", "العاشر من رمضان"],
  "الغربية": ["طنطا", "المحلة الكبرى", "كفر الزيات", "زفتى", "السنطة", "قطور", "بسيون", "سمنود"],
  "الدقهلية": ["المنصورة", "طلخا", "ميت غمر", "دكرنس", "أجا", "منية النصر", "السنبلاوين", "المنزلة", "بني عبيد", "شربين", "تمي الأمديد", "ميت سلسيل", "جمصة", "المطرية", "نبروه"],
  "البحيرة": ["دمنهور", "كفر الدوار", "رشيد", "إدكو", "أبو حمص", "إيتاي البارود", "شبراخيت", "المحمودية", "أبو المطامير", "حوش عيسى", "كوم حمادة", "بدر", "وادي النطرون", "النوبارية الجديدة"],
  "دمياط": ["دمياط", "دمياط الجديدة", "رأس البر", "فارسكور", "الزرقا", "السرو", "الروضة", "كفر البطيخ", "عزبة البرج", "ميت أبو غالب"],
  "كفر الشيخ": ["كفر الشيخ", "دسوق", "فوه", "مطوبس", "قلين", "سيدي سالم", "الرياض", "بيلا", "الحامول", "بلطيم", "برج البرلس"],
  "بورسعيد": ["حي الشرق", "حي العرب", "حي المناخ", "حي الضواحي", "حي الجنوب", "حي الزهور", "بورفؤاد"],
  "الإسماعيلية": ["الإسماعيلية", "القصاصين", "التل الكبير", "القنطرة شرق", "القنطرة غرب", "أبو صوير", "فايد"],
  "السويس": ["حي السويس", "حي الأربعين", "حي عتاقة", "حي فيصل", "حي الجناين"],
  "الفيوم": ["الفيوم", "إطسا", "طامية", "سنورس", "إبشواي", "يوسف الصديق"],
  "بني سويف": ["بني سويف", "الواسطى", "ناصر", "ببا", "الفشن", "إهناسيا", "سمسطا"],
  "المنيا": ["المنيا", "المنيا الجديدة", "العدوة", "مغاغة", "بني مزار", "مطاي", "سمالوط", "أبو قرقاص", "ملوي", "دير مواس"],
  "أسيوط": ["أسيوط", "ديروط", "القوصية", "أبنوب", "منفلوط", "أبو تيج", "الغنايم", "ساحل سليم", "البداري", "صدفا", "الفتح"],
  "سوهاج": ["سوهاج", "أخميم", "البلينا", "المراغة", "المنشأة", "دار السلام", "جرجا", "جهينة", "ساقلتة", "طما", "طهطا"],
  "قنا": ["قنا", "أبو تشت", "فرشوط", "نجع حمادي", "الوقف", "دشنا", "نقادة", "قفط", "قوص"],
  "الأقصر": ["الأقصر", "بياضية", "القرنة", "أرمنت", "الطود", "إسنا"],
  "أسوان": ["أسوان", "أسوان الجديدة", "دراو", "كوم أمبو", "إدفو", "نصر النوبة"],
  "مطروح": ["مرسى مطروح", "العلمين", "الضبعة", "الحمام", "سيدي براني", "السلوم", "سيوة"],
  "الوادي الجديد": ["الخارجة", "الداخلة", "الفرافرة", "باريس", "بلاط"],
  "البحر الأحمر": ["الغردقة", "سفاجا", "القصير", "مرسى علم", "رأس غارب", "شلاتين", "حلايب"],
  "شمال سيناء": ["العريش", "بئر العبد", "الشيخ زويد", "رفح", "الحسنة", "نخل"],
  "جنوب سيناء": ["طور سيناء", "شرم الشيخ", "دهب", "نويبع", "طابا", "سانت كاترين", "أبو رديس", "أبو زنيمة"]
};

export function RegisterForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const supabase = createClient();
  const { profile, isLoading: authLoading } = useAuth();
  
  const [step, setStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [autoApprove, setAutoApprove] = useState(true);
  const [showPolicies, setShowPolicies] = useState(false);
  const [agreedToPolicies, setAgreedToPolicies] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      const { data } = await supabase
        .from('platform_settings')
        .select('value')
        .eq('key', 'auto_approve_students')
        .single();
      
      if (data) {
        const val = data.value;
        setAutoApprove(val === true || val === "true" || (Array.isArray(val) && val[0] === true));
      }
    };
    fetchSettings();
  }, [supabase]);

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && profile) {
      if (profile.role === 'admin' || profile.role === 'super_admin') {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
    }
  }, [profile, authLoading, router]);
  
  // Define Schemas inside memo
  const schemas = useMemo(() => {
    const s1 = z.object({
      fullName: z.string().min(3, { message: t("validation.required") || "Field required" }),
      phone: z.string().regex(/^01[0125][0-9]{8}$/, { message: "رقم هاتف غير صحيح" }),
      gradeLevel: z.string().min(1, { message: t("validation.required") || "Field required" }),
    });

    const s2Base = z.object({
      governorate: z.string().min(2, { message: "المحافظة مطلوبة" }),
      city: z.string().min(2, { message: "المركز/المدينة مطلوبة" }),
      parentPhone: z.string().regex(/^01[0125][0-9]{8}$/, { message: "رقم هاتف ولي الأمر غير صحيح" }),
    });

    const s2 = autoApprove 
      ? s2Base.extend({ idDocument: z.any().optional() })
      : s2Base.extend({
          idDocument: z
            .any()
            .refine((files) => files?.length === 1, "الصورة مطلوبة.")
            .refine((files) => files?.[0]?.size <= MAX_FILE_SIZE, `الحد الأقصى هو 5MB.`)
            .refine(
              (files) => ACCEPTED_IMAGE_TYPES.includes(files?.[0]?.type),
              "يجب أن يكون الملف صورة (JPG/PNG) أو PDF."
            )
        });

    const s3 = z.object({
      email: z.string().email({ message: t("validation.emailInvalid") || "Email invalid" }),
      password: z.string().min(6, { message: t("validation.passwordMin") || "Min 6 chars" }),
      confirmPassword: z.string(),
    }).refine((data) => data.password === data.confirmPassword, {
      message: t("validation.passwordsMatch") || "Mismatch",
      path: ["confirmPassword"],
    });

    return { s1, s2, s3 };
  }, [t, autoApprove]);

  type FormData = z.infer<typeof schemas.s1> & z.infer<typeof schemas.s2> & z.infer<typeof schemas.s3>;

  const [accumulatedData, setAccumulatedData] = useState<Partial<FormData>>({});

  const form1 = useForm({ resolver: zodResolver(schemas.s1) });
  const form2 = useForm({ 
    resolver: zodResolver(schemas.s2),
    defaultValues: { governorate: "", city: "", parentPhone: "" }
  });
  const form3 = useForm({ resolver: zodResolver(schemas.s3) });

  // Load saved state on mount
  useEffect(() => {
    const savedData = localStorage.getItem("manasa_register_data");
    const savedStep = localStorage.getItem("manasa_register_step");
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData);
        setAccumulatedData(parsed);
        if (parsed.fullName) form1.setValue("fullName", parsed.fullName);
        if (parsed.phone) form1.setValue("phone", parsed.phone);
        if (parsed.gradeLevel) form1.setValue("gradeLevel", parsed.gradeLevel);
        
        if (parsed.governorate) form2.setValue("governorate", parsed.governorate);
        if (parsed.city) form2.setValue("city", parsed.city);
        if (parsed.parentPhone) form2.setValue("parentPhone", parsed.parentPhone);

        if (parsed.email) form3.setValue("email", parsed.email);
      } catch (e) {}
    }
    if (savedStep) {
      setStep(parseInt(savedStep));
    }
  }, [form1, form2, form3]);

  // Save state on change
  useEffect(() => {
    localStorage.setItem("manasa_register_step", step.toString());
  }, [step]);

  useEffect(() => {
    if (Object.keys(accumulatedData).length > 0) {
      // Don't stringify FileLists
      const safeData = { ...accumulatedData };
      delete safeData.idDocument;
      localStorage.setItem("manasa_register_data", JSON.stringify(safeData));
    }
  }, [accumulatedData]);

  const onStep1Next = async (data: any) => {
    setIsLoading(true);
    try {
      const formattedPhone = `+2${data.phone}`;
      const { data: existing, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('phone', formattedPhone)
        .maybeSingle();
      
      if (existing) {
        toast.error("رقم الهاتف هذا مسجل مسبقاً، يرجى استخدام رقم آخر أو تسجيل الدخول.");
        return;
      }
      
      setAccumulatedData(prev => ({ ...prev, ...data }));
      setStep(2);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const onStep2Next = async (data: any) => {
    setIsLoading(true);
    try {
      const formattedParentPhone = `+2${data.parentPhone}`;
      const { data: existing, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('parent_phone', formattedParentPhone)
        .maybeSingle();
      
      if (existing) {
        toast.error("رقم ولي الأمر هذا مسجل مسبقاً، يرجى التأكد من الرقم.");
        return;
      }
      
      setAccumulatedData(prev => ({ ...prev, ...data }));
      setStep(3);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const onFinalSubmit = async (step3Data: any) => {
    const finalData = { ...accumulatedData, ...step3Data } as FormData;
    setIsLoading(true);
    let idDocumentUrl = null;

    try {
      if (finalData.idDocument && finalData.idDocument[0]) {
        const file = finalData.idDocument[0];
        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('id-documents')
          .upload(`public/${fileName}`, file);

        if (uploadError) throw new Error("فشل في رفع صورة الهوية");
        
        const { data: { publicUrl } } = supabase.storage.from('id-documents').getPublicUrl(`public/${fileName}`);
        idDocumentUrl = publicUrl;
      }

      const formattedPhone = `+2${finalData.phone}`;

      const { data: authData, error } = await supabase.auth.signUp({
        email: finalData.email,
        password: finalData.password,
        options: {
          data: {
            full_name: finalData.fullName,
            phone: formattedPhone,
            email: finalData.email,
            grade_level: finalData.gradeLevel,
            governorate: finalData.governorate,
            city: finalData.city,
            parent_phone: `+2${finalData.parentPhone}`,
            id_document_url: idDocumentUrl,
            approval_status: autoApprove ? 'approved' : 'pending',
            role: 'student'
          }
        }
      });

      if (error) throw error;
      
      if (authData?.user) {
        // 1. Force update profile to ensure correct role and status
        await supabase
          .from('profiles')
          .update({ 
            role: 'student',
            approval_status: autoApprove ? 'approved' : 'pending'
          })
          .eq('id', authData.user.id);

        // 2. ── SINGLE-SESSION: register the first session token for this account ──
        try {
          await fetch("/api/auth/session", { method: "POST" });
        } catch (sessionErr) {
          console.error("[Register] Failed to register session token:", sessionErr);
        }
      }
      
      if (!autoApprove) {
        toast.success("تم التقديم بنجاح! حسابك قيد المراجعة الآن من قبل إدارة الأكاديمية.");
        router.push("/pending-approval");
      } else {
        toast.success("تم إنشاء الحساب بنجاح! استعد للدرجة النهائية مع  الأختبارات المتقدمه.");
        router.push("/dashboard");
      }

      // Clear local storage logic successfully
      localStorage.removeItem("manasa_register_data");
      localStorage.removeItem("manasa_register_step");

    } catch (error: any) {
      toast.error(error.message || "حدث خطأ أثناء التسجيل");
    } finally {
      setIsLoading(false);
    }
  };

  const fileInputVal = form2.watch('idDocument');
  const selectedGov = form2.watch('governorate');
  
  const steps = [
     { number: 1, title: 'البيانات الشخصية' },
     { number: 2, title: 'بيانات التواصل' },
     { number: 3, title: 'تعيين الحساب' }
  ];

  return (
    <div className="w-full">
      <PaymentPolicies 
        isOpen={showPolicies} 
        onClose={() => setShowPolicies(false)} 
        type="account" 
      />
      <div className="text-center mb-6 sm:mb-8 space-y-2 flex flex-col items-center">
          <Image 
            src="/logo.png" 
            alt="منصة عيون الصقر" 
            width={80} 
            height={80} 
            className="mb-2 object-contain"
          />
          <h1 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">انضم إلينا الآن 🚀</h1>
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 font-medium">خطوات بسيطة تفصلك عن أقوى تجربة تعليمية مع مستر مسعود شوقي</p>
      </div>

      <div className="flex justify-between items-center mb-8 sm:mb-10 relative px-4">
         <div className="absolute left-8 right-8 top-1/2 -translate-y-1/2 h-1 bg-slate-100 dark:bg-slate-800 rounded-full z-0 overflow-hidden">
            <div 
               className="h-full bg-primary transition-all duration-500 ease-in-out" 
               style={{ width: `${((step - 1) / (steps.length - 1)) * 100}%` }}
             />
         </div>
         {steps.map(s => (
            <div key={s.number} className="relative z-10 flex flex-col items-center gap-2">
               <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all duration-300 ${
                  step >= s.number 
                     ? 'bg-primary text-white shadow-xl shadow-primary' 
                     : 'bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 text-slate-400'
               }`}>
                  {step > s.number ? <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 opacity-80" /> : s.number}
               </div>
                <span className={`text-[10px] sm:text-xs font-black absolute -bottom-6 whitespace-nowrap hidden sm:block ${step >= s.number ? 'text-primary opacity-90' : 'text-slate-400'}`}>
                  {s.title}
               </span>
            </div>
         ))}
      </div>

      <div className="relative overflow-hidden min-h-[400px]">
         <AnimatePresence mode="wait">
         {step === 1 && (
            <form method="POST" key="step1" onSubmit={form1.handleSubmit(onStep1Next)} className="space-y-6 w-full">
            <div className="space-y-4 sm:space-y-5">
               <div className="space-y-2 relative group">
                  <Label className="text-slate-700 font-bold ml-1">الاسم بالكامل</Label>
                  <div className="relative flex items-center">
                      <div className="absolute right-4 text-slate-400 group-focus-within:text-primary transition-colors"><User className="w-5 h-5" /></div>
                      <Input {...form1.register("fullName")} placeholder="مثال: مسعود محمود إبراهيم" className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full" />
                  </div>
                  {form1.formState.errors.fullName && <p className="text-sm font-bold text-rose-500 mt-1">{String(form1.formState.errors.fullName.message)}</p>}
               </div>
               
               <div className="space-y-2 relative group">
                  <Label className="text-slate-700 font-bold ml-1">رقم الهاتف</Label>
                  <div className="relative flex items-center">
                      <div className="absolute right-4 text-slate-400 group-focus-within:text-primary transition-colors"><Phone className="w-5 h-5" /></div>
                      <Input {...form1.register("phone")} placeholder="01XXXXXXXXX" type="tel" dir="ltr" className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full" />
                  </div>
                  {form1.formState.errors.phone && <p className="text-sm font-bold text-rose-500 mt-1">{String(form1.formState.errors.phone.message)}</p>}
               </div>

               <div className="space-y-2 relative group">
                  <Label className="text-slate-700 font-bold ml-1">الصف الدراسي</Label>
                  <div className="relative flex items-center">
                      <div className="absolute right-4 text-slate-400 group-focus-within:text-primary z-10 transition-colors"><GraduationCap className="w-5 h-5" /></div>
                      <select {...form1.register("gradeLevel")} className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full appearance-none outline-none cursor-pointer text-base sm:text-lg">
                        <option value="">اختر الصف الدراسي...</option>
                        <option value="الأول الثانوي">الأول الثانوي</option>
                        <option value="الثاني الثانوي">الثاني الثانوي</option>
                        <option value="الثالث الثانوي">الثالث الثانوي</option>
                     </select>
                  </div>
                  {form1.formState.errors.gradeLevel && <p className="text-sm font-bold text-rose-500 mt-1">{String(form1.formState.errors.gradeLevel.message)}</p>}
               </div>
            </div>

            <Button type="submit" className="w-full h-14 text-lg font-black bg-primary hover:opacity-90 text-white shadow-xl shadow-primary/30 rounded-2xl group transition-all duration-300">
               الخطوة التالية
            </Button>
            </form>
         )}

         {step === 2 && (
            <form method="POST" key="step2" onSubmit={form2.handleSubmit(onStep2Next)} className="space-y-6 w-full">
            <div className="space-y-4 sm:space-y-5">
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2 relative group">
                     <Label className="text-slate-700 font-bold ml-1">المحافظة</Label>
                     <div className="relative flex items-center">
                        <div className="absolute right-4 text-slate-400 group-focus-within:text-primary transition-colors z-10"><MapPin className="w-5 h-5" /></div>
                        <select 
                           {...form2.register("governorate")} 
                           className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full appearance-none cursor-pointer"
                        >
                           <option value="">اختر...</option>
                           {Object.keys(EGYPT_GOVERNORATES).map(gov => (
                              <option key={gov} value={gov}>{gov}</option>
                           ))}
                        </select>
                     </div>
                     {form2.formState.errors.governorate && <p className="text-sm font-bold text-rose-500 mt-1">المحافظة مطلوبة</p>}
                  </div>

                  <div className={`space-y-2 relative group transition-all ${!selectedGov ? "opacity-50 pointer-events-none" : "opacity-100"}`}>
                     <Label className="text-slate-700 font-bold ml-1">المركز/المدينة</Label>
                     <div className="relative flex items-center">
                        <div className="absolute right-4 text-slate-400 group-focus-within:text-primary transition-colors z-10"><MapPin className="w-5 h-5" /></div>
                        <select 
                           {...form2.register("city")} 
                           className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full appearance-none cursor-pointer"
                        >
                           <option value="">اختر...</option>
                           {selectedGov && EGYPT_GOVERNORATES[selectedGov].map(city => (
                              <option key={city} value={city}>{city}</option>
                           ))}
                        </select>
                     </div>
                     {form2.formState.errors.city && <p className="text-sm font-bold text-rose-500 mt-1">المركز مطلوب</p>}
                  </div>
               </div>
               
               <div className="space-y-2 relative group">
                  <Label className="text-slate-700 font-bold ml-1">رقم هاتف ولي الأمر</Label>
                  <div className="relative flex items-center">
                     <div className="absolute right-4 text-slate-400 group-focus-within:text-primary transition-colors"><Phone className="w-5 h-5" /></div>
                      <Input {...form2.register("parentPhone")} placeholder="01XXXXXXXXX" type="tel" dir="ltr" className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full" />
                  </div>
                  {form2.formState.errors.parentPhone && <p className="text-sm font-bold text-rose-500 mt-1">{String(form2.formState.errors.parentPhone.message)}</p>}
               </div>

               {!autoApprove && (
                 <div className="space-y-2">
                    <Label className="text-slate-700 font-bold ml-1">صورة إثبات المأهل (كارنيه مدرسي أو بطاقة)</Label>
                    <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-primary hover:bg-primary/10 transition-colors bg-slate-50 dark:bg-slate-800 rounded-2xl p-6 text-center cursor-pointer relative overflow-hidden group">
                       {fileInputVal && fileInputVal.length > 0 ? (
                          <div className="flex flex-col items-center gap-2">
                             <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                             <span className="font-bold text-emerald-700">{fileInputVal[0].name}</span>
                          </div>
                       ) : (
                          <div className="flex flex-col items-center gap-2">
                             <UploadCloud className="mx-auto h-10 w-10 text-slate-400 group-hover:text-primary transition-colors" />
                             <div className="text-sm text-slate-600 font-bold">
                                 <span>اضغط هنا لرفع الصورة</span>
                             </div>
                             <p className="text-xs text-slate-500">PNG, JPG, PDF الحجم الأقصى 5MB</p>
                          </div>
                       )}
                       <Input
                          type="file"
                          accept="image/jpeg, image/png, application/pdf"
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          {...form2.register("idDocument")}
                       />
                    </div>
                    {form2.formState.errors.idDocument && <p className="text-sm font-bold text-rose-500 mt-1">{String(form2.formState.errors.idDocument?.message)}</p>}
                 </div>
               )}
            </div>

            <div className="flex gap-4">
               <Button type="button" variant="outline" onClick={() => setStep(1)} className="w-1/3 h-14 font-bold rounded-2xl text-slate-600 border-slate-300">السابق</Button>
                <Button type="submit" className="flex-1 h-14 text-lg font-black bg-primary hover:opacity-90 text-white shadow-xl shadow-primary/30 rounded-2xl group transition-all duration-300">
                   الخطوة التالية
                </Button>
            </div>
            </form>
         )}

         {step === 3 && (
            <form method="POST" key="step3" onSubmit={form3.handleSubmit(onFinalSubmit)} className="space-y-6 w-full">
            <div className="space-y-5">
               <div className="space-y-2 relative group">
                  <Label className="text-slate-700 font-bold ml-1">البريد الإلكتروني</Label>
                  <div className="relative flex items-center">
                      <div className="absolute right-4 text-slate-400 group-focus-within:text-primary transition-colors"><Mail className="w-5 h-5" /></div>
                      <Input disabled={isLoading} {...form3.register("email")} type="email" placeholder="name@example.com" dir="ltr" className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full" />
                  </div>
                  {form3.formState.errors.email && <p className="text-sm font-bold text-rose-500 mt-1">{String(form3.formState.errors.email.message)}</p>}
               </div>
               
               <div className="space-y-2 relative group">
                  <Label className="text-slate-700 font-bold ml-1">كلمة المرور</Label>
                  <div className="relative flex items-center">
                     <div className="absolute right-4 text-slate-400 group-focus-within:text-primary transition-colors"><Lock className="w-5 h-5" /></div>
                      <Input disabled={isLoading} {...form3.register("password")} type="password" placeholder="••••••••" dir="ltr" className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full" />
                  </div>
                  {form3.formState.errors.password && <p className="text-sm font-bold text-rose-500 mt-1">{String(form3.formState.errors.password.message)}</p>}
               </div>

               <div className="space-y-2 relative group">
                  <Label className="text-slate-700 font-bold ml-1">تأكيد كلمة المرور</Label>
                  <div className="relative flex items-center">
                     <div className="absolute right-4 text-slate-400 group-focus-within:text-primary transition-colors"><Lock className="w-5 h-5" /></div>
                      <Input disabled={isLoading} {...form3.register("confirmPassword")} type="password" placeholder="••••••••" dir="ltr" className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-800 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl shadow-sm focus:ring-2 focus:ring-primary focus:border-primary w-full" />
                  </div>
                  {form3.formState.errors.confirmPassword && <p className="text-sm font-bold text-rose-500 mt-1">{String(form3.formState.errors.confirmPassword.message)}</p>}
               </div>

               <div className="pt-2">
                  <label 
                    className={cn(
                      "flex items-start gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer group",
                      agreedToPolicies ? "border-primary bg-primary/20" : "border-slate-100 dark:border-slate-800 hover:border-primary"
                    )}
                  >
                     <div className="pt-0.5">
                        <div className={cn(
                           "w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all",
                           agreedToPolicies ? "bg-primary border-primary" : "border-slate-300 dark:border-slate-700"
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
                     <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 leading-relaxed text-right">
                        أوافق على <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowPolicies(true); }} className="text-primary underline decoration-dotted underline-offset-4 hover:opacity-80">سياسة الخصوصية وقوانين المنصة</button> وأتعهد بالالتزام بها.
                     </p>
                  </label>
               </div>
            </div>

            <div className="flex gap-4">
               <Button disabled={isLoading} type="button" variant="outline" onClick={() => setStep(2)} className="w-1/3 h-14 font-bold rounded-2xl text-slate-600 border-slate-300">السابق</Button>
               <Button disabled={isLoading || !agreedToPolicies} type="submit" className="flex-1 h-14 text-lg font-black bg-primary hover:opacity-90 text-white shadow-xl shadow-primary/30 rounded-2xl group transition-all duration-300">
                  {isLoading ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : (
                     <>
                         إنشاء الحساب
                        <CheckCircle2 className="w-6 h-6 ml-2" />
                     </>
                  )}
               </Button>
            </div>
            </form>
         )}
         </AnimatePresence>
      </div>
      
      <p className="mt-8 text-center text-slate-500 font-medium pb-4">
         لديك حساب بالفعل؟{" "}
          <button onClick={() => router.push("/login")} className="text-primary font-black hover:underline underline-offset-4">
            تسجيل الدخول
         </button>
      </p>
    </div>
  );
}
