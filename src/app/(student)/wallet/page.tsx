"use client";

import React, { useState, useEffect } from "react";
import { 
  Wallet, 
  Smartphone, 
  History, 
  Plus, 
  ArrowUpRight, 
  ArrowDownLeft, 
  ShieldCheck, 
  Clock, 
  CheckCircle2, 
  XCircle,
  Copy,
  Info,
  Loader2,
  ChevronRight,
  Send,
  Image as ImageIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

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

  const walletNumber = "01021481077"; // Dynamic from config later

  const [form, setForm] = useState({
    senderName: "",
    senderPhone: "",
    screenshot: null as File | null
  });

  useEffect(() => {
    if (profile) {
      setBalance(profile.wallet_balance || 0);
      fetchTransactions();

      // Data fetching without realtime subscriptions to save connections
    }
  }, [profile?.id, supabase]);

  const fetchTransactions = async () => {
    if (!profile) return;
    
    // Fetch from payments table (Vodafone Cash requests)
    const { data: payments, error: payError } = await supabase
      .from('payments')
      .select('*')
      .eq('user_id', profile.id);

    // Fetch from wallet_transactions table (Manual admin updates, coupons, etc.)
    const { data: walletTx, error: txError } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', profile.id);

    if (payError) console.error("Payments fetch error:", payError);
    if (txError) console.error("Wallet transactions fetch error:", txError);

    // Unify both into a single sorted list
    const unified = [
      ...(payments || []).map((p: any) => ({
        id: p.id,
        amount: p.amount_egp,
        status: p.status, // paid, pending, rejected
        created_at: p.created_at,
        type: p.metadata?.type === 'wallet_topup' ? 'deposit' : 'purchase',
        description: p.metadata?.type === 'wallet_topup' ? 'شحن رصيد المحفظة' : `دفع ثمن كورس: ${p.metadata?.course_title || 'كورس تعليمي'}`,
        source: 'payment'
      })),
      ...(walletTx || []).map((t: any) => ({
        id: t.id,
        amount: t.amount,
        status: 'paid', // Wallet transactions are historical successes
        created_at: t.created_at,
        type: t.metadata?.type || t.type, // 'deposit', 'withdrawal', 'purchase', 'refund', 'coupon_redeem'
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
      // 1. Upload Screenshot
      const fileExt = form.screenshot.name.split('.').pop();
      const fileName = `wallet-${profile.id}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('payment_proofs')
        .upload(fileName, form.screenshot);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('payment_proofs')
        .getPublicUrl(fileName);

      // 2. Create Payment Record (Type: Wallet Top-up)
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

  if (loading && !profile) return (
     <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[var(--primary)] animate-spin" />
     </div>
  );

  return (
    <div className="space-y-10 pb-20 rtl animate-in fade-in duration-700" dir="rtl">
      
      {/* Premium Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-2">
          <div className="flex items-center gap-4 text-right">
             <div className="w-12 h-12 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center shadow-lg shadow-[var(--primary)]/20">
                <Wallet className="w-7 h-7" />
             </div>
             <h1 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tight">المحفظة الإلكترونيه</h1>
          </div>
          <p className="text-slate-700 dark:text-slate-300 font-bold text-right">إدارة رصيدك، شحن الحساب، ومتابعة مدفوعاتك بكل سهولة وأمان. إدفع دون الانتظار للقبول</p>
        </div>
        <Button onClick={() => setIsRecharging(true)} className="h-16 px-10 rounded-[1.8rem] bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] font-black shadow-2xl shadow-[var(--primary)]/10 gap-3 text-lg transition-all active:scale-95 group">
           <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform" /> شحن الرصيد الآن
        </Button>
      </div>

      <div className="grid lg:grid-cols-12 gap-8">
         {/* Balance Card Section */}
         <div className="lg:col-span-4 space-y-8">
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 dark:from-[var(--primary-dark)] dark:to-[var(--primary)] rounded-[3rem] p-10 text-white shadow-2xl shadow-[var(--primary)]/20 relative overflow-hidden group border border-slate-700/50">
               <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 blur-[60px] rounded-full group-hover:scale-150 transition-transform duration-1000" />
               <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/20 blur-[50px] rounded-full" />
               
               <div className="relative z-10 space-y-10">
                  <div className="flex items-center justify-between">
                     <span className="text-[11px] font-black uppercase tracking-[0.3em] opacity-90 text-white">الرصيد المتاح</span>
                     <Smartphone className="w-6 h-6 opacity-50 text-white" />
                  </div>
                  <div className="space-y-2">
                     <div className="flex items-baseline gap-2">
                        <h2 className="text-6xl font-black tracking-tight tabular-nums text-white">{balance.toLocaleString()}</h2>
                        <span className="text-lg font-black opacity-90 uppercase tracking-widest text-white">EGP</span>
                     </div>
                     <p className="opacity-90 text-sm font-bold font-cairo text-slate-200">رصيدك المتاح حالياً للاشتراك في الكورس</p>
                  </div>
                  <div className="pt-6 border-t border-white/20 flex items-center justify-between">
                     <div className="flex -space-x-4">
                        {[1, 2, 3].map(i => (
                           <div key={i} className="w-8 h-8 rounded-full bg-white/20 border-2 border-slate-800" />
                        ))}
                     </div>
                     <span className="text-[11px] font-black uppercase opacity-100 text-white">Verified System ✅</span>
                  </div>
               </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] p-8 border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
               <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2 flex-row-reverse">لماذا المحفظة؟ <Info className="w-4 h-4 text-[var(--primary)]" /></h3>
               <div className="space-y-4">
                  {[
                     { t: "سرعة في الاشتراك", d: "اشترك في أي كورس بضغطة واحدة دون انتظار مراجعة الإيصالات." },
                     { t: "أمان كامل", d: "رصيدك محمي ومسجل في سجلاتنا الرسمية بشكل دائم." },
                     { t: "هدايا دورية", d: "نقدم نقاطاً إضافية وهدايا عند شحن مبالغ محددة في المحفظة." }
                  ].map((f, i) => (
                     <div key={i} className="flex gap-4">
                        <div className="w-8 h-8 bg-[var(--primary-soft)] rounded-lg flex items-center justify-center shrink-0 text-[var(--primary)] font-black text-[10px]">{i+1}</div>
                        <div className="text-right">
                           <h4 className="font-black text-sm text-slate-900 dark:text-white leading-tight">{f.t}</h4>
                           <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{f.d}</p>
                        </div>
                     </div>
                  ))}
               </div>
            </div>
         </div>

         {/* Transactions Side */}
         <div className="lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between px-2 flex-row-reverse">
               <h3 className="text-xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-3 text-right">سجل العمليات الأخير <History className="w-5 h-5 text-[var(--primary)]" /></h3>
               <div className="flex gap-2">
                  <div className="px-4 py-2 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] text-[10px] font-black uppercase tracking-widest border border-[var(--primary-glow)]">المقبولة</div>
                  <div className="px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-400 text-[10px] font-black uppercase tracking-widest border border-slate-100 dark:border-slate-800">الكل</div>
               </div>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-[3rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
               <div className="overflow-x-auto no-scrollbar">
                  <table className="w-full text-right">
                     <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                           <th className="px-8 py-5 font-black uppercase tracking-widest text-[10px]">العملية</th>
                           <th className="px-6 py-5 font-black uppercase tracking-widest text-[10px]">المبلغ</th>
                           <th className="px-6 py-5 font-black uppercase tracking-widest text-[10px]">التاريخ</th>
                           <th className="px-8 py-5 font-black uppercase tracking-widest text-[10px]">الحالة</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-50 dark:divide-slate-800 font-medium">
                        {transactions.map((tr, i) => (
                           <tr key={tr.id || i} className="group hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors text-right">
                              <td className="px-8 py-6">
                                 <div className="flex items-center gap-4 flex-row-reverse">
                                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border", tr.status === 'paid' ? "bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-glow)]" : "bg-slate-50 text-slate-400 border-slate-100")}>
                                       {tr.type === 'deposit' || tr.type === 'coupon_redeem' ? <Plus className="w-5 h-5" /> : <Smartphone className="w-5 h-5" />}
                                    </div>
                                    <div className="text-right">
                                       <p className="font-black text-slate-900 dark:text-white text-sm">{tr.description}</p>
                                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{tr.id.split('-')[0].toUpperCase()}</p>
                                    </div>
                                 </div>
                              </td>
                              <td className="px-6 py-6">
                                 <div className={cn("font-black text-lg tabular-nums text-right", tr.status === 'paid' ? (tr.amount > 0 ? "text-[var(--primary)]" : "text-rose-600") : "text-slate-500")}>
                                    {tr.amount > 0 ? '+' : ''}{tr.amount} <span className="text-[10px] font-black mr-1">ج.م</span>
                                 </div>
                              </td>
                              <td className="px-6 py-6 text-right">
                                 <div className="text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums uppercase">
                                    {new Date(tr.created_at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric', year: 'numeric' })}
                                 </div>
                              </td>
                              <td className="px-8 py-6 text-right">
                                 <div className={cn("inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border", 
                                    tr.status === 'paid' ? "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800" : 
                                    tr.status === 'pending' ? "bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800 animate-pulse" : 
                                    "bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-400 border-rose-200 dark:border-rose-800"
                                 )}>
                                    {tr.status === 'paid' ? 'مكتملة' : tr.status === 'pending' ? 'جاري المراجعة' : 'مرفوضة'}
                                 </div>
                              </td>
                           </tr>
                        ))}
                        {transactions.length === 0 && (
                           <tr>
                              <td colSpan={4} className="px-8 py-32 text-center">
                                 <div className="flex flex-col items-center gap-4 grayscale opacity-30">
                                    <Smartphone className="w-16 h-16 text-slate-200" />
                                    <p className="font-black text-slate-400 uppercase tracking-widest text-xs">لا يوجد سجل عمليات متاح حالياً</p>
                                 </div>
                              </td>
                           </tr>
                        )}
                     </tbody>
                  </table>
               </div>
            </div>
         </div>
      </div>

      {/* Recharge Modal */}
      <AnimatePresence>
         {isRecharging && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 text-right">
               <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsRecharging(false)} className="absolute inset-0 bg-slate-900/80 backdrop-blur-md" />
               <motion.div initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }} className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-[3rem] shadow-2xl overflow-hidden relative z-10 flex flex-col md:flex-row-reverse">
                  
                  {/* Sidebar Info */}
                  <div className="w-full md:w-[40%] bg-slate-50 dark:bg-slate-950 border-r border-slate-100 dark:border-slate-800 p-10 space-y-8">
                     <div className="space-y-2">
                        <h4 className="text-xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">خطوات الشحن ⚡</h4>
                        <p className="text-sm font-bold text-slate-600 dark:text-slate-300 leading-relaxed">يرجى اتباع الخطوات بدقة لضمان شحن رصيدك في أسرع وقت.</p>
                     </div>
                     
                     <div className="space-y-4 pt-4">
                        {[
                           "حول المبلغ المطلوب إلى الرقم الموضح.",
                           "تأكد من نسخ الرقم ورقم العملية.",
                           "ارفع لقطة شاشة واضحة للتحويل.",
                           "انتظر مراجعة الإدارة (خلال ساعة)."
                        ].map((s, i) => (
                           <div key={i} className="flex gap-4 flex-row-reverse">
                              <span className="w-6 h-6 rounded-lg bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center text-[10px] font-black shrink-0">{i+1}</span>
                              <p className="text-xs font-bold text-slate-600 dark:text-slate-400 leading-relaxed">{s}</p>
                           </div>
                        ))}
                     </div>

                     <div className="bg-[var(--primary)] text-white p-5 rounded-2xl shadow-xl space-y-1 relative overflow-hidden border border-[var(--primary-dark)]">
                        <div className="absolute inset-0 bg-black/10 pointer-events-none" />
                        <p className="text-xs font-black opacity-90 uppercase tracking-widest relative z-10">رقم التحويل</p>
                        <div className="flex items-center justify-between relative z-10">
                           <span className="text-xl font-black tracking-widest tabular-nums leading-none">{walletNumber}</span>
                           <button onClick={() => { navigator.clipboard.writeText(walletNumber); toast.success('تم النسخ'); }} className="w-8 h-8 bg-white/10 hover:bg-white/20 rounded-lg flex items-center justify-center transition-all"><Copy className="w-4 h-4" /></button>
                        </div>
                     </div>
                  </div>

                  {/* Form Side */}
                  <div className="flex-1 p-10 md:p-14 space-y-10">
                     <div className="flex items-center justify-between flex-row-reverse">
                        <div className="space-y-1 text-right">
                           <h3 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter uppercase leading-none">شحن المحفظة</h3>
                           <p className="text-[10px] font-black text-[var(--primary)] uppercase tracking-widest mt-2">{rechargeStep === 1 ? 'تحديد المبلغ' : 'بيانات التحويل'}</p>
                        </div>
                        <button onClick={() => setIsRecharging(false)} className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center hover:bg-rose-50 hover:text-rose-500 transition-all"><XCircle className="w-6 h-6 shrink-0" /></button>
                     </div>

                     <AnimatePresence mode="wait">
                        {rechargeStep === 1 ? (
                           <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
                              <div className="space-y-3 text-right">
                                 <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest mr-2 leading-none">حدد مبلغ الشحن (ج.م)</label>
                                 <div className="relative group">
                                    <span className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 font-black text-xl group-focus-within:text-[var(--primary)] transition-colors">EGP</span>
                                    <Input 
                                      type="number" 
                                      value={rechargeAmount} 
                                      onChange={e => setRechargeAmount(e.target.value)}
                                      className="h-16 pl-20 pr-8 rounded-2xl bg-slate-50 dark:bg-slate-950 border-none font-black text-3xl tracking-tight focus:ring-4 focus:ring-[var(--primary)]/5 transition-all text-right"
                                      placeholder="0.00"
                                    />
                                 </div>
                              </div>
                              <div className="grid grid-cols-3 gap-3">
                                 {[100, 250, 500].map(amt => (
                                    <button key={amt} onClick={() => setRechargeAmount(amt.toString())} className={cn("h-12 rounded-xl font-black text-sm border-2 transition-all", rechargeAmount === amt.toString() ? "bg-[var(--primary)] text-white border-[var(--primary)] shadow-lg shadow-[var(--primary)]/20" : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[var(--primary-glow)]")}>
                                       {amt} ج.م
                                    </button>
                                 ))}
                              </div>
                              <Button onClick={() => setRechargeStep(2)} disabled={!rechargeAmount || parseInt(rechargeAmount) <= 0} className="w-full h-16 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-2xl font-black text-lg gap-3 shadow-2xl shadow-[var(--primary)]/20 active:scale-95 transition-all outline-none">تأكيد المبلغ والاستمرار</Button>
                           </motion.div>
                        ) : (
                           <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6 text-right">
                              <div className="space-y-2">
                                 <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest mr-2 leading-none text-right block">الاسم المسجل في المحفظة</label>
                                 <Input value={form.senderName} onChange={e => setForm({...form, senderName: e.target.value})} className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border-none font-bold text-right text-slate-900 dark:text-white placeholder:text-slate-400" placeholder="الاسم ثلاثي" />
                              </div>
                              <div className="space-y-2">
                                 <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest mr-2 leading-none text-right block">الرقم المحول منه</label>
                                 <Input value={form.senderPhone} onChange={e => setForm({...form, senderPhone: e.target.value})} className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border-none font-bold tracking-widest text-right text-slate-900 dark:text-white placeholder:text-slate-400" placeholder="01XXX..." dir="ltr" />
                              </div>
                              <div className="space-y-2">
                                 <label className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest mr-2 leading-none text-right block">صورة إيصال التحويل</label>
                                 <div className="relative border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-8 hover:bg-slate-50/50 dark:hover:bg-slate-800/50 hover:border-[var(--primary)] transition-all text-center group cursor-pointer bg-slate-50 dark:bg-slate-900">
                                    <input type="file" className="absolute inset-0 opacity-0 cursor-pointer z-10" onChange={e => setForm({...form, screenshot: e.target.files?.[0] || null})} />
                                    <ImageIcon className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto mb-2 group-hover:scale-110 transition-transform" />
                                    <p className="text-xs font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest leading-none">{form.screenshot ? form.screenshot.name : "انقر لرفع الإيصال"}</p>
                                 </div>
                              </div>
                              <div className="flex gap-3 pt-4">
                                 <Button onClick={() => setRechargeStep(1)} variant="ghost" className="h-14 px-8 font-black text-slate-400">رجوع</Button>
                                 <Button onClick={handleRecharge} disabled={isSubmitting || !form.screenshot || !form.senderName} className="flex-1 h-14 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-2xl font-black text-lg gap-3 shadow-2xl shadow-[var(--primary)]/20 active:scale-95 transition-all outline-none">
                                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 ml-1" />} إرسال الطلب للمراجعة
                                 </Button>
                              </div>
                           </motion.div>
                        )}
                     </AnimatePresence>
                  </div>
               </motion.div>
            </div>
         )}
      </AnimatePresence>
    </div>
  );
}
