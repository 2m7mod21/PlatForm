"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { motion, AnimatePresence } from "framer-motion";
import {
  User, ShieldCheck, Save, Lock, Eye, EyeOff, AlertCircle, CreditCard, Award,
  BookOpen, CheckCircle2, Zap, Star, Trophy, Loader2, ChevronRight, Target, Clock,
  Download, Search, Wallet, Smartphone, ChevronLeft, Sparkles, Layout, ArrowRight,
  X, Bell, Receipt, ArrowUpRight, ArrowDownLeft, CircleCheck, CircleAlert, Camera,
  XCircle, RefreshCw,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { readClientCache, writeClientCache, buildScopedCacheKey } from "@/lib/client-cache";
import { getProfileDataAction, ProfileDataPayload, invalidateProfileCache } from "@/app/actions/profile-data";

type TabType = "general" | "billing" | "notifications";

const PROFILE_SWR_TTL_MS = 30 * 1000;

const notificationIconMap: Record<string, any> = {
  announcement: Bell,
  payment_confirmed: CircleCheck,
  payment_failed: CircleAlert,
  study_reminder: Sparkles,
  support_reply: Bell,
};
const notificationColorMap: Record<string, string> = {
  announcement: "text-amber-600 bg-amber-50",
  payment_confirmed: "text-emerald-600 bg-emerald-50",
  payment_failed: "text-rose-600 bg-rose-50",
  study_reminder: "text-indigo-600 bg-indigo-50",
  support_reply: "text-blue-600 bg-blue-50",
};

export function ProfilePageClient({ initialData }: { initialData: ProfileDataPayload | null }) {
  const { profile, setAuth, user, refreshProfile } = useAuth();
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState<TabType>("general");
  const [isLoading, setIsLoading] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(!initialData);
  const [showPassword, setShowPassword] = useState(false);
  const [trackingCode, setTrackingCode] = useState("");
  const [isTracking, setIsTracking] = useState(false);
  const [trackedPayment, setTrackedPayment] = useState<any>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const [enrollments, setEnrollments] = useState<any[]>(initialData?.enrollments || []);
  const [payments, setPayments] = useState<any[]>(initialData?.payments || []);
  const [walletTransactions, setWalletTransactions] = useState<any[]>(initialData?.walletTransactions || []);
  const [certificates, setCertificates] = useState<any[]>(initialData?.certificates || []);
  const [notifications, setNotifications] = useState<any[]>(initialData?.notifications || []);
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(initialData?.authUserEmail || null);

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

  const cacheKey = profile?.id ? buildScopedCacheKey("profile-data-swr", profile.id) : "";

  const applyPayload = useCallback((payload: ProfileDataPayload) => {
    setEnrollments(payload.enrollments);
    setPayments(payload.payments);
    setWalletTransactions(payload.walletTransactions);
    setCertificates(payload.certificates);
    setNotifications(payload.notifications);
    setAuthUserEmail(payload.authUserEmail);
  }, []);

  const fetchExtendedData = useCallback(async (isSilent: boolean) => {
    if (!profile) return;
    if (!isSilent) setIsDataLoading(true);
    try {
      const data = await getProfileDataAction();
      if (data) {
        applyPayload(data);
        writeClientCache(cacheKey, data);
      }
    } catch (err) {
      console.error("Error fetching profile data:", err);
    } finally {
      setIsDataLoading(false);
    }
  }, [profile, applyPayload, cacheKey]);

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
    }
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    if (initialData) {
      applyPayload(initialData);
      writeClientCache(cacheKey, initialData);
      setIsDataLoading(false);
      const ageMs = Date.now() - (initialData.fetchedAt || 0);
      if (ageMs > PROFILE_SWR_TTL_MS) {
        void fetchExtendedData(true);
      }
    } else {
      const cached = readClientCache<ProfileDataPayload>(cacheKey, Infinity);
      if (cached.data) {
        applyPayload(cached.data);
      }
      void fetchExtendedData(!cached.data);
    }
    const intervalId = setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchExtendedData(true);
      }
    }, PROFILE_SWR_TTL_MS);
    return () => clearInterval(intervalId);
  }, [profile, initialData, fetchExtendedData, applyPayload, cacheKey]);

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("يرجى اختيار ملف صورة");
      return;
    }
    setIsUploadingAvatar(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${profile?.id}-${Date.now()}.${fileExt}`;
      const filePath = `avatars/${fileName}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file);
      if (uploadError) {
        if (uploadError.message.includes("bucket not found")) {
          const { error: fallbackError } = await supabase.storage.from("payment_proofs").upload(filePath, file);
          if (fallbackError) throw fallbackError;
          const { data: { publicUrl } } = supabase.storage.from("payment_proofs").getPublicUrl(filePath);
          setFormData((prev) => ({ ...prev, avatarUrl: publicUrl }));
          await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("id", profile?.id);
        } else {
          throw uploadError;
        }
      } else {
        const { data: { publicUrl } } = supabase.storage.from("avatars").getPublicUrl(filePath);
        setFormData((prev) => ({ ...prev, avatarUrl: publicUrl }));
        await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("id", profile?.id);
      }
      toast.success("تم تحديث صورة الملف الشخصي");
      if (profile?.id) {
        await refreshProfile(profile.id);
        await invalidateProfileCache(profile.id);
      }
    } catch (error: any) {
      toast.error("خطأ في الرفع: " + error.message);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleTrackCode = async () => {
    if (!trackingCode.trim()) return toast.error("يرجى إدخال رمز التتبع");
    setIsTracking(true);
    setTrackedPayment(null);
    try {
      const cleanId = trackingCode.replace("#", "").trim();
      const { data, error } = await supabase
        .from("payments")
        .select("*")
        .or(`id.eq.${cleanId.length === 36 ? cleanId : "00000000-0000-0000-0000-000000000000"},tracking_number.eq.${cleanId}`)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        const { data: couponData } = await supabase
          .from("coupons")
          .select("*")
          .eq("code", cleanId.toUpperCase())
          .maybeSingle();
        if (couponData) {
          toast.info("هذا الرمز هو كود/كوبون خصم وليس رقم تتبع");
          return;
        }
        return toast.error("لم يتم العثور على دفعة بهذا الرمز");
      }
      setTrackedPayment(data);
      toast.success("تم العثور على سجل الدفعة");
    } catch (error: any) {
      console.error("Tracking error:", error);
      toast.error("خطأ في عملية البحث");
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
      const { error } = await supabase.from("profiles").update(updates).eq("id", profile?.id);
      if (error) throw error;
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
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: authUserEmail || "",
          password: formData.currentPassword,
        });
        if (authError) {
          toast.error("كلمة المرور الحالية غير صحيحة");
          setIsLoading(false);
          return;
        }
        const { error: passError } = await supabase.auth.updateUser({ password: formData.newPassword });
        if (passError) throw passError;
        toast.success("تم تغيير كلمة المرور بنجاح");
      }
      toast.success("تم تحديث بيانات الملف الشخصي");
      setAuth(user, { ...profile, ...updates } as any);
      setFormData((prev) => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
      if (profile?.id) await invalidateProfileCache(profile.id);
    } catch (error: any) {
      toast.error(error.message || "حدث خطأ");
    } finally {
      setIsLoading(false);
    }
  };

  // ─── Shared field styles ───────────────────────────────────────────────────
  const fieldBase =
    "h-12 rounded-xl border bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 " +
    "focus:border-primary focus:bg-white dark:focus:bg-slate-800 " +
    "focus-visible:ring-0 focus-visible:outline-none transition-colors duration-200 " +
    "text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400";

  const readonlyField =
    "h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 " +
    "flex items-center px-4 text-sm text-slate-500 dark:text-slate-400 select-none";

  const sectionLabel =
    "text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 block";

  // ─── Status pill for approval ──────────────────────────────────────────────
  const isApproved = profile?.approval_status === "approved";

  return (
    <div className="w-full max-w-5xl mx-auto px-4 md:px-6 pb-20 space-y-6 rtl animate-in fade-in duration-400" dir="rtl">

      {/* ══════════════════════════════════════════════════════
          PROFILE HEADER
      ══════════════════════════════════════════════════════ */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
        {/* Accent strip — echoes the login form's brand anchor, doubles as status indicator */}
        <div className={cn("h-1 w-full", isApproved ? "bg-primary" : "bg-amber-400")} />

        <div className="p-6 md:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Avatar */}
          <div className="relative shrink-0 group/avatar">
            <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl border-2 border-slate-100 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
              {formData.avatarUrl ? (
                <Image
                  src={formData.avatarUrl}
                  width={112}
                  height={112}
                  alt="صورة الملف الشخصي"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover/avatar:scale-105"
                />
              ) : (
                <User className="w-10 h-10 text-slate-300 dark:text-slate-600" />
              )}
              {/* Upload overlay */}
              <label className="absolute inset-0 bg-slate-900/50 flex flex-col items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity duration-200 cursor-pointer rounded-2xl">
                {isUploadingAvatar ? (
                  <Loader2 className="w-6 h-6 text-white animate-spin" />
                ) : (
                  <>
                    <Camera className="w-5 h-5 text-white mb-1" />
                    <span className="text-white text-[10px] font-semibold">تغيير الصورة</span>
                  </>
                )}
                <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={isUploadingAvatar} />
              </label>
            </div>
          </div>

          {/* Name + meta */}
          <div className="flex-1 text-center sm:text-right space-y-2 min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border",
                isApproved
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              )}>
                {isApproved ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                {isApproved ? "حساب مفعّل" : "في انتظار المراجعة"}
              </span>
            </div>

            <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
              {profile?.full_name || "الطالب الكريم"}
            </h1>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-sm text-slate-500 dark:text-slate-400">
              {profile?.grade_level && (
                <span className="flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-slate-400" />
                  {profile.grade_level}
                </span>
              )}
              {profile?.phone && (
                <span className="flex items-center gap-1.5 tabular-nums" dir="ltr">
                  <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                  {profile.phone}
                </span>
              )}
            </div>
          </div>

          {/* Stats */}
          <div className="flex items-center gap-3 shrink-0">
            {[
              { label: "نقاط القوة", val: profile?.points || 0, icon: Star, color: "text-amber-500" },
              { label: "الكورسات", val: enrollments.length, icon: BookOpen, color: "text-indigo-500" },
              { label: "الشهادات", val: certificates.length, icon: Award, color: "text-emerald-500" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex flex-col items-center gap-1 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 min-w-[64px]"
              >
                <item.icon className={cn("w-4 h-4", item.color)} />
                <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums leading-none">
                  {item.val}
                </span>
                <span className="text-[11px] text-slate-400 leading-none">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          TAB NAVIGATION
      ══════════════════════════════════════════════════════ */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl flex-1 sm:flex-initial overflow-x-auto no-scrollbar">
          {[
            { id: "general", label: "المعلومات الشخصية", icon: User },
            { id: "billing", label: "المدفوعات والمحفظة", icon: Wallet },
            { id: "notifications", label: "الإشعارات", icon: Bell },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={cn(
                "relative flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 whitespace-nowrap",
                activeTab === tab.id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.id === "notifications" && notifications.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 border-2 border-slate-100 dark:border-slate-800" />
              )}
            </button>
          ))}
        </div>

        <button
          onClick={async () => {
            if (profile?.id) {
              setIsDataLoading(true);
              await invalidateProfileCache(profile.id);
              await fetchExtendedData(false);
            }
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 transition-colors shrink-0"
        >
          <RefreshCw className={cn("w-4 h-4", isDataLoading && "animate-spin")} />
          <span className="hidden sm:inline">تحديث البيانات</span>
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════
          TAB CONTENT
      ══════════════════════════════════════════════════════ */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >

          {/* ── GENERAL TAB ───────────────────────────────────── */}
          {activeTab === "general" && (
            <div className="grid lg:grid-cols-12 gap-6">

              {/* Main edit form */}
              <div className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">

                {/* Personal info section */}
                <div className="p-6 md:p-8 space-y-6">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">المعلومات الشخصية</h2>
                    <p className="text-sm text-slate-500 mt-0.5">يمكنك تعديل بياناتك الشخصية في أي وقت.</p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-5">
                    {/* Read-only: email */}
                    <div>
                      <label className={sectionLabel}>البريد الإلكتروني (ثابت)</label>
                      <div className={readonlyField} dir="ltr">{authUserEmail || "..."}</div>
                    </div>

                    {/* Read-only: phone */}
                    <div>
                      <label className={sectionLabel}>رقم الهاتف المسجل (ثابت)</label>
                      <div className={cn(readonlyField, "tabular-nums")} dir="ltr">{profile?.phone}</div>
                    </div>

                    {/* Editable: full name */}
                    <div>
                      <label className={sectionLabel}>الاسم الكامل</label>
                      <Input
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        className={fieldBase}
                      />
                    </div>

                    {/* Editable: grade level */}
                    <div>
                      <label className={sectionLabel}>المرحلة الدراسية</label>
                      <div className="relative">
                        <select
                          value={formData.gradeLevel}
                          onChange={(e) => setFormData({ ...formData, gradeLevel: e.target.value })}
                          className={cn(fieldBase, "w-full appearance-none px-4 cursor-pointer")}
                        >
                          <option value="" disabled>اختر المرحلة...</option>
                          <option value="الصف الأول الثانوي">الصف الأول الثانوي</option>
                          <option value="الصف الثاني الثانوي">الصف الثاني الثانوي</option>
                          <option value="الصف الثالث الثانوي">الصف الثالث الثانوي</option>
                        </select>
                        <ChevronLeft className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      </div>
                    </div>

                    {/* Editable: governorate */}
                    <div className="md:col-span-2">
                      <label className={sectionLabel}>المحافظة</label>
                      <Input
                        value={formData.governorate}
                        onChange={(e) => setFormData({ ...formData, governorate: e.target.value })}
                        className={fieldBase}
                      />
                    </div>
                  </div>
                </div>

                {/* Change password section */}
                <div className="p-6 md:p-8 space-y-6">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 shrink-0 mt-0.5">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">تغيير كلمة المرور</h3>
                      <p className="text-xs text-slate-500 mt-0.5">اترك هذه الحقول فارغة إذا لم ترد تغيير كلمة مرورك.</p>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-3 gap-5">
                    <div>
                      <label className={sectionLabel}>الحالية</label>
                      <Input
                        type="password"
                        value={formData.currentPassword}
                        onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                        className={fieldBase}
                      />
                    </div>
                    <div>
                      <label className={sectionLabel}>الجديدة</label>
                      <Input
                        type={showPassword ? "text" : "password"}
                        value={formData.newPassword}
                        onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                        className={fieldBase}
                      />
                    </div>
                    <div>
                      <label className={sectionLabel}>تأكيد الجديدة</label>
                      <div className="relative">
                        <Input
                          type={showPassword ? "text" : "password"}
                          value={formData.confirmPassword}
                          onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                          className={cn(fieldBase, "pl-10")}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/30">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
                      لا تشارك كلمة مرورك مع أحد. إذا نسيت كلمة مرورك يمكنك إعادة تعيينها من صفحة تسجيل الدخول.
                    </p>
                  </div>
                </div>

                {/* Save button */}
                <div className="p-6 md:p-8">
                  <Button
                    onClick={handleUpdate}
                    disabled={isLoading}
                    className="w-full h-11 rounded-xl bg-primary hover:bg-primary/90 text-white text-sm font-bold shadow-sm transition-all gap-2 disabled:opacity-60"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        حفظ التغييرات
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Sidebar */}
              <div className="lg:col-span-4 space-y-4">

                {/* Wallet balance card */}
                <div className="bg-slate-900 dark:bg-slate-800 rounded-2xl p-6 text-white space-y-5">
                  <div className="flex items-center justify-between">
                    <Link
                      href="/wallet"
                      className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                    >
                      <ArrowRight className="w-4 h-4 rotate-180" />
                    </Link>
                    <div className="flex items-center gap-2">
                      <Wallet className="w-4 h-4 text-white/50" />
                      <span className="text-xs font-semibold text-white/50">رصيد المحفظة</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-3xl font-bold tabular-nums tracking-tight">
                      {profile?.wallet_balance?.toLocaleString("en-US", { minimumFractionDigits: 2 }) || "0.00"}
                    </p>
                    <p className="text-xs text-white/40 mt-1">جنيه مصري</p>
                  </div>
                  <div className="pt-3 border-t border-white/10 text-xs text-white/50">
                    {payments.filter((p) => p.status === "paid").length} عملية دفع ناجحة
                  </div>
                </div>

                {/* Account info */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  <div className="px-5 py-4">
                    <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">معلومات الحساب</h4>
                  </div>
                  <div className="px-5 py-3.5 flex justify-between items-center">
                    <span className="text-xs text-slate-500">تاريخ التسجيل</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {new Date(profile?.created_at || "").toLocaleDateString("ar-EG")}
                    </span>
                  </div>
                  <div className="px-5 py-3.5 flex justify-between items-center">
                    <span className="text-xs text-slate-500">إجمالي المدفوعات</span>
                    <span className="text-xs font-semibold text-emerald-600 tabular-nums">
                      {payments.filter((p) => p.status === "paid").reduce((acc, curr) => acc + (curr.amount_egp || 0), 0).toLocaleString()} ج.م
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── BILLING TAB ───────────────────────────────────── */}
          {activeTab === "billing" && (
            <div className="space-y-6">

              {/* Wallet summary row */}
              <div className="grid sm:grid-cols-3 gap-4">
                {[
                  {
                    label: "رصيد المحفظة",
                    value: `${profile?.wallet_balance?.toLocaleString() || "0"} ج.م`,
                    icon: Wallet,
                    color: "text-indigo-600",
                    bg: "bg-indigo-50 dark:bg-indigo-900/10",
                  },
                  {
                    label: "الفواتير المدفوعة",
                    value: `${payments.filter((p) => p.status === "paid").length} فاتورة`,
                    icon: Receipt,
                    color: "text-emerald-600",
                    bg: "bg-emerald-50 dark:bg-emerald-900/10",
                  },
                  {
                    label: "حركات المحفظة",
                    value: `${walletTransactions.length} حركة`,
                    icon: ArrowUpRight,
                    color: "text-amber-600",
                    bg: "bg-amber-50 dark:bg-amber-900/10",
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 flex items-center gap-4"
                  >
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0", stat.bg)}>
                      <stat.icon className={cn("w-5 h-5", stat.color)} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500">{stat.label}</p>
                      <p className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">{stat.value}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Payment tracker */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-6 space-y-4">
                <div className="flex items-center gap-3 justify-end">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">تتبع حالة الدفع</h3>
                    <p className="text-xs text-slate-500 mt-0.5">أدخل رقم التتبع أو كود الدفع للتحقق من حالته</p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-indigo-600 shrink-0">
                    <Search className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex gap-3">
                  <div className="relative flex-1">
                    <Input
                      value={trackingCode}
                      onChange={(e) => setTrackingCode(e.target.value)}
                      placeholder="أدخل رقم التتبع أو كود الدفع..."
                      className={cn(fieldBase, "w-full")}
                      dir="ltr"
                    />
                    {trackingCode && (
                      <button
                        onClick={() => setTrackingCode("")}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <Button
                    onClick={handleTrackCode}
                    disabled={isTracking}
                    className="h-12 px-5 rounded-xl bg-primary hover:bg-primary/90 text-white text-sm font-semibold shrink-0 transition-all disabled:opacity-60"
                  >
                    {isTracking ? <Loader2 className="w-4 h-4 animate-spin" /> : "تتبع"}
                  </Button>
                </div>

                {/* Tracked payment result */}
                <AnimatePresence>
                  {trackedPayment && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      className="mt-2 p-5 rounded-xl border-2 relative"
                      style={{
                        borderColor:
                          trackedPayment.status === "paid"
                            ? "rgb(167 243 208)"
                            : trackedPayment.status === "pending"
                            ? "rgb(253 230 138)"
                            : "rgb(254 202 202)",
                        background:
                          trackedPayment.status === "paid"
                            ? "rgb(240 253 244)"
                            : trackedPayment.status === "pending"
                            ? "rgb(255 251 235)"
                            : "rgb(255 241 242)",
                      }}
                    >
                      <button
                        onClick={() => setTrackedPayment(null)}
                        className="absolute top-4 left-4 p-1.5 rounded-lg bg-white/60 text-slate-400 hover:text-slate-700 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex items-start gap-4 text-right">
                        <div className={cn(
                          "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                          trackedPayment.status === "paid" ? "bg-emerald-500 text-white" :
                          trackedPayment.status === "pending" ? "bg-amber-500 text-white" : "bg-rose-500 text-white"
                        )}>
                          {trackedPayment.status === "paid" ? <CheckCircle2 className="w-5 h-5" /> :
                           trackedPayment.status === "pending" ? <Clock className="w-5 h-5" /> :
                           <XCircle className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-end gap-2 mb-1">
                            <span className="text-xs text-slate-500">#{trackedPayment.id.slice(0, 8).toUpperCase()}</span>
                            <span className={cn(
                              "px-2 py-0.5 rounded-md text-xs font-semibold",
                              trackedPayment.status === "paid" ? "bg-emerald-100 text-emerald-700" :
                              trackedPayment.status === "pending" ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"
                            )}>
                              {trackedPayment.status === "paid" ? "تم الدفع" :
                               trackedPayment.status === "pending" ? "قيد المراجعة" : "مرفوض"}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {trackedPayment.status === "paid" ? "تمت عملية الدفع بنجاح" :
                             trackedPayment.status === "pending" ? "بانتظار مراجعة الإدارة" :
                             "تم رفض هذه الدفعة"}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1">
                            {trackedPayment.status === "paid"
                              ? `تم إضافة مبلغ ${trackedPayment.amount_egp} ج.م إلى رصيدك بنجاح.`
                              : trackedPayment.status === "pending"
                              ? "سيتم مراجعة طلبك من قِبل الإدارة وإشعارك بالنتيجة."
                              : `سبب الرفض: ${trackedPayment.metadata?.rejection_reason || "الرجاء التواصل مع الدعم"}`}
                          </p>
                        </div>
                        <div className="text-left shrink-0 border-r border-current/10 pr-4">
                          <p className="text-xl font-bold text-slate-900 tabular-nums">{trackedPayment.amount_egp}</p>
                          <p className="text-xs text-slate-500">ج.م</p>
                          <p className="text-[11px] text-slate-400 mt-1">{new Date(trackedPayment.created_at).toLocaleDateString("ar-EG")}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Wallet transactions */}
              {walletTransactions.length > 0 && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-600 text-xs font-semibold">
                      {walletTransactions.length} حركة
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">سجل حركات المحفظة</h3>
                  </div>
                  <div className="divide-y divide-slate-50 dark:divide-slate-800">
                    {walletTransactions.map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                        <p className={cn("text-sm font-bold tabular-nums", tx.type === "deposit" ? "text-emerald-600" : "text-rose-500")}>
                          {tx.type === "deposit" ? "+" : "−"}{Math.abs(tx.amount).toLocaleString()}
                          <span className="text-xs font-normal text-slate-400 mr-1">ج.م</span>
                        </p>
                        <div className="flex items-center gap-3 text-right">
                          <div>
                            <p className="text-sm font-semibold text-slate-800 dark:text-white leading-tight">
                              {tx.description || (tx.type === "deposit" ? "إيداع رصيد" : "خصم رصيد")}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {new Date(tx.created_at).toLocaleDateString("ar-EG")} · #{tx.id.slice(0, 6)}
                            </p>
                          </div>
                          <div className={cn(
                            "w-9 h-9 rounded-xl flex items-center justify-center border shrink-0",
                            tx.type === "deposit"
                              ? "bg-emerald-50 border-emerald-100 text-emerald-600"
                              : "bg-indigo-50 border-indigo-100 text-indigo-600"
                          )}>
                            {tx.type === "deposit"
                              ? <ArrowDownLeft className="w-4 h-4" />
                              : <ArrowUpRight className="w-4 h-4" />}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Invoice table */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-500">{payments.filter((p) => p.status === "paid").length} فاتورة</span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">الفواتير والمدفوعات</h3>
                </div>

                {payments.filter((p) => p.status === "paid").length === 0 ? (
                  <div className="py-16 flex flex-col items-center gap-3 text-center">
                    <Receipt className="w-10 h-10 text-slate-200 dark:text-slate-700" />
                    <p className="text-sm text-slate-400">لا توجد فواتير مدفوعة حتى الآن</p>
                  </div>
                ) : (
                  <>
                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-right">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                            {["رقم الفاتورة", "تاريخ الإصدار", "المبلغ المدفوع", "الحالة", ""].map((h, i) => (
                              <th
                                key={i}
                                className={cn(
                                  "px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider",
                                  i === 4 && "text-left"
                                )}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                          {payments.filter((p) => p.status === "paid").map((invoice) => (
                            <tr key={invoice.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                              <td className="px-6 py-4 text-sm font-semibold text-slate-900 dark:text-white">
                                #{invoice.tracking_number || invoice.id.slice(0, 6).toUpperCase()}
                              </td>
                              <td className="px-6 py-4 text-sm text-slate-500">
                                {new Date(invoice.created_at).toLocaleDateString("ar-EG")}
                              </td>
                              <td className="px-6 py-4 text-sm font-bold text-emerald-600 tabular-nums">
                                {invoice.amount_egp}{" "}
                                <span className="text-xs font-normal text-slate-400">ج.م</span>
                              </td>
                              <td className="px-6 py-4">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-100">
                                  <CheckCircle2 className="w-3 h-3" />
                                  مدفوع
                                </span>
                              </td>
                              <td className="px-6 py-4 text-left">
                                <button className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-400 hover:bg-primary hover:text-white transition-all flex items-center justify-center">
                                  <Download className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile card list */}
                    <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                      {payments.filter((p) => p.status === "paid").map((invoice) => (
                        <div key={invoice.id} className="p-5 space-y-3">
                          <div className="flex justify-between items-center">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-100">
                              <CheckCircle2 className="w-3 h-3" />
                              مدفوع
                            </span>
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">
                              #{invoice.tracking_number || invoice.id.slice(0, 6).toUpperCase()}
                            </p>
                          </div>
                          <div className="flex justify-between items-end">
                            <div className="flex items-center gap-3">
                              <p className="text-xs text-slate-400">{new Date(invoice.created_at).toLocaleDateString("ar-EG")}</p>
                              <button className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                                <Download className="w-4 h-4" />
                              </button>
                            </div>
                            <p className="text-lg font-bold text-emerald-600 tabular-nums">
                              {invoice.amount_egp} <span className="text-xs font-normal text-slate-400">ج.م</span>
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── NOTIFICATIONS TAB ─────────────────────────────── */}
          {activeTab === "notifications" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">{notifications.length} إشعار</span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Bell className="w-4 h-4" />
                  الإشعارات
                </h3>
              </div>

              {notifications.length > 0 ? (
                <div className="space-y-2">
                  {notifications.map((notif) => {
                    const Icon = notificationIconMap[notif.iconKey] || Bell;
                    const colorClass = notificationColorMap[notif.iconKey] || "text-slate-500 bg-slate-100";
                    return (
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={notif.id}
                        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 p-4 flex items-start gap-4"
                      >
                        <div className={cn("w-9 h-9 rounded-xl shrink-0 flex items-center justify-center", colorClass)}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 text-right min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs text-slate-400 tabular-nums shrink-0">
                              {new Date(notif.date).toLocaleDateString("ar-EG")}
                            </span>
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{notif.title}</h4>
                          </div>
                          <p className="text-xs text-slate-500 mt-1 leading-relaxed line-clamp-2">{notif.body}</p>
                          {notif.actionUrl && (
                            <Link
                              href={notif.actionUrl}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary/80 mt-2 transition-colors"
                            >
                              عرض التفاصيل
                              <ChevronRight className="w-3 h-3 rtl:-scale-x-100" />
                            </Link>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 py-16 text-center">
                  <Bell className="w-8 h-8 text-slate-200 dark:text-slate-700 mx-auto mb-3" />
                  <p className="text-sm text-slate-400">لا توجد إشعارات جديدة</p>
                </div>
              )}
            </div>
          )}

        </motion.div>
      </AnimatePresence>
    </div>
  );
}