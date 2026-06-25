"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  Eye,
  ImageIcon,
  Phone,
  Search,
  ShieldCheck,
  Smartphone,
  User,
  Wallet,
  XCircle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { invalidateWalletCache } from "@/app/actions/wallet";
import { invalidateProfileCache } from "@/app/actions/profile-data";
import { invalidateDashboardCache } from "@/app/actions/dashboard";

const PAGE_SIZE = 20;

type PaymentRow = {
  id: string;
  amount_egp: number;
  status: string;
  method: string;
  created_at: string;
  processed_at: string | null;
  metadata: Record<string, any> | null;
  user_id: string;
  profiles?: {
    id: string;
    full_name: string | null;
    phone: string | null;
    grade_level?: string | null;
  } | null;
};

export default function PaymentsDashboardPage() {
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [selected, setSelected] = useState<PaymentRow | null>(null);
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [isRejecting, setIsRejecting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchData = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("payments")
        .select(`
          id,
          amount_egp,
          status,
          method,
          created_at,
          processed_at,
          metadata,
          user_id,
          profiles:user_id (id, full_name, phone, grade_level)
        `, { count: "exact" })
        .order("created_at", { ascending: false })
        .range((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE - 1);

      if (filter !== "all") {
        query = filter === "failed" ? query.in("status", ["failed", "rejected"]) : query.eq("status", filter);
      }

      const { data, error, count } = await query;

      if (error) {
        throw error;
      }

      setPayments((data as PaymentRow[]) || []);
      setTotalCount(count || 0);
    } catch (error: any) {
      toast.error(error.message || "فشل في جلب المدفوعات");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [currentPage, filter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  const createNotification = async ({
    userId,
    type,
    title,
    body,
    actionUrl,
    metadata,
  }: {
    userId: string;
    type: string;
    title: string;
    body: string;
    actionUrl?: string | null;
    metadata?: Record<string, unknown>;
  }) => {
    await supabase.from("notifications").insert({
      user_id: userId,
      type,
      title_ar: title,
      body_ar: body,
      action_url: actionUrl || null,
      metadata: metadata || {},
    });
  };

  const handleApprove = async (payment: PaymentRow) => {
    try {
      const { error: paymentError } = await supabase
        .from("payments")
        .update({ status: "paid", processed_at: new Date().toISOString() })
        .eq("id", payment.id);

      if (paymentError) {
        throw paymentError;
      }

      if (payment.metadata?.type === "wallet_topup") {
        const { data: currentProfile } = await supabase
          .from("profiles")
          .select("wallet_balance")
          .eq("id", payment.user_id)
          .single();

        const newBalance = (currentProfile?.wallet_balance || 0) + (payment.amount_egp || 0);

        const { error: walletError } = await supabase
          .from("profiles")
          .update({ wallet_balance: newBalance })
          .eq("id", payment.user_id);

        if (walletError) {
          throw walletError;
        }

        await createNotification({
          userId: payment.user_id,
          type: "payment_confirmed",
          title: "تم تأكيد شحن المحفظة",
          body: `تم إضافة ${payment.amount_egp} ج.م إلى رصيدك بنجاح.`,
          actionUrl: "/profile",
          metadata: { payment_id: payment.id, wallet_balance: newBalance },
        });

        // Invalidate student cache
        void invalidateWalletCache(payment.user_id);
        void invalidateProfileCache(payment.user_id);
        void invalidateDashboardCache(payment.user_id);
      } else if (payment.metadata?.course_id) {
        const { data: existingEnrollment } = await supabase
          .from("enrollments")
          .select("id")
          .eq("student_id", payment.user_id)
          .eq("course_id", payment.metadata.course_id)
          .maybeSingle();

        if (!existingEnrollment) {
          const { error: enrollmentError } = await supabase.from("enrollments").insert({
            student_id: payment.user_id,
            course_id: payment.metadata.course_id,
            enrolled_at: new Date().toISOString(),
            progress_percent: 0,
            is_certificate_issued: false,
          });

          if (enrollmentError) {
            toast.warning(`تم قبول الدفع لكن تعذر تسجيل الطالب: ${enrollmentError.message}`);
          }
        }

        await createNotification({
          userId: payment.user_id,
          type: "payment_confirmed",
          title: "تم تأكيد الدفع وتفعيل الكورس",
          body: `تم تأكيد دفعتك بمبلغ ${payment.amount_egp} ج.م وتفعيل الاشتراك بنجاح.`,
          actionUrl: `/courses/${payment.metadata.course_id}`,
          metadata: { payment_id: payment.id, course_id: payment.metadata.course_id },
        });
      } else {
        await createNotification({
          userId: payment.user_id,
          type: "payment_confirmed",
          title: "تم تأكيد الدفع",
          body: `تم اعتماد عملية الدفع رقم ${payment.id.slice(0, 8)}.`,
          actionUrl: "/profile",
          metadata: { payment_id: payment.id },
        });
      }

      toast.success("تم اعتماد العملية بنجاح");
      setSelected(null);
      setIsRejecting(false);
      setRejectReason("");
      void fetchData();
    } catch (error: any) {
      toast.error(error.message || "حدث خطأ أثناء اعتماد العملية");
    }
  };

  const handleReject = async () => {
    if (!selected) {
      return;
    }

    if (!rejectReason.trim()) {
      toast.error("يرجى إدخال سبب الرفض");
      return;
    }

    try {
      const { error } = await supabase
        .from("payments")
        .update({
          status: "failed",
          metadata: { ...(selected.metadata || {}), rejection_reason: rejectReason.trim() },
        })
        .eq("id", selected.id);

      if (error) {
        throw error;
      }

      await createNotification({
        userId: selected.user_id,
        type: "payment_failed",
        title: "تم رفض عملية الدفع",
        body: rejectReason.trim(),
        actionUrl: "/profile",
        metadata: { payment_id: selected.id },
      });

      toast.success("تم رفض العملية");
      setSelected(null);
      setIsRejecting(false);
      setRejectReason("");
      void fetchData();
    } catch (error: any) {
      toast.error(error.message || "فشل رفض العملية");
    }
  };

  const stats = useMemo(() => {
    const paidPayments = payments.filter((payment) => payment.status === "paid");
    return {
      pending: payments.filter((payment) => payment.status === "pending").length,
      paid: paidPayments.length,
      failed: payments.filter((payment) => ["failed", "rejected"].includes(payment.status)).length,
      totalRevenue: paidPayments.reduce((sum, payment) => sum + Number(payment.amount_egp || 0), 0),
    };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const matchesFilter = filter === "all" || (filter === "failed" ? ["failed", "rejected"].includes(payment.status) : payment.status === filter);
      const haystack = [
        payment.id,
        payment.profiles?.full_name,
        payment.profiles?.phone,
        payment.metadata?.sender_name,
        payment.metadata?.tracking_number,
        payment.metadata?.reference_number,
        payment.metadata?.course_title,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = !searchQuery.trim() || haystack.includes(searchQuery.trim().toLowerCase());
      return matchesFilter && matchesSearch;
    });
  }, [filter, payments, searchQuery]);

  const dashboardStats = [
    { label: "طلبات مراجعة", value: stats.pending, icon: Clock, className: "text-amber-600 bg-amber-50" },
    { label: "إجمالي المحصل", value: `${stats.totalRevenue.toLocaleString("ar-EG")} ج.م`, icon: DollarSign, className: "text-emerald-600 bg-emerald-50" },
    { label: "عمليات ناجحة", value: stats.paid, icon: CheckCircle2, className: "text-blue-600 bg-blue-50" },
    { label: "طلبات مرفوضة", value: stats.failed, icon: XCircle, className: "text-rose-600 bg-rose-50" },
  ];

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const describePayment = (payment: PaymentRow) => {
    if (payment.metadata?.type === "wallet_topup") {
      return "شحن محفظة";
    }
    if (payment.metadata?.course_id) {
      return payment.metadata?.course_title || "اشتراك كورس";
    }
    return "عملية دفع عامة";
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        <p className="text-xs font-black uppercase tracking-widest text-slate-400">جارٍ مزامنة البيانات...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 rtl animate-in fade-in duration-500" dir="rtl">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">إدارة المدفوعات والاشتراكات</h1>
          <div className="mt-2 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400">
            <div className="h-2 w-2 animate-pulse rounded-full bg-primary" />
            متصل بقاعدة البيانات مباشرة
          </div>
        </div>
        <div className="flex gap-3">
          <Button onClick={() => void fetchData()} variant="outline" className="h-11 rounded-xl border-slate-200 px-6 text-xs font-black shadow-sm">
            مزامنة البيانات
          </Button>
        </div>

        {totalPages > 1 ? (
          <div className="flex flex-wrap items-center justify-center gap-2 border-t border-slate-100 px-6 py-5 dark:border-slate-800">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              className="h-10 rounded-xl text-xs font-black"
            >
              السابق
            </Button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setCurrentPage(pageNumber)}
                className={cn(
                  "h-10 min-w-10 rounded-xl px-3 text-xs font-black transition",
                  currentPage === pageNumber
                    ? "bg-primary text-primary"
                    : "border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200",
                )}
              >
                {pageNumber}
              </button>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={currentPage === totalPages}
              className="h-10 rounded-xl text-xs font-black"
            >
              التالي
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {dashboardStats.map((item) => (
          <div key={item.label} className="flex items-center gap-5 rounded-[2rem] border border-slate-100 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className={cn("flex h-14 w-14 items-center justify-center rounded-2xl", item.className)}>
              <item.icon className="h-7 w-7" />
            </div>
            <div>
              <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">{item.label}</p>
              <h4 className="text-2xl font-black text-slate-900 dark:text-white">{item.value}</h4>
            </div>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-[2.5rem] border border-slate-200 bg-white shadow-2xl shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
        <div className="flex flex-col gap-6 border-b border-slate-100 bg-slate-50/30 px-4 sm:px-8 py-6 md:flex-row md:items-center md:justify-between dark:border-slate-800">
          <div className="flex flex-wrap gap-1 rounded-xl border border-slate-100 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            {[
              { id: "all", label: "الكل" },
              { id: "pending", label: "بانتظار المراجعة" },
              { id: "paid", label: "المقبولة" },
              { id: "failed", label: "المرفوضة" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "rounded-lg px-4 sm:px-6 py-2 text-[10px] sm:text-xs font-black transition-all",
                  filter === tab.id
                    ? "bg-primary text-primary shadow-lg"
                    : "text-slate-400 hover:text-slate-600",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="group relative w-full md:w-80">
            <Search className="absolute right-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-300 transition-colors group-focus-within:text-primary" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-11 rounded-xl border-slate-100 bg-white pr-11 text-xs font-bold dark:border-slate-800 dark:bg-slate-950"
              placeholder="بحث باسم الطالب أو كود العملية..."
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right">
            <thead>
              <tr className="border-b border-slate-50 bg-slate-50/20 text-[10px] font-black uppercase tracking-widest text-slate-400 dark:border-slate-800">
                <th className="px-8 py-6">رقم العملية</th>
                <th className="px-8 py-6">الطالب</th>
                <th className="px-8 py-6">النوع</th>
                <th className="px-8 py-6">المبلغ</th>
                <th className="px-8 py-6">وسيلة الدفع</th>
                <th className="px-8 py-6">التاريخ</th>
                <th className="px-8 py-6">الحالة</th>
                <th className="px-8 py-6 text-center">الإجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 font-medium dark:divide-slate-800">
              {filteredPayments.map((payment) => (
                <tr key={payment.id} className="transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                  <td className="px-8 py-6 font-mono text-[10px] text-slate-400">{payment.id.split("-")[0].toUpperCase()}</td>
                  <td className="px-8 py-6">
                    <div className="text-sm font-black text-slate-900 dark:text-white">{payment.profiles?.full_name || "مستخدم غير معروف"}</div>
                    <div className="mt-0.5 text-[10px] font-bold text-slate-400">{payment.profiles?.phone || "لا يوجد رقم هاتف"}</div>
                  </td>
                  <td className="px-8 py-6 text-xs font-black text-slate-600">{describePayment(payment)}</td>
                  <td className="px-8 py-6 text-lg font-black tabular-nums text-emerald-600">
                    {payment.amount_egp}
                    <span className="mr-1 text-[10px] font-bold text-slate-400">ج.م</span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wide text-slate-500">
                      {payment.method === "vodafone_cash" ? (
                        <Smartphone className="h-4 w-4 text-rose-500" />
                      ) : payment.metadata?.type === "wallet_topup" ? (
                        <Wallet className="h-4 w-4 text-amber-500" />
                      ) : (
                        <CreditCard className="h-4 w-4 text-emerald-500" />
                      )}
                      {payment.method === "vodafone_cash" ? "فودافون كاش" : "دفع إلكتروني"}
                    </div>
                  </td>
                  <td className="px-8 py-6 text-[10px] font-bold text-slate-400" dir="ltr">
                    {new Date(payment.created_at).toLocaleDateString("ar-EG", { dateStyle: "medium" })}
                  </td>
                  <td className="px-8 py-6">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-[10px] font-black uppercase tracking-wider",
                        payment.status === "pending"
                          ? "border-amber-100 bg-amber-50 text-amber-600"
                          : payment.status === "paid"
                            ? "border-emerald-100 bg-emerald-50 text-emerald-600"
                            : "border-rose-100 bg-rose-50 text-rose-600",
                      )}
                    >
                      {payment.status === "pending" ? "بانتظار المراجعة" : payment.status === "paid" ? "مكتملة" : "مرفوضة"}
                    </span>
                  </td>
                  <td className="px-8 py-6 text-center">
                    <button
                      onClick={() => setSelected(payment)}
                      className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-slate-100 bg-white text-slate-300 shadow-sm transition-all hover:border-emerald-200 hover:text-emerald-600 dark:border-slate-800 dark:bg-slate-800"
                    >
                      <Eye className="h-5 w-5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredPayments.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 py-20 text-slate-300">
              <ShieldCheck className="h-16 w-16 opacity-10" />
              <p className="text-xs font-black uppercase tracking-[0.3em]">لا توجد نتائج مطابقة</p>
            </div>
          ) : null}
        </div>
      </div>

      <AnimatePresence>
        {selected ? (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelected(null)} className="fixed inset-0 bg-slate-900/80 backdrop-blur-md" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative z-10 flex w-full max-h-[90vh] max-w-5xl flex-col overflow-y-auto rounded-3xl md:rounded-[3rem] bg-white shadow-2xl md:flex-row dark:bg-slate-900"
            >
              <div className="w-full border-b md:border-b-0 md:border-l border-slate-100 bg-slate-50 p-6 md:p-8 dark:border-slate-800 dark:bg-slate-950 md:w-[38%] shrink-0">
                <p className="mb-4 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">صورة الإثبات</p>
                <div className="relative aspect-[3/4] w-full max-w-[300px] mx-auto md:max-w-none overflow-hidden rounded-2xl md:rounded-[2rem] border-4 md:border-8 border-white bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-800">
                  {selected.metadata?.screenshot_url ? (
                    <img src={selected.metadata.screenshot_url} className="h-full w-full object-contain md:object-cover" alt="Payment proof" />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center text-slate-300">
                      <ImageIcon className="h-16 w-16" />
                      <p className="mt-2 text-[10px] font-black">لا توجد صورة مرفقة</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 space-y-6 md:space-y-8 p-6 md:p-10">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-black/5 bg-emerald-50 text-emerald-600 shadow-lg">
                      <ShieldCheck className="h-7 w-7" />
                    </div>
                    <div>
                      <h3 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">مراجعة العملية</h3>
                      <p className="mt-2 text-[11px] font-bold uppercase tracking-widest text-emerald-500">
                        {new Date(selected.created_at).toLocaleString("ar-EG")}
                      </p>
                    </div>
                  </div>
                  <button onClick={() => setSelected(null)} className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition hover:bg-rose-50 hover:text-rose-500 dark:bg-slate-800">
                    <XCircle className="h-5 w-5" />
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-800/50">
                      <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">اسم الطالب</p>
                      <p className="text-sm font-black text-slate-800 dark:text-white">{selected.profiles?.full_name || "مستخدم غير معروف"}</p>
                    </div>
                    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-800/50">
                      <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">بيانات الاتصال</p>
                      <div className="space-y-2 text-[11px] font-bold text-slate-500">
                        <div className="flex items-center gap-2">
                          <Phone className="h-4 w-4" />
                          <span>{selected.profiles?.phone || "غير مسجل"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4" />
                          <span>{selected.profiles?.grade_level || "الصف غير محدد"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="rounded-2xl border border-black/10 bg-slate-900 p-5 text-white shadow-xl">
                      <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">المبلغ المحول</p>
                      <div className="flex items-end gap-1">
                        <h4 className="text-2xl font-black tabular-nums">{selected.amount_egp}</h4>
                        <span className="mb-1 text-[10px] font-black opacity-40">ج.م</span>
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-800">
                      <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">نوع العملية</p>
                      <p className="text-sm font-black text-slate-800 dark:text-white">{describePayment(selected)}</p>
                      <p className="mt-2 text-[11px] font-bold text-slate-400">المرجع: {selected.metadata?.tracking_number || selected.metadata?.reference_number || selected.id.slice(0, 8)}</p>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
                    <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">اسم المحول</p>
                    <p className="text-sm font-black text-slate-800 dark:text-white">{selected.metadata?.sender_name || "غير متوفر"}</p>
                  </div>
                  <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
                    <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">تفاصيل إضافية</p>
                    <p className="text-sm font-black text-slate-800 dark:text-white">{selected.metadata?.note || selected.metadata?.rejection_reason || "لا توجد ملاحظات"}</p>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-8 dark:border-slate-800">
                  {selected.status === "pending" ? (
                    isRejecting ? (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-5 dark:border-rose-900/30 dark:bg-rose-900/10">
                          <label className="mb-2 block text-[10px] font-black uppercase tracking-widest text-rose-600">سبب الرفض</label>
                          <Input
                            value={rejectReason}
                            onChange={(event) => setRejectReason(event.target.value)}
                            className="h-12 rounded-xl border-rose-200 bg-white font-bold dark:border-rose-900 dark:bg-slate-950"
                            placeholder="مثال: صورة غير واضحة أو المبلغ غير مطابق"
                          />
                        </div>
                        <div className="flex gap-3">
                          <Button onClick={handleReject} className="h-14 flex-1 rounded-2xl bg-rose-600 text-lg font-black text-white hover:bg-rose-700">
                            تأكيد الرفض
                          </Button>
                          <Button onClick={() => setIsRejecting(false)} variant="ghost" className="h-14 px-8 font-black text-slate-500">
                            إلغاء
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col sm:flex-row w-full gap-4 sm:gap-5">
                        <Button onClick={() => void handleApprove(selected)} className="h-14 sm:h-16 flex-[2] rounded-2xl sm:rounded-[1.8rem] bg-primary text-lg sm:text-xl font-black text-white shadow-2xl shadow-primary/30 hover:opacity-90">
                          اعتماد العملية
                        </Button>
                        <Button onClick={() => setIsRejecting(true)} variant="outline" className="h-14 sm:h-16 flex-1 rounded-2xl sm:rounded-[1.8rem] border-2 border-rose-100 text-base sm:text-lg font-black text-rose-600 hover:bg-rose-50">
                          رفض الطلب
                        </Button>
                      </div>
                    )
                  ) : (
                    <div
                      className={cn(
                        "flex items-center justify-between rounded-[1.8rem] border p-6",
                        selected.status === "paid"
                          ? "border-emerald-100 bg-emerald-50 text-emerald-900"
                          : "border-rose-100 bg-rose-50 text-rose-900",
                      )}
                    >
                      <div className="flex items-center gap-4">
                        {selected.status === "paid" ? <CheckCircle2 className="h-8 w-8 text-emerald-600" /> : <XCircle className="h-8 w-8 text-rose-600" />}
                        <div className="space-y-0.5">
                          <h5 className="text-sm font-black">{selected.status === "paid" ? "تم قبول المعاملة" : "المعاملة مرفوضة"}</h5>
                          <p className="text-[10px] font-bold opacity-60">
                            تاريخ المعالجة: {new Date(selected.processed_at || selected.created_at).toLocaleDateString("ar-EG")}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-widest">{selected.status === "paid" ? "SUCCESS" : "REJECTED"}</span>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
