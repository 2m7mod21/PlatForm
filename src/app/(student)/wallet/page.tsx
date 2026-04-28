"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  Wallet, 
  Smartphone, 
  History, 
  Plus, 
  ShieldCheck, 
  XCircle,
  Copy,
  Info,
  Loader2,
  Send,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  ArrowUpCircle,
  ArrowDownCircle,
  RefreshCw
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const ITEMS_PER_PAGE = 8;

// ── Locks body scroll and centers modal perfectly on all screen sizes ──────────
function ModalPortal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    const prevTouch = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    return () => {
      document.body.style.overflow = prev;
      document.body.style.touchAction = prevTouch;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ touchAction: "none" }}>
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 10 }}
        transition={{ type: "spring", damping: 30, stiffness: 340 }}
        className="relative z-10 w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl flex flex-col"
        style={{ maxHeight: "min(90dvh, 720px)", touchAction: "auto" }}
        onClick={e => e.stopPropagation()}
      >
        {children}
      </motion.div>
    </div>
  );
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("ar-EG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default function WalletPage() {
  const { profile } = useAuth();
  const supabase = createClient();
  
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRecharging, setIsRecharging] = useState(false);
  const [rechargeStep, setRechargeStep] = useState(1);
  const [rechargeAmount, setRechargeAmount] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilter] = useState<'all' | 'paid'>('all');

  const walletNumber = "01021481077";

  const [form, setForm] = useState({
    senderName: "",
    senderPhone: "",
    screenshot: null as File | null
  });

  useEffect(() => {
    if (profile) {
      setBalance(profile.wallet_balance || 0);
      fetchTransactions();
    }
  }, [profile?.id, supabase]);

  const fetchTransactions = async () => {
    if (!profile) return;
    const { data: payments } = await supabase
      .from('payments').select('*').eq('user_id', profile.id);
    const { data: walletTx } = await supabase
      .from('wallet_transactions').select('*').eq('user_id', profile.id);

    const unified = [
      ...(payments || []).map((p: any) => ({
        id: p.id,
        amount: p.amount_egp,
        status: p.status,
        created_at: p.created_at,
        type: p.metadata?.type === 'wallet_topup' ? 'deposit' : 'purchase',
        description: p.metadata?.type === 'wallet_topup' ? 'شحن رصيد المحفظة' : `دفع ثمن كورس: ${p.metadata?.course_title || 'كورس تعليمي'}`,
        source: 'payment'
      })),
      ...(walletTx || []).map((t: any) => ({
        id: t.id,
        amount: t.amount,
        status: 'paid',
        created_at: t.created_at,
        type: t.metadata?.type || t.type,
        description: t.description || (t.type === 'deposit' ? 'إيداع في المحفظة' : 'عملية في المحفظة'),
        source: 'transaction'
      }))
    ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setTransactions(unified);
    setLoading(false);
  };

  const handleRecharge = async () => {
    if (!profile || !rechargeAmount || !form.screenshot) return;
    setIsSubmitting(true);
    try {
      const fileExt = form.screenshot.name.split('.').pop();
      const fileName = `wallet-${profile.id}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from('payment_proofs').upload(fileName, form.screenshot);
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('payment_proofs').getPublicUrl(fileName);

      const { error: payError } = await supabase.from('payments').insert({
        user_id: profile.id,
        amount_egp: parseFloat(rechargeAmount),
        method: 'vodafone_cash',
        status: 'pending',
        metadata: {
          type: 'wallet_topup',
          sender_name: form.senderName,
          sender_phone: form.senderPhone,
          screenshot_url: publicUrl
        }
      });
      if (payError) throw payError;

      toast.success("تم إرسال طلب الشحن بنجاح! سيتم مراجعة الطلب وتحديث الرصيد فوراً. 🚀");
      setIsRecharging(false);
      setRechargeStep(1);
      setRechargeAmount("");
      setForm({ senderName: "", senderPhone: "", screenshot: null });
      fetchTransactions();
    } catch (err: any) {
      toast.error("فشل إرسال الطلب: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered & paginated transactions
  const filteredTx = useMemo(() => 
    filter === 'paid' ? transactions.filter(t => t.status === 'paid') : transactions,
    [transactions, filter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredTx.length / ITEMS_PER_PAGE));
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredTx.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredTx, currentPage]);

  const handleFilterChange = (f: 'all' | 'paid') => {
    setFilter(f);
    setCurrentPage(1);
  };

  if (loading && !profile) return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Loader2 className="w-10 h-10 text-[var(--primary)] animate-spin" />
    </div>
  );

  const statusConfig = {
    paid:    { label: 'مكتملة',       color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800' },
    pending: { label: 'جاري المراجعة', color: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800' },
    rejected:{ label: 'مرفوضة',       color: 'text-rose-600 bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-800' },
  } as const;

  return (
    <div className="min-h-screen w-full rtl pb-16 px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-10 animate-in fade-in duration-700" dir="rtl">

      {/* ── Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center shadow-lg shadow-[var(--primary)]/20 shrink-0">
              <Wallet className="w-5 h-5 sm:w-7 sm:h-7" />
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">المحفظة الإلكترونيه</h1>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300 font-bold">إدارة رصيدك، شحن الحساب، ومتابعة مدفوعاتك بأمان</p>
        </div>
        <Button
          onClick={() => setIsRecharging(true)}
          className="h-12 sm:h-14 px-6 sm:px-10 rounded-2xl bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] font-black shadow-xl gap-2 transition-all active:scale-95 text-base w-full sm:w-auto"
        >
          <Plus className="w-5 h-5" /> شحن الرصيد الآن
        </Button>
      </div>

      {/* ── Main grid ──────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">

        {/* Balance + Info */}
        <div className="lg:col-span-4 space-y-5">

          {/* Balance card */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 dark:from-[var(--primary-dark)] dark:to-[var(--primary)] rounded-3xl p-7 text-white shadow-2xl shadow-[var(--primary)]/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 blur-[60px] rounded-full" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/20 blur-[50px] rounded-full" />
            <div className="relative z-10 space-y-6">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-[0.3em] opacity-80">الرصيد المتاح</span>
                <Smartphone className="w-5 h-5 opacity-40" />
              </div>
              <div className="space-y-1">
                <div className="flex items-baseline gap-2">
                  <h2 className="text-5xl font-black tracking-tight tabular-nums">{balance.toLocaleString()}</h2>
                  <span className="text-base font-black opacity-80 uppercase tracking-widest">EGP</span>
                </div>
                <p className="opacity-80 text-xs font-bold text-slate-200">رصيدك المتاح حالياً للاشتراك في الكورس</p>
              </div>
              <div className="pt-4 border-t border-white/20 flex items-center justify-between">
                <div className="flex -space-x-3">
                  {[1,2,3].map(i => (
                    <div key={i} className="w-7 h-7 rounded-full bg-white/20 border-2 border-slate-800" />
                  ))}
                </div>
                <span className="text-[10px] font-black uppercase opacity-90">Verified System ✅</span>
              </div>
            </div>
          </div>

          {/* Why wallet */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2 flex-row-reverse text-sm">
              لماذا المحفظة؟ <Info className="w-4 h-4 text-[var(--primary)]" />
            </h3>
            <div className="space-y-3">
              {[
                { t: "سرعة في الاشتراك", d: "اشترك في أي كورس بضغطة واحدة دون انتظار مراجعة الإيصالات." },
                { t: "أمان كامل",        d: "رصيدك محمي ومسجل في سجلاتنا الرسمية بشكل دائم." },
                { t: "هدايا دورية",      d: "نقدم نقاطاً إضافية وهدايا عند شحن مبالغ محددة." }
              ].map((f, i) => (
                <div key={i} className="flex gap-3">
                  <div className="w-7 h-7 bg-[var(--primary-soft)] rounded-lg flex items-center justify-center shrink-0 text-[var(--primary)] font-black text-[10px]">{i+1}</div>
                  <div className="text-right">
                    <h4 className="font-black text-sm text-slate-900 dark:text-white leading-tight">{f.t}</h4>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{f.d}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Transactions */}
        <div className="lg:col-span-8 space-y-4">

          {/* Header + filter */}
          <div className="flex flex-col xs:flex-row items-start xs:items-center justify-between gap-3 px-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2 flex-row-reverse">
              سجل العمليات <History className="w-5 h-5 text-[var(--primary)]" />
            </h3>
            <div className="flex gap-2">
              {(['all','paid'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => handleFilterChange(f)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-widest border transition-all",
                    filter === f
                      ? "bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-glow)]"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700"
                  )}
                >
                  {f === 'all' ? 'الكل' : 'المقبولة'}
                </button>
              ))}
              <button
                onClick={() => { setLoading(true); fetchTransactions(); }}
                className="w-8 h-8 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center text-slate-400 hover:text-[var(--primary)] transition-colors"
                title="تحديث"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
            {loading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-7 h-7 text-[var(--primary)] animate-spin" />
              </div>
            ) : paginated.length === 0 ? (
              <div className="py-24 flex flex-col items-center gap-3 opacity-30">
                <Smartphone className="w-12 h-12 text-slate-300" />
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">لا يوجد سجل عمليات حالياً</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-50 dark:divide-slate-800">
                {paginated.map((tr, i) => {
                  const isDeposit = tr.type === 'deposit' || tr.type === 'coupon_redeem';
                  const sc = statusConfig[tr.status as keyof typeof statusConfig] ?? statusConfig.pending;
                  return (
                    <li key={tr.id || i} className="flex items-center gap-3 px-4 sm:px-6 py-3.5 hover:bg-slate-50/60 dark:hover:bg-slate-800/20 transition-colors">
                      {/* Icon */}
                      <div className={cn(
                        "w-9 h-9 rounded-xl flex items-center justify-center shrink-0",
                        tr.status === 'paid'
                          ? "bg-[var(--primary-soft)] text-[var(--primary)]"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-400"
                      )}>
                        {isDeposit
                          ? <ArrowDownCircle className="w-5 h-5" />
                          : <ArrowUpCircle className="w-5 h-5" />}
                      </div>

                      {/* Description */}
                      <div className="flex-1 min-w-0 text-right">
                        <p className="font-bold text-sm text-slate-900 dark:text-white truncate">{tr.description}</p>
                        <p className="text-[10px] font-medium text-slate-400 mt-0.5 tabular-nums leading-tight">
                          {formatDate(tr.created_at)}
                        </p>
                      </div>

                      {/* Amount */}
                      <div className={cn(
                        "font-black text-base tabular-nums shrink-0",
                        tr.status === 'paid'
                          ? (tr.amount > 0 ? "text-[var(--primary)]" : "text-rose-500")
                          : "text-slate-400"
                      )}>
                        {tr.amount > 0 ? '+' : ''}{tr.amount}
                        <span className="text-[10px] font-bold mr-0.5">ج.م</span>
                      </div>

                      {/* Status badge */}
                      <div className={cn(
                        "flex px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border shrink-0 whitespace-nowrap",
                        sc.color
                      )}>
                        {sc.label}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1 pt-1" dir="ltr">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 disabled:opacity-30 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                .reduce<(number | 'dot')[]>((acc, p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx-1] as number) > 1) acc.push('dot');
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, idx) =>
                  p === 'dot' ? (
                    <span key={`dot-${idx}`} className="w-8 h-8 flex items-center justify-center text-slate-400 text-sm">…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p as number)}
                      className={cn(
                        "w-8 h-8 rounded-lg border text-sm font-black transition-all",
                        currentPage === p
                          ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] shadow-md shadow-[var(--primary)]/20"
                          : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[var(--primary)] hover:text-[var(--primary)]"
                      )}
                    >
                      {p}
                    </button>
                  )
                )
              }

              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 disabled:opacity-30 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Count */}
          {filteredTx.length > 0 && (
            <p className="text-center text-[11px] text-slate-400 font-medium">
              عرض {Math.min((currentPage-1)*ITEMS_PER_PAGE+1, filteredTx.length)}–{Math.min(currentPage*ITEMS_PER_PAGE, filteredTx.length)} من {filteredTx.length} عملية
            </p>
          )}
        </div>
      </div>

      {/* ── Recharge Modal ──────────────────────────────────────────────────── */}
      <AnimatePresence>
        {isRecharging && (
          <ModalPortal
            onClose={() => { setIsRecharging(false); setRechargeStep(1); setRechargeAmount(""); setForm({ senderName:"", senderPhone:"", screenshot:null }); }}
          >
            {/* ── Fixed header (never scrolls) */}
            <div className="shrink-0 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between px-5 py-4">
                <button
                  onClick={() => { setIsRecharging(false); setRechargeStep(1); setRechargeAmount(""); setForm({ senderName:"", senderPhone:"", screenshot:null }); }}
                  className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-rose-50 hover:text-rose-500 transition-all active:scale-95"
                >
                  <XCircle className="w-5 h-5" />
                </button>
                <div className="text-right">
                  <h3 className="text-base font-black text-slate-900 dark:text-white leading-tight">شحن المحفظة ⚡</h3>
                  <div className="flex items-center justify-end gap-1.5 mt-1.5">
                    {[1,2].map(s => (
                      <div key={s} className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        rechargeStep === s ? "w-8 bg-[var(--primary)]" : "w-3 bg-slate-200 dark:bg-slate-700"
                      )} />
                    ))}
                    <span className="text-[10px] font-black text-slate-400 mr-1">
                      {rechargeStep === 1 ? 'الخطوة ١ / ٢' : 'الخطوة ٢ / ٢'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Scrollable content — only THIS div scrolls */}
            <div
              className="flex-1 overflow-y-auto overscroll-contain"
              style={{ WebkitOverflowScrolling: 'touch' } as React.CSSProperties}
              onTouchMove={e => e.stopPropagation()}
            >
              <div className="px-5 pt-5 space-y-4 pb-6">

                {/* Wallet number */}
                <div className="bg-[var(--primary)] text-white rounded-2xl p-4 flex items-center justify-between shadow-lg shadow-[var(--primary)]/25">
                  <button
                    onClick={() => { navigator.clipboard.writeText(walletNumber); toast.success('تم نسخ الرقم ✅'); }}
                    className="w-10 h-10 bg-white/15 hover:bg-white/25 rounded-xl flex items-center justify-center transition-all active:scale-95 shrink-0"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <div className="text-right">
                    <p className="text-[9px] font-black opacity-70 uppercase tracking-widest mb-1">رقم فودافون كاش للتحويل</p>
                    <span className="text-[1.6rem] font-black tracking-[0.12em] tabular-nums leading-none">{walletNumber}</span>
                  </div>
                </div>

                {/* Steps */}
                <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl p-4 space-y-3">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-right mb-1">خطوات الشحن</p>
                  {[
                    { n:"١", t:"حوّل المبلغ المطلوب للرقم أعلاه عبر فودافون كاش." },
                    { n:"٢", t:"احفظ رقم العملية من رسالة التأكيد." },
                    { n:"٣", t:"خذ لقطة شاشة واضحة لرسالة التأكيد." },
                    { n:"٤", t:"أدخل بياناتك وارفع الإيصال — سيُشحن رصيدك خلال ساعة. ⏱" },
                  ].map(s => (
                    <div key={s.n} className="flex items-start gap-3 flex-row-reverse">
                      <span className="w-6 h-6 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center text-[11px] font-black shrink-0 mt-0.5">{s.n}</span>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed text-right flex-1">{s.t}</p>
                    </div>
                  ))}
                </div>

                {/* Divider */}
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-100 dark:bg-slate-800" />
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                    {rechargeStep === 1 ? 'اختر المبلغ' : 'أدخل بياناتك'}
                  </span>
                  <div className="flex-1 h-px bg-slate-100 dark:bg-slate-800" />
                </div>

                {/* Step forms */}
                <AnimatePresence mode="wait">
                  {rechargeStep === 1 ? (
                    <motion.div key="s1" initial={{ opacity:0, x:16 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-16 }} transition={{ duration:0.18 }} className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest block text-right">المبلغ المراد شحنه</label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 dark:text-slate-600 font-black text-sm pointer-events-none select-none">EGP</span>
                          <Input
                            type="number"
                            inputMode="numeric"
                            value={rechargeAmount}
                            onChange={e => setRechargeAmount(e.target.value)}
                            className="h-14 pl-14 pr-4 rounded-2xl bg-slate-100 dark:bg-slate-800 border-2 border-transparent focus:border-[var(--primary)] font-black text-2xl text-right transition-all"
                            placeholder="0"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[50,100,250,500,1000,2000].map(amt => (
                          <button
                            key={amt}
                            onClick={() => setRechargeAmount(amt.toString())}
                            className={cn(
                              "h-11 rounded-xl font-black text-sm border-2 transition-all active:scale-95",
                              rechargeAmount === amt.toString()
                                ? "bg-[var(--primary)] text-white border-[var(--primary)] shadow-md shadow-[var(--primary)]/20"
                                : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                            )}
                          >{amt} ج.م</button>
                        ))}
                      </div>
                      <Button
                        onClick={() => setRechargeStep(2)}
                        disabled={!rechargeAmount || parseInt(rechargeAmount) <= 0}
                        className="w-full h-14 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-2xl font-black text-base shadow-xl shadow-[var(--primary)]/20 active:scale-95 transition-all disabled:opacity-40"
                      >
                        التالي ← إدخال بيانات التحويل
                      </Button>
                    </motion.div>
                  ) : (
                    <motion.div key="s2" initial={{ opacity:0, x:16 }} animate={{ opacity:1, x:0 }} exit={{ opacity:0, x:-16 }} transition={{ duration:0.18 }} className="space-y-4">

                      {/* Amount summary chip */}
                      <div className="flex items-center justify-between bg-[var(--primary-soft)] border border-[var(--primary-glow)] rounded-2xl px-4 py-3">
                        <button onClick={() => setRechargeStep(1)} className="text-[10px] font-black text-[var(--primary)] underline underline-offset-2 active:opacity-60">← تعديل</button>
                        <div className="text-right">
                          <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">المبلغ المختار</p>
                          <p className="text-lg font-black text-[var(--primary)] tabular-nums leading-tight">{rechargeAmount} <span className="text-xs">ج.م</span></p>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest block text-right">الاسم المسجل في المحفظة</label>
                        <Input
                          value={form.senderName}
                          onChange={e => setForm({...form, senderName: e.target.value})}
                          className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border-2 border-transparent focus:border-[var(--primary)] font-bold text-right placeholder:text-slate-400 transition-all"
                          placeholder="الاسم الثلاثي"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest block text-right">الرقم المحوَّل منه</label>
                        <Input
                          value={form.senderPhone}
                          onChange={e => setForm({...form, senderPhone: e.target.value})}
                          className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border-2 border-transparent focus:border-[var(--primary)] font-bold tracking-widest text-right placeholder:text-slate-400 transition-all"
                          placeholder="01XXXXXXXXX"
                          inputMode="tel"
                          dir="ltr"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest block text-right">صورة إيصال التحويل</label>
                        <div className={cn(
                          "relative border-2 border-dashed rounded-2xl p-5 transition-all text-center cursor-pointer",
                          form.screenshot
                            ? "border-[var(--primary)] bg-[var(--primary-soft)]"
                            : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40"
                        )}>
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            className="absolute inset-0 opacity-0 cursor-pointer z-10 w-full h-full"
                            onChange={e => setForm({...form, screenshot: e.target.files?.[0] || null})}
                          />
                          <ImageIcon className={cn("w-7 h-7 mx-auto mb-2", form.screenshot ? "text-[var(--primary)]" : "text-slate-400")} />
                          <p className={cn("text-xs font-black tracking-wide", form.screenshot ? "text-[var(--primary)]" : "text-slate-500")}>
                            {form.screenshot ? `✅ ${form.screenshot.name}` : "اضغط لاختيار أو التقاط صورة الإيصال"}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-3 pt-2">
                        <Button
                          onClick={() => setRechargeStep(1)}
                          variant="ghost"
                          className="h-12 px-5 font-black text-slate-500 hover:text-slate-700 shrink-0 rounded-xl"
                        >
                          رجوع
                        </Button>
                        <Button
                          onClick={handleRecharge}
                          disabled={isSubmitting || !form.screenshot || !form.senderName || !form.senderPhone}
                          className="flex-1 h-12 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-2xl font-black gap-2 shadow-xl shadow-[var(--primary)]/20 active:scale-95 transition-all disabled:opacity-40"
                        >
                          {isSubmitting
                            ? <><Loader2 className="w-4 h-4 animate-spin" /> جاري الإرسال...</>
                            : <><Send className="w-4 h-4" /> إرسال للمراجعة</>
                          }
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </ModalPortal>
        )}
      </AnimatePresence>
    </div>
  );
}
