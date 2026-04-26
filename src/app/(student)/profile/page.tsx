"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { motion, AnimatePresence } from "framer-motion";
import {
   User,
   ShieldCheck,
   Save,
   Lock,
   Eye,
   EyeOff,
   AlertCircle,
   CreditCard,
   History,
   Award,
   BookOpen,
   CheckCircle2,
   Zap,
   Star,
   Trophy,
   Loader2,
   ChevronRight,
   Target,
   Clock,
   Download,
   Search,
   Wallet,
   Smartphone,
   ChevronLeft,
   Sparkles,
   Layout,
   ArrowRight,
   X,
   Bell,
   CreditCard as CardIcon,
   Receipt,
   ArrowUpRight,
   ArrowDownLeft,
   CircleCheck,
   CircleAlert,
   Camera
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { ImageUpload } from "@/components/shared/ImageUpload";

type TabType = 'general' | 'learning' | 'billing' | 'achievements' | 'notifications';

const notificationPresentationMap: Record<string, { icon: any; color: string }> = {
   announcement: { icon: Bell, color: "text-amber-500 bg-amber-50" },
   payment_confirmed: { icon: CircleCheck, color: "text-emerald-500 bg-emerald-50" },
   payment_failed: { icon: CircleAlert, color: "text-rose-500 bg-rose-50" },
   study_reminder: { icon: Sparkles, color: "text-indigo-500 bg-indigo-50" },
   support_reply: { icon: Bell, color: "text-blue-500 bg-blue-50" },
};

export default function ProfilePage() {
   const { profile, setAuth, user, refreshProfile } = useAuth();
   const supabase = createClient();
   const [activeTab, setActiveTab] = useState<TabType>('general');
   const [isLoading, setIsLoading] = useState(false);
   const [isDataLoading, setIsDataLoading] = useState(true);
   const [showPassword, setShowPassword] = useState(false);
   const [expandedPaymentId, setExpandedPaymentId] = useState<string | null>(null);
   const [trackingCode, setTrackingCode] = useState("");
   const [authUser, setAuthUser] = useState<any>(null);
   const [isTracking, setIsTracking] = useState(false);
   const [trackedPayment, setTrackedPayment] = useState<any>(null);
   const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

   const [enrollments, setEnrollments] = useState<any[]>([]);
   const [payments, setPayments] = useState<any[]>([]);
   const [walletTransactions, setWalletTransactions] = useState<any[]>([]);
   const [certificates, setCertificates] = useState<any[]>([]);
   const [notifications, setNotifications] = useState<any[]>([]);

   const [formData, setFormData] = useState({
      fullName: profile?.full_name || "",
      parentPhone: profile?.parent_phone || "",
      gradeLevel: profile?.grade_level || "",
      governorate: profile?.governorate || "",
      avatarUrl: profile?.avatar_url || "",
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
   });

   useEffect(() => {
      if (profile) {
         setFormData({
            fullName: profile.full_name || "",
            parentPhone: profile.parent_phone || "",
            gradeLevel: profile.grade_level || "",
            governorate: profile.governorate || "",
            avatarUrl: profile.avatar_url || "",
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
         });
         fetchExtendedData();

         // Fetch full Auth User to get email
         supabase.auth.getUser().then(({ data: { user: supabaseUser } }: any) => {
            if (supabaseUser) setAuthUser(supabaseUser);
         });

         // Real-time subscriptions for profile related data
         const channel = supabase
            .channel(`profile-data-${profile.id}`)
            .on(
               'postgres_changes',
               { event: '*', schema: 'public', table: 'enrollments', filter: `student_id=eq.${profile.id}` },
               () => fetchExtendedData()
            )
            .on(
               'postgres_changes',
               { event: '*', schema: 'public', table: 'payments', filter: `user_id=eq.${profile.id}` },
               () => fetchExtendedData()
            )
            .on(
               'postgres_changes',
               { event: '*', schema: 'public', table: 'wallet_transactions', filter: `user_id=eq.${profile.id}` },
               () => fetchExtendedData()
            )
            .on(
               'postgres_changes',
               { event: '*', schema: 'public', table: 'certificates', filter: `student_id=eq.${profile.id}` },
               () => fetchExtendedData()
            )
            .subscribe();

         return () => {
            supabase.removeChannel(channel);
         };
      }
   }, [profile?.id, supabase]);

   const fetchExtendedData = async () => {
      if (!profile) return;
      // Don't show skeleton for background updates if we already have data
      if (enrollments.length === 0) setIsDataLoading(true);
      try {
         const { data: enrollData } = await supabase
            .from('enrollments')
            .select('id, course_id, enrolled_at, progress_percent, course:courses(title, thumbnail_url, subject)')
            .eq('student_id', profile.id)
            .order('enrolled_at', { ascending: false });

         const { data: payData } = await supabase
            .from('payments')
            .select('*')
            .eq('user_id', profile.id)
            .order('created_at', { ascending: false });

         const { data: walletData } = await supabase
            .from('wallet_transactions')
            .select('id, amount, type, description, created_at')
            .eq('user_id', profile.id)
            .order('created_at', { ascending: false });

         const { data: certData } = await supabase
            .from('certificates')
            .select('id, issued_at, course:courses(title)')
            .eq('student_id', profile.id);

         const { data: directNotifications } = await supabase
            .from('notifications')
            .select('id, type, title_ar, body_ar, action_url, created_at, metadata')
            .eq('user_id', profile.id)
            .order('created_at', { ascending: false })
            .limit(20);

         const { data: announcementNotifications } = await supabase
            .from('notifications')
            .select('id, type, title_ar, body_ar, action_url, created_at, metadata')
            .is('user_id', null)
            .eq('type', 'announcement')
            .order('created_at', { ascending: false })
            .limit(20);

         setEnrollments(enrollData || []);
         setPayments(payData || []);
         setWalletTransactions(walletData || []);
         setCertificates(certData || []);

         const visibleAnnouncements = (announcementNotifications || []).filter((item: any) => {
            const gradeTarget = item.metadata?.grade_level;
            return !gradeTarget || gradeTarget === profile.grade_level;
         });

         const realNotifications = [...(directNotifications || []), ...visibleAnnouncements].map((item: any) => {
            const presentation = notificationPresentationMap[item.type] || {
               icon: Bell,
               color: 'text-slate-500 bg-slate-100',
            };

            return {
               id: item.id,
               type: item.type,
               title: item.title_ar,
               body: item.body_ar || 'بدون تفاصيل إضافية',
               date: item.created_at,
               icon: presentation.icon,
               color: presentation.color,
               actionUrl: item.action_url || null,
            };
         });

         const derivedNotifications = [
            ...(payData?.filter((p: any) => p.status === 'paid').map((p: any, i: number) => ({
               id: `pay-${i}`,
               type: 'payment_confirmed',
               title: 'تم تأكيد الدفع',
               body: `تم تأكيد عملية الدفع بمبلغ ${p.amount_egp} جنيه بنجاح.`,
               date: p.created_at,
               icon: CircleCheck,
               color: 'text-emerald-500 bg-emerald-50',
               actionUrl: null,
            })) || []),
            ...(enrollData?.map((e: any, i: number) => ({
               id: `enroll-${i}`,
               type: 'study_reminder',
               title: 'اشتراك جديد',
               body: `تم اشتراكك بنجاح في دورة ${e.course?.title}.`,
               date: e.enrolled_at,
               icon: BookOpen,
               color: 'text-blue-500 bg-blue-50',
               actionUrl: e.course_id ? `/courses/${e.course_id}` : null,
            })) || []),
         ];

         const mergedNotifications = [...realNotifications, ...derivedNotifications]
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
            .filter((item, index, array) => array.findIndex((candidate) => candidate.id === item.id) === index);

         setNotifications(mergedNotifications);

      } catch (err) {
         console.error("Error fetching profile data:", err);
      } finally {
         setIsDataLoading(false);
      }
   };

    const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
       const file = event.target.files?.[0];
       if (!file) return;

       if (!file.type.startsWith("image/")) {
          toast.error("يرجى اختيار ملف صورة صالح");
          return;
       }

       setIsUploadingAvatar(true);
       try {
          const fileExt = file.name.split(".").pop();
          const fileName = `${profile?.id}-${Date.now()}.${fileExt}`;
          const filePath = `avatars/${fileName}`;

          const { error: uploadError } = await supabase.storage
             .from('avatars')
             .upload(filePath, file);

          if (uploadError) {
             // If bucket doesn't exist, try payment_proofs as fallback
             if (uploadError.message.includes('bucket not found')) {
                const { error: fallbackError } = await supabase.storage
                   .from('payment_proofs')
                   .upload(filePath, file);
                
                if (fallbackError) throw fallbackError;
                
                const { data: { publicUrl } } = supabase.storage
                   .from('payment_proofs')
                   .getPublicUrl(filePath);
                
                setFormData(prev => ({ ...prev, avatarUrl: publicUrl }));
                // Update profile immediately in DB
                await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', profile?.id);
             } else {
                throw uploadError;
             }
          } else {
             const { data: { publicUrl } } = supabase.storage
                .from('avatars')
                .getPublicUrl(filePath);
             
             setFormData(prev => ({ ...prev, avatarUrl: publicUrl }));
             // Update profile immediately in DB
             await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', profile?.id);
          }

          toast.success("تم تحديث صورة الملف الشخصي");
          if (profile?.id) await refreshProfile(profile.id);
       } catch (error: any) {
          toast.error("فشل رفع الصورة: " + error.message);
       } finally {
          setIsUploadingAvatar(false);
       }
    };

   const handleTrackCode = async () => {
      if (!trackingCode.trim()) return toast.error("يرجى إدخال كود التتبع");
      setIsTracking(true);
      setTrackedPayment(null);
      try {
         const cleanId = trackingCode.replace('#', '').trim();
         const { data, error } = await supabase
            .from('payments')
            .select('*')
            .or(`id.eq.${cleanId.length === 36 ? cleanId : '00000000-0000-0000-0000-000000000000'},tracking_number.eq.${cleanId}`)
            .maybeSingle();

         if (error) throw error;
         if (!data) return toast.error("كود غير صحيح أو طلب غير موجود");

         setTrackedPayment(data);
         setExpandedPaymentId(data.id);
         toast.success("تم العثور على الطلب");
      } catch (error: any) {
         toast.error("حدث خطأ أثناء البحث");
      } finally {
         setIsTracking(false);
      }
   };

   const handleUpdate = async () => {
      setIsLoading(true);
      try {
         const updates = {
            full_name: formData.fullName,
            parent_phone: formData.parentPhone,
            grade_level: formData.gradeLevel,
            governorate: formData.governorate,
            avatar_url: formData.avatarUrl,
            updated_at: new Date().toISOString(),
         };

         // 1. Update Profile Info
         const { error } = await supabase.from('profiles').update(updates).eq('id', profile?.id);
         if (error) throw error;

         // 2. Handle Password Change if requested
         if (formData.newPassword) {
            if (!formData.currentPassword) {
               toast.error("يرجى إدخال كلمة المرور الحالية لتغيير كلمة المرور");
               setIsLoading(false);
               return;
            }
            if (formData.newPassword !== formData.confirmPassword) {
               toast.error("كلمة المرور الجديدة غير متطابقة");
               setIsLoading(false);
               return;
            }

            // Re-authenticate to verify current password
            const { error: authError } = await supabase.auth.signInWithPassword({
               email: authUser?.email || "",
               password: formData.currentPassword
            });

            if (authError) {
               toast.error("كلمة المرور الحالية غير صحيحة");
               setIsLoading(false);
               return;
            }

            const { error: passError } = await supabase.auth.updateUser({ password: formData.newPassword });
            if (passError) throw passError;
            toast.success("تم تحديث كلمة المرور بنجاح");
         }

         toast.success("تم التحديث بنجاح");
         setAuth(user, { ...profile, ...updates } as any);
         
         // Clear password fields
         setFormData(prev => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
      } catch (error: any) {
         toast.error(error.message || "حدث خطأ");
      } finally {
         setIsLoading(false);
      }
   };

   return (
      <div className="w-full px-2 md:px-6 space-y-6 pb-20 rtl animate-in fade-in duration-500" dir="rtl">

         {/* 🚀 Premium Header - Ultra Compact */}
         <div className="relative p-4 md:p-8 bg-white dark:bg-slate-900 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 shadow-xl shadow-[var(--primary)]/5 overflow-hidden group">
            <div className="absolute top-0 right-0 w-[40rem] h-[40rem] bg-[var(--primary)]/5 rounded-full blur-[150px] -mr-[20rem] -mt-[20rem] transition-transform duration-1000 group-hover:scale-110 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/5 rounded-full blur-[100px] -ml-20 -mb-20 pointer-events-none" />

            <div className="relative flex flex-col lg:flex-row items-center gap-6 lg:gap-12">
               <div className="relative group/avatar shrink-0">
                   <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.8, type: "spring" }} className="relative z-10 group/avatar-container">
                      <div className="w-32 md:w-44 h-32 md:h-44 shadow-2xl rounded-[2rem] border-8 border-white dark:border-slate-800 relative z-10 overflow-hidden bg-slate-100 flex items-center justify-center">
                         {formData.avatarUrl ? (
                            <Image
                               src={formData.avatarUrl}
                               width={200}
                               height={200}
                               alt="Profile"
                               className="w-full h-full object-cover"
                            />
                         ) : (
                            <div className="flex flex-col items-center justify-center text-slate-300">
                               <User className="w-16 h-16 md:w-20 md:h-20" />
                            </div>
                         )}

                         {/* Upload Overlay */}
                         <label className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center opacity-0 group-hover/avatar-container:opacity-100 transition-opacity cursor-pointer z-20">
                            {isUploadingAvatar ? (
                               <Loader2 className="w-8 h-8 text-white animate-spin" />
                            ) : (
                               <>
                                  <Camera className="w-8 h-8 text-white mb-2" />
                                  <span className="text-white text-[10px] font-black">تغيير الصورة</span>
                               </>
                            )}
                            <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={isUploadingAvatar} />
                         </label>
                      </div>
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 30, repeat: Infinity, ease: "linear" }} className="absolute -inset-4 border-2 border-dashed border-[var(--primary)]/30 rounded-[2.5rem] -z-0" />
                      <div className="absolute -bottom-2 -right-2 bg-amber-500 text-white p-2.5 rounded-xl shadow-2xl border-4 border-white dark:border-slate-900 z-20">
                         <Trophy className="w-4 h-4" />
                      </div>
                   </motion.div>
               </div>

               <div className="flex-1 text-center lg:text-right space-y-2">
                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 mb-2">
                     <span className="px-3 py-1 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] text-[9px] font-black uppercase tracking-[0.2em] border border-[var(--primary-glow)]">
                        <Zap className="w-2.5 h-2.5 inline mr-1 animate-pulse" /> الملف الشخصي الملكي
                     </span>
                     <span className="px-3 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 text-[9px] font-black uppercase tracking-[0.1em] border border-emerald-500/20">
                        {profile?.approval_status === 'active' ? 'حساب موثق' : 'قيد المراجعة'}
                     </span>
                  </div>
                  <h1 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tighter leading-tight">
                     {profile?.full_name || "بطلنا القادم"}
                  </h1>
                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 mt-4">
                     <div className="flex items-center gap-2 text-slate-400 font-bold text-sm">
                        <Target className="w-4 h-4 text-[var(--primary)]" />
                        <span>{profile?.grade_level || "لم يتم تحديد المستوى"}</span>
                     </div>
                     <div className="flex items-center gap-2 text-slate-400 font-bold text-sm">
                        <Smartphone className="w-4 h-4 text-[var(--primary)]" />
                        <span>{profile?.phone || "بدون رقم مثبت"}</span>
                     </div>
                  </div>
               </div>

               <div className="grid grid-cols-2 gap-2 w-full lg:w-56 shrink-0">
                  {[
                     { label: "رصيد النقاط", val: profile?.points || 0, icon: Star, color: "amber" },
                     { label: "الكورسات", val: enrollments.length, icon: BookOpen, color: "indigo" },
                     { label: "الشهادات", val: certificates.length, icon: Receipt, color: "emerald" },
                  ].map((item, idx) => (
                     <div key={idx} className="bg-slate-50 dark:bg-slate-800/50 p-2.5 rounded-[1rem] text-center border border-white dark:border-slate-800 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5 group/item">
                        <div className={cn("w-7 h-7 rounded-lg flex items-center justify-center mx-auto mb-1 group-hover/item:scale-110 transition-transform",
                           item.color === 'amber' ? "bg-amber-50 text-amber-500" :
                              item.color === 'indigo' ? "bg-[var(--primary-soft)] text-[var(--primary)]" :
                                 item.color === 'rose' ? "bg-rose-50 text-rose-500" : "bg-emerald-50 text-emerald-500"
                        )}>
                           <item.icon className="w-3.5 h-3.5" />
                        </div>
                        <p className="text-[7px] font-black text-slate-400 uppercase tracking-widest">{item.label}</p>
                        <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">{item.val}</p>
                     </div>
                  ))}
               </div>
            </div>
         </div>

         <div className="flex p-1 bg-white/70 dark:bg-slate-900/70 backdrop-blur-3xl rounded-[1.2rem] border border-white/20 dark:border-slate-800 shadow-xl gap-1 overflow-x-auto no-scrollbar sticky top-4 z-40 w-full lg:w-max mx-auto ring-1 ring-black/5">
            {[
               { id: 'general', label: 'البيانات الأساسية', icon: User },
               { id: 'learning', label: 'مساري الدراسي', icon: Target },
               { id: 'billing', label: 'المحفظة والفواتير', icon: Wallet },
               { id: 'notifications', label: 'التنبيهات', icon: Bell },
            ].map((tab) => (
               <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as TabType)}
                  className={cn(
                     "flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[0.8rem] font-black text-[10px] transition-all duration-500 whitespace-nowrap relative group",
                     activeTab === tab.id
                        ? "bg-[#2D1F7B] text-white shadow-lg shadow-[#2D1F7B]/30"
                        : "text-slate-500 hover:text-[#2D1F7B] hover:bg-[#2D1F7B]/5 dark:hover:bg-slate-800"
                  )}
               >
                  <tab.icon className={cn("w-3.5 h-3.5 transition-transform group-hover:scale-110", activeTab === tab.id && "animate-pulse")} />
                  {tab.label}
                  {tab.id === 'notifications' && notifications.length > 0 && (
                     <span className="absolute top-2 right-4 w-2 h-2 rounded-full bg-rose-500 border-2 border-white dark:border-slate-900 animate-bounce" />
                  )}
               </button>
            ))}
         </div>

         <AnimatePresence mode="wait">
            <motion.div key={activeTab} initial={{ opacity: 0, scale: 0.98, y: 30 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.6, type: "spring", bounce: 0.35 }}>

               {activeTab === 'general' && (
                  <div className="grid lg:grid-cols-12 gap-6">
                     <div className="lg:col-span-8 bg-white dark:bg-slate-900 p-6 md:p-10 rounded-[1.5rem] border border-slate-100 dark:border-slate-800 shadow-xl shadow-slate-200/20 space-y-8">
                        <div className="space-y-1">
                           <h2 className="text-xl font-black text-slate-900 dark:text-white tracking-tighter flex items-center gap-3">إعدادات الهوية <Sparkles className="w-5 h-5 text-amber-500" /></h2>
                           <p className="text-slate-400 font-bold text-xs">تحكم في ظهورك الشخصي وتأمين حسابك الملكي.</p>
                        </div>
                         <div className="grid md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                               <Label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mr-1">البريد الإلكتروني (لا يمكن تعديله)</Label>
                               <div className="h-12 rounded-[1rem] bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center px-4 font-bold text-slate-500 text-sm opacity-80 select-none" dir="ltr">
                                  {authUser?.email || "..."}
                               </div>
                            </div>
                            <div className="space-y-2">
                               <Label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mr-1">رقم الهاتف الأساسي (لا يمكن تعديله)</Label>
                               <div className="h-12 rounded-[1rem] bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center px-4 font-bold text-slate-500 text-sm opacity-80 select-none tabular-nums" dir="ltr">
                                  {profile?.phone}
                               </div>
                            </div>
                            <div className="space-y-2">
                               <Label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mr-1">الاسم بالكامل</Label>
                               <Input value={formData.fullName} onChange={(e) => setFormData({ ...formData, fullName: e.target.value })} className="h-12 rounded-[1rem] bg-slate-50 dark:bg-slate-800/50 border-none focus:ring-4 focus:ring-[#2D1F7B]/10 transition-all font-black px-4 text-sm" />
                            </div>
                            <div className="space-y-2">
                               <Label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mr-1">هاتف ولي الأمر</Label>
                               <Input value={formData.parentPhone} onChange={(e) => setFormData({ ...formData, parentPhone: e.target.value })} className="h-12 rounded-[1rem] bg-slate-50 dark:bg-slate-800/50 border-none font-black px-4 text-sm tabular-nums" />
                            </div>
                            <div className="space-y-2">
                               <Label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mr-1">المستوى الدراسي</Label>
                               <div className="relative">
                                  <select value={formData.gradeLevel} onChange={(e) => setFormData({ ...formData, gradeLevel: e.target.value })} className="w-full h-12 rounded-[1rem] bg-slate-50 dark:bg-slate-800/50 border-none px-4 font-black outline-none focus:ring-4 focus:ring-[#2D1F7B]/10 appearance-none text-right text-sm">
                                     <option value="" disabled>اختر المستوى...</option>
                                     <option value="الأول الثانوي">الأول الثانوي</option>
                                     <option value="الثاني الثانوي">الثاني الثانوي</option>
                                     <option value="الثالث الثانوي">الثالث الثانوي</option>
                                  </select>
                                  <ChevronLeft className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 pointer-events-none" />
                               </div>
                            </div>
                            <div />

                            <div className="md:col-span-2 pt-4 border-t border-slate-100 dark:border-slate-800 mt-2">
                               <div className="flex items-center gap-3 mb-6">
                                  <div className="w-10 h-10 rounded-xl bg-[#2D1F7B]/5 flex items-center justify-center text-[#2D1F7B]">
                                     <Lock className="w-5 h-5" />
                                  </div>
                                  <div>
                                     <h3 className="text-sm font-black text-slate-900 dark:text-white">تغيير كلمة المرور</h3>
                                     <p className="text-[10px] text-slate-400 font-bold">اترك الحقول فارغة إذا كنت لا ترغب في التغيير</p>
                                  </div>
                               </div>
                               
                               <div className="grid md:grid-cols-3 gap-4">
                                 <div className="space-y-2">
                                    <Label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mr-1">كلمة المرور الحالية</Label>
                                    <Input type="password" value={formData.currentPassword} onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })} className="h-12 rounded-[1rem] bg-slate-50 dark:bg-slate-800/50 border-none font-black text-sm" />
                                 </div>
                                 <div className="space-y-2">
                                    <Label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mr-1">كلمة المرور الجديدة</Label>
                                    <Input type={showPassword ? "text" : "password"} value={formData.newPassword} onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })} className="h-12 rounded-[1rem] bg-slate-50 dark:bg-slate-800/50 border-none font-black text-sm" />
                                 </div>
                                 <div className="space-y-2">
                                    <Label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mr-1">تأكيد كلمة المرور</Label>
                                    <div className="relative">
                                       <Input type={showPassword ? "text" : "password"} value={formData.confirmPassword} onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })} className="h-12 rounded-[1rem] bg-slate-50 dark:bg-slate-800/50 border-none font-black text-sm" />
                                       <button onClick={() => setShowPassword(!showPassword)} className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 bg-white dark:bg-slate-900 rounded-lg shadow-md text-slate-400 hover:text-[#2D1F7B] transition-colors z-10">
                                          {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                       </button>
                                    </div>
                                 </div>
                               </div>

                               <div className="mt-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/30 flex items-start gap-3">
                                  <AlertCircle className="w-5 h-5 text-amber-500 shrink-0" />
                                  <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200 leading-relaxed">
                                     إذا كنت قد نسيت كلمة المرور الحالية، يرجى التواصل مع الدعم الفني للمساعدة في استعادة حسابك.
                                  </p>
                               </div>
                            </div>
                         </div>
                        <Button onClick={handleUpdate} disabled={isLoading} className="w-full h-12 bg-[#2D1F7B] hover:bg-[#1a124a] rounded-[1rem] font-black text-sm text-white shadow-lg active:scale-[0.98] transition-all">
                           {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>حفظ التغييرات <Save className="ml-2 w-4 h-4" /></>}
                        </Button>
                     </div>
                     <div className="lg:col-span-4 space-y-4">
                        <div className="bg-[#2D1F7B] p-6 rounded-[1.5rem] text-white space-y-6 shadow-xl relative overflow-hidden group">
                           <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10 pointer-events-none" />
                           <div className="flex items-center justify-between relative z-10">
                              <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center border border-white/10 shadow-inner">
                                 <Wallet className="w-4 h-4" />
                              </div>
                              <div className="text-left font-black tracking-widest text-white/50 text-[6px] uppercase">Elite Member</div>
                           </div>
                           <div className="space-y-1 relative z-10">
                              <p className="text-[7px] font-black text-white/40 uppercase tracking-[0.2em]">الرصيد المتاح</p>
                              <h3 className="text-2xl font-black tabular-nums">
                                 {profile?.wallet_balance?.toLocaleString('en-US', { minimumFractionDigits: 2 }) || "0.00"}
                                 <span className="text-[10px] font-bold opacity-30 mr-1.2 uppercase tracking-tighter">egp</span>
                              </h3>
                           </div>
                           <div className="space-y-3 pt-3 border-t border-white/10 relative z-10">
                              <div className="flex justify-between items-center">
                                 <div className="space-y-0.5">
                                    <p className="text-[6px] font-black text-white/30 uppercase tracking-widest">إدارة المشتريات</p>
                                    <p className="text-[8px] font-bold">{payments.filter(p => p.status === 'paid').length} عملية مؤكدة</p>
                                 </div>
                                 <Link href="/wallet" className="w-7 h-7 bg-white/10 hover:bg-[#8b79f9] rounded-lg flex items-center justify-center transition-all group/wallet">
                                    <ArrowRight className="w-3 h-3 rotate-180 group-hover:scale-110 transition-transform" />
                                 </Link>
                              </div>
                           </div>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800/80 p-6 rounded-[1.5rem] space-y-4 border border-white dark:border-slate-800">
                           <h4 className="font-black text-[10px] uppercase tracking-widest text-[#2D1F7B] flex items-center gap-2">
                              <Clock className="w-3 h-3" /> ملخص النشاط
                           </h4>
                           <div className="space-y-2">
                              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 flex items-center justify-between">
                                 <span className="text-[9px] font-bold text-slate-500">بداية الرحلة</span>
                                 <span className="text-[9px] font-black text-slate-900">{new Date(profile?.created_at || "").toLocaleDateString('ar-EG')}</span>
                              </div>
                              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 flex items-center justify-between">
                                 <span className="text-[9px] font-bold text-slate-500">إجمالي المدفوعات</span>
                                 <span className="text-[9px] font-black text-emerald-600 tabular-nums">
                                    {payments.filter(p => p.status === 'paid').reduce((acc, curr) => acc + (curr.amount_egp || 0), 0)} ج.م
                                 </span>
                              </div>
                           </div>
                        </div>
                     </div>
                  </div>
               )}

               {activeTab === 'learning' && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                     {enrollments.length > 0 ? enrollments.map((en, idx) => (
                        <motion.div whileHover={{ y: -4 }} key={en.id} className="bg-white dark:bg-slate-900 rounded-[1.2rem] border border-slate-100 dark:border-slate-800 p-3 flex flex-col gap-3 group shadow-sm hover:shadow-md transition-all">
                           <div className="relative h-28 overflow-hidden rounded-[1rem] shadow-sm">
                              <Image src={en.course?.thumbnail_url || "/placeholder.jpg"} width={400} height={200} alt="Course Thumbnail" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" />
                              <div className="absolute inset-0 bg-gradient-to-t from-[#2D1F7B]/80 via-transparent to-transparent" />
                              <div className="absolute bottom-2 right-2 left-2 flex items-center justify-between">
                                 <span className="px-2 py-0.5 bg-white/20 backdrop-blur-md rounded text-white font-black text-[7px] border border-white/20 uppercase tracking-widest">{en.course?.subject}</span>
                                 <span className="text-white font-black text-xs tabular-nums">%{en.progress_percent || 0}</span>
                              </div>
                           </div>
                           <div className="space-y-2 px-1">
                              <h3 className="font-black text-slate-800 dark:text-white line-clamp-2 text-xs leading-tight h-8">{en.course?.title}</h3>
                              <div className="h-1 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                 <motion.div initial={{ width: 0 }} animate={{ width: `${en.progress_percent || 0}%` }} className="h-full bg-emerald-500 rounded-full" />
                              </div>
                              <Button asChild className="w-full h-9 bg-[#2D1F7B] hover:bg-[#1a124a] text-white rounded-lg font-black text-[10px] transition-all">
                                 <Link href={`/courses/${en.course_id}/learn`}>دخول الكورس</Link>
                              </Button>
                           </div>
                        </motion.div>
                     )) : (
                        <div className="col-span-full py-20 bg-white dark:bg-slate-900 rounded-[2rem] border-4 border-dashed border-slate-100 text-center space-y-4">
                           <BookOpen className="w-10 h-10 text-slate-200 mx-auto" />
                           <h3 className="text-xl font-black">مكتبتك التعليمية تنتظر</h3>
                           <Button asChild className="bg-[#2D1F7B] text-white px-8 h-10 rounded-xl">
                              <Link href="/courses">استكشف الكورسات</Link>
                           </Button>
                        </div>
                     )}
                  </div>
               )}

               {activeTab === 'billing' && (
                  <div className="space-y-8">
                     <div className="bg-gradient-to-br from-[#2D1F7B] to-[#1a124a] p-6 md:p-10 rounded-[2rem] text-white shadow-xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />
                        <div className="relative z-10 grid lg:grid-cols-2 gap-8 items-center">
                           <div className="space-y-4 text-right">
                              <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 rounded-lg border border-white/10 backdrop-blur-md">
                                 <History className="w-3.5 h-3.5 text-indigo-300" />
                                 <h3 className="text-[10px] font-black tracking-widest uppercase">Financial Hub</h3>
                              </div>
                              <h2 className="text-2xl font-black">الشفافية في كل معاملة</h2>
                              <div className="flex gap-3 justify-end pt-2">
                                 <div className="bg-white/10 px-4 py-2 rounded-xl border border-white/5">
                                    <p className="text-[8px] opacity-40">الرصيد</p>
                                    <p className="text-sm font-black">{profile?.wallet_balance?.toLocaleString()} ج.م</p>
                                 </div>
                                 <div className="bg-white/10 px-4 py-2 rounded-xl border border-white/5">
                                    <p className="text-[8px] opacity-40">المشتريات</p>
                                    <p className="text-sm font-black">{payments.filter(p => p.status === 'paid').length}</p>
                                 </div>
                              </div>
                           </div>
                           <div className="bg-white/5 backdrop-blur-xl p-6 rounded-[1.5rem] border border-white/10 space-y-4">
                              <h4 className="text-sm font-black flex items-center gap-2 justify-end"><Search className="w-4 h-4 text-emerald-400" /> تتبع كود تفعيل</h4>
                              <Input value={trackingCode} onChange={(e) => setTrackingCode(e.target.value)} placeholder="# CODE" className="h-10 bg-white/10 border-white/20 text-white rounded-lg text-center" />
                              <Button onClick={handleTrackCode} disabled={isTracking} className="w-full h-10 bg-white text-[#2D1F7B] rounded-lg font-black text-xs">
                                 {isTracking ? <Loader2 className="w-4 h-4 animate-spin" /> : "استعلام عن العملية"}
                              </Button>
                           </div>
                        </div>
                     </div>

                     <div className="grid lg:grid-cols-12 gap-8">
                        <div className="lg:col-span-12 space-y-4">
                           <div className="flex items-center justify-between px-2">
                              <h3 className="font-black text-lg">سجل الحركات</h3>
                              <span className="px-3 py-1 rounded-lg bg-slate-50 text-[9px] font-black uppercase tracking-widest border">{walletTransactions.length} سجل</span>
                           </div>
                           <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
                              {walletTransactions.map((tx) => (
                                 <div key={tx.id} className="bg-white dark:bg-slate-900 p-4 rounded-[1.2rem] border flex items-center gap-4 justify-between transition-all">
                                    <div className="flex items-center gap-3">
                                       <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center border", tx.type === 'deposit' ? "bg-emerald-50 text-emerald-600" : "bg-[#2D1F7B]/5 text-[#2D1F7B]")}>
                                          {tx.type === 'deposit' ? <ArrowDownLeft className="w-5 h-5" /> : <ArrowUpRight className="w-5 h-5" />}
                                       </div>
                                       <div className="space-y-0.5 text-right">
                                          <div className="flex items-center gap-2 justify-end">
                                             <span className="text-[7px] font-black text-slate-400">#{tx.id.slice(0, 6)}</span>
                                             <span className="text-[8px] font-bold text-slate-300">{new Date(tx.created_at).toLocaleDateString('ar-EG')}</span>
                                          </div>
                                          <h4 className="font-black text-[11px] mb-1">{tx.description || (tx.type === 'deposit' ? "شحن رصيد" : "شراء كورس")}</h4>
                                       </div>
                                    </div>
                                    <p className={cn("text-xs font-black", tx.type === 'deposit' ? "text-emerald-500" : "text-rose-500")}>
                                       {tx.type === 'deposit' ? '+' : '-'}{Math.abs(tx.amount).toLocaleString()}
                                    </p>
                                 </div>
                              ))}
                           </div>
                        </div>

                        <div className="lg:col-span-12 space-y-4">
                           <div className="bg-white dark:bg-slate-900 rounded-[1.5rem] border overflow-hidden">
                              <table className="w-full text-right">
                                 <thead>
                                    <tr className="bg-slate-50 dark:bg-slate-800">
                                       <th className="px-6 py-4 text-[9px] font-black text-slate-400">المرجع</th>
                                       <th className="px-6 py-4 text-[9px] font-black text-slate-400">التاريخ</th>
                                       <th className="px-6 py-4 text-[9px] font-black text-slate-400">القيمة</th>
                                       <th className="px-6 py-4 text-[9px] font-black text-slate-400">الحالة</th>
                                       <th className="px-6 py-4 text-[9px] font-black text-slate-400 text-left">تحميل</th>
                                    </tr>
                                 </thead>
                                 <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {payments.filter(p => p.status === 'paid').map((invoice) => (
                                       <tr key={invoice.id}>
                                          <td className="px-6 py-4 font-black text-xs">#{invoice.tracking_number || invoice.id.slice(0, 6).toUpperCase()}</td>
                                          <td className="px-6 py-4 text-slate-400 text-[11px]">{new Date(invoice.created_at).toLocaleDateString('ar-EG')}</td>
                                          <td className="px-6 py-4 font-black text-emerald-600 text-xs">{invoice.amount_egp} ج.م</td>
                                          <td className="px-6 py-4 text-[9px] font-black text-slate-500 uppercase">Paid</td>
                                          <td className="px-6 py-4 text-left">
                                             <button className="w-8 h-8 rounded-lg bg-slate-50 text-slate-400 hover:bg-[#2D1F7B] hover:text-white transition-all flex items-center justify-center">
                                                <Download className="w-3.5 h-3.5" />
                                             </button>
                                          </td>
                                       </tr>
                                    ))}
                                 </tbody>
                              </table>
                           </div>
                        </div>
                     </div>
                  </div>
               )}

               {activeTab === 'notifications' && (
                  <div className="space-y-6">
                     <h3 className="font-black text-xl flex items-center gap-2 justify-end">التنبيهات <Bell className="w-5 h-5" /></h3>
                     <div className="grid gap-3">
                        {notifications.length > 0 ? notifications.map((notif) => (
                           <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} key={notif.id} className="p-4 bg-white dark:bg-slate-900 rounded-2xl border flex items-start gap-4 transition-all">
                              <div className={cn("w-10 h-10 rounded-xl shrink-0 flex items-center justify-center", notif.color)}>
                                 <notif.icon className="w-5 h-5" />
                              </div>
                              <div className="flex-1 space-y-2 text-right">
                                 <div className="flex justify-between items-start">
                                    <span className="text-[8px] font-black text-slate-300 tabular-nums">{new Date(notif.date).toLocaleDateString('ar-EG')}</span>
                                    <h4 className="font-black text-sm">{notif.title}</h4>
                                 </div>
                                 <p className="text-slate-500 font-bold text-xs line-clamp-2">{notif.body}</p>
                                 {notif.actionUrl ? (
                                    <Link href={notif.actionUrl} className="inline-flex text-[11px] font-black text-[#2D1F7B] hover:text-[#1a124a]">
                                       فتح التفاصيل
                                    </Link>
                                 ) : null}
                              </div>
                           </motion.div>
                        )) : (
                           <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-slate-500">
                              لا توجد تنبيهات حالياً.
                           </div>
                        )}
                     </div>
                  </div>
               )}

            </motion.div>
         </AnimatePresence>
      </div>
   );
}
