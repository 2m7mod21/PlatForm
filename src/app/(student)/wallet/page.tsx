"use client";

import React, { useState, useEffect } from "react";
import { 
  Wallet, 
  Smartphone, 
  History, 
  Plus, 
  ShieldCheck, 
  Clock, 
  CheckCircle2, 
  XCircle,
  Copy,
  Info,
  Loader2,
  ChevronRight,
  ChevronLeft,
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

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6; // عدد السجلات في كل صفحة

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
  }, [profile?.id]);

  const fetchTransactions = async () => {
    if (!profile) return;
    
    const { data: payments, error: payError } = await supabase
      .from('payments')
      .select('*')
      .eq('user_id', profile.id);

    const { data: walletTx, error: txError } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', profile.id);

    if (payError) console.error("Payments fetch error:", payError);
    if (txError) console.error("Wallet transactions fetch error:", txError);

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

  // Pagination Logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentTransactions = transactions.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(transactions.length / itemsPerPage);

  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  const handleRecharge = async () => {
    if (!profile || !rechargeAmount || !form.screenshot) return;
    setIsSubmitting(true);
    try {
      const fileExt = form.screenshot.name.split('.').pop();
      const fileName = `wallet-${profile.id}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('payment_proofs')
        .upload(fileName, form.screenshot);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('payment_proofs')
        .getPublicUrl(fileName);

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 py-6 md:py-10 rtl transition-all" dir="rtl">
      
      {/* Premium Header - Responsive Stacking */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-4 text-center lg:text-right">
          <div className="flex flex-col sm:flex-row items-center gap-4 justify-center lg:justify-start">
             <div className="w-14 h-14 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center shadow-xl shadow-[var(--primary)]/20">
                <Wallet className="w-8 h-8" />
             </div>
             <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tight">المحفظة الإلكترونية</h1>
          </div>
          <p className="text-slate-600 dark:text-slate-400 font-medium max-w-2xl mx-auto lg:mx-0">
            إدارة رصيدك، شحن الحساب، ومتابعة مدفوعاتك بكل سهولة وأمان. اشترك في كورساتك بضغطة واحدة.
          </p>
        </div>
        <Button 
          onClick={() => setIsRecharging(true)} 
          className="w-full lg:w-auto h-14 md:h-16 px-8 rounded-2xl bg-[var(--primary)] hover:scale-[1.02] active:scale-95 text-[var(--primary-foreground)] font-bold shadow-lg shadow-[var(--primary)]/20 gap-3 text-lg transition-all group"
        >
           <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform" /> شحن الرصيد الآن
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
         {/* Balance Card Section */}
         <div className="lg:col-span-4 space-y-6">
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 dark:from-[var(--primary-dark)] dark:to-[var(--primary)] rounded-[2.5rem] p-8 md:p-10 text-white shadow-2xl relative overflow-hidden group border border-white/5">
               <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 blur-[50px] rounded-full" />
               <div className="relative z-10 space-y-8">
                  <div className="flex items-center justify-between">
                     <span className="text-[10px] font-black uppercase tracking-widest opacity-70">الرصيد المتاح</span>
                     <Smartphone className="w-5 h-5 opacity-50" />
                  </div>
                  <div className="space-y-1">
                     <div className="flex items-baseline gap-2">
                        <h2 className="text-5xl md:text-6xl font-black tracking-tighter tabular-nums">{balance.toLocaleString()}</h2>
                        <span className="text-lg font-bold opacity-80">EGP</span>
                     </div>
                     <p className="text-sm opacity-70 font-medium">جاهز للاستخدام في أي وقت</p>
                  </div>
                  <div className="pt-6 border-t border-white/10 flex items-center justify-between">
                     <span className="text-[10px] font-black uppercase tracking-widest px-3 py-1 bg-white/10 rounded-full">حساب موثق ✅</span>
                     <div className="flex -space-x-2">
                        <div className="w-7 h-7 rounded-full bg-blue-500 border-2 border-slate-800" />
                        <div className="w-7 h-7 rounded-full bg-purple-500 border-2 border-slate-800" />
                     </div>
                  </div>
               </div>
            </div>

            {/* Why Wallet Section - Hidden on very small screens or made compact */}
            <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-5">
               <h3 className="font-black text-slate-900 dark:text-white flex items-center gap-2 justify-end">مميزات المحفظة <Info className="w-4 h-4 text-[var(--primary)]" /></h3>
               <div className="space-y-4">
                  {[
                     { t: "سرعة الاشتراك", d: "تفعيل فوري للكورسات." },
                     { t: "أمان تام", d: "تشفير كامل لجميع العمليات." },
                     { t: "هدايا شحن", d: "بونص إضافي عند الشحن بمبالغ كبيرة." }
                  ].map((f, i) => (
                     <div key={i} className="flex gap-4 flex-row-reverse text-right">
                        <div className="w-8 h-8 bg-[var(--primary-soft)] rounded-lg flex items-center justify-center shrink-0 text-[var(--primary)] font-black text-xs">{i+1}</div>
                        <div>
                           <h4 className="font-bold text-sm text-slate-900 dark:text-white">{f.t}</h4>
                           <p className="text-xs text-slate-500 dark:text-slate-400">{f.d}</p>
                        </div>
                     </div>
                  ))}
               </div>
            </div>
         </div>

         {/* Transactions Side - Simplified for performance */}
         <div className="lg:col-span-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-2">
               <div className="flex gap-2 order-2 sm:order-1">
                  <div className="px-4 py-2 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] text-[10px] font-black uppercase border border-[var(--primary-glow)]">العمليات</div>
                  <div className="px-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-400 text-[10px] font-black border border-slate-100 dark:border-slate-800">الفلاتر</div>
               </div>
               <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-3 order-1 sm:order-2">
                  سجل العمليات الأخير <History className="w-5 h-5 text-[var(--primary)]" />
               </h3>
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
               {/* Mobile View: Cards / Desktop View: Simplified Table */}
               <div className="block w-full overflow-x-auto overflow-y-hidden">
                  <table className="w-full text-right border-collapse">
                     <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-500">
                        <tr>
                           <th className="px-6 py-4 font-bold text-xs uppercase tracking-widest">العملية</th>
                           <th className="px-4 py-4 font-bold text-xs uppercase tracking-widest">المبلغ</th>
                           <th className="px-4 py-4 font-bold text-xs uppercase tracking-widest hidden sm:table-cell">التاريخ</th>
                           <th className="px-6 py-4 font-bold text-xs uppercase tracking-widest">الحالة</th>
                        </tr>
                     </thead>
                     <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                        {currentTransactions.map((tr, i) => (
                           <tr key={tr.id || i} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition-colors">
                              <td className="px-6 py-5">
                                 <div className="flex items-center gap-3">
                                    <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center shrink-0", tr.type === 'deposit' ? "bg-emerald-100 text-emerald-600" : "bg-blue-100 text-blue-600")}>
                                       {tr.type === 'deposit' ? <Plus className="w-4 h-4" /> : <Smartphone className="w-4 h-4" />}
                                    </div>
                                    <div>
                                       <p className="font-bold text-slate-900 dark:text-white text-sm line-clamp-1">{tr.description}</p>
                                       <p className="text-[9px] font-medium text-slate-400 sm:hidden">
                                          {new Date(tr.created_at).toLocaleDateString('ar-EG')}
                                       </p>
                                    </div>
                                 </div>
                              </td>
                              <td className="px-4 py-5">
                                 <span className={cn("font-black tabular-nums text-sm", tr.status === 'paid' ? (tr.amount > 0 ? "text-emerald-500" : "text-rose-500") : "text-slate-400")}>
                                    {tr.amount > 0 ? '+' : ''}{tr.amount}
                                 </span>
                              </td>
                              <td className="px-4 py-5 hidden sm:table-cell">
                                 <span className="text-xs font-medium text-slate-500 tabular-nums">
                                    {new Date(tr.created_at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })}
                                 </span>
                              </td>
                              <td className="px-6 py-5">
                                 <div className={cn("inline-flex px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-tighter", 
                                    tr.status === 'paid' ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : 
                                    tr.status === 'pending' ? "bg-amber-50 text-amber-600 border border-amber-100 animate-pulse" : 
                                    "bg-rose-50 text-rose-600 border border-rose-100"
                                 )}>
                                    {tr.status === 'paid' ? 'تمت' : tr.status === 'pending' ? 'مراجعة' : 'مرفوض'}
                                 </div>
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>

                  {transactions.length === 0 && (
                     <div className="py-20 text-center flex flex-col items-center gap-4 opacity-40">
                        <History className="w-12 h-12 text-slate-300" />
                        <p className="font-bold text-sm">لا توجد عمليات مسجلة</p>
                     </div>
                  )}
               </div>

               {/* Simple Pagination Control < 1 2 3 > */}
               {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-2 py-6 border-t border-slate-50 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/50">
                     <button 
                        onClick={() => currentPage > 1 && paginate(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30 transition-all"
                     >
                        <ChevronRight className="w-5 h-5" />
                     </button>
                     
                     <div className="flex items-center gap-1">
                        {Array.from({ length: totalPages }, (_, i) => (
                           <button
                              key={i + 1}
                              onClick={() => paginate(i + 1)}
                              className={cn(
                                 "w-8 h-8 rounded-lg text-xs font-black transition-all",
                                 currentPage === i + 1 
                                 ? "bg-[var(--primary)] text-white shadow-md shadow-[var(--primary)]/20" 
                                 : "text-slate-400 hover:bg-white dark:hover:bg-slate-800"
                              )}
                           >
                              {i + 1}
                           </button>
                        ))}
                     </div>

                     <button 
                        onClick={() => currentPage < totalPages && paginate(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="p-2 rounded-lg hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30 transition-all"
                     >
                        <ChevronLeft className="w-5 h-5" />
                     </button>
                  </div>
               )}
            </div>
         </div>
      </div>

      {/* Recharge Modal - Improved Responsiveness */}
      <AnimatePresence>
         {isRecharging && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 text-right">
               <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsRecharging(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
               
               <motion.div 
                  initial={{ opacity: 0, scale: 0.95, y: 20 }} 
                  animate={{ opacity: 1, scale: 1, y: 0 }} 
                  exit={{ opacity: 0, scale: 0.95, y: 20 }} 
                  className="bg-white dark:bg-slate-950 w-full max-w-3xl max-h-[90vh] rounded-[2rem] shadow-2xl overflow-hidden relative z-10 flex flex-col md:flex-row-reverse"
               >
                  
                  {/* Modal Sidebar - Desktop only or top on mobile */}
                  <div className="w-full md:w-[35%] bg-slate-50 dark:bg-slate-900/50 p-6 md:p-8 space-y-6 overflow-y-auto">
                     <div className="space-y-2">
                        <h4 className="text-lg font-black text-slate-900 dark:text-white">خطوات الشحن ⚡</h4>
                        <p className="text-xs font-medium text-slate-500">اتبع التعليمات لتحديث رصيدك.</p>
                     </div>
                     
                     <div className="space-y-3">
                        {[
                           "حول المبلغ إلى الرقم الموضح.",
                           "انسخ رقم العملية بعد التحويل.",
                           "ارفع لقطة شاشة واضحة.",
                           "يتم التفعيل خلال ساعة عمل."
                        ].map((s, i) => (
                           <div key={i} className="flex gap-3 flex-row-reverse text-right">
                              <span className="w-5 h-5 rounded bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center text-[10px] font-black shrink-0">{i+1}</span>
                              <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400">{s}</p>
                           </div>
                        ))}
                     </div>

                     <div className="bg-[var(--primary)] text-white p-4 rounded-xl shadow-lg space-y-1">
                        <p className="text-[9px] font-black opacity-80 uppercase tracking-widest">رقم فودافون كاش</p>
                        <div className="flex items-center justify-between">
                           <span className="text-lg font-black tracking-tighter">{walletNumber}</span>
                           <button onClick={() => { navigator.clipboard.writeText(walletNumber); toast.success('تم نسخ الرقم'); }} className="p-1.5 bg-white/20 rounded-md hover:bg-white/30 transition-all"><Copy className="w-4 h-4" /></button>
                        </div>
                     </div>
                  </div>

                  {/* Modal Main Form */}
                  <div className="flex-1 p-6 md:p-10 space-y-8 overflow-y-auto">
                     <div className="flex items-center justify-between flex-row-reverse">
                        <h3 className="text-xl font-black text-slate-900 dark:text-white">طلب شحن رصيد</h3>
                        <button onClick={() => setIsRecharging(false)} className="p-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 hover:text-rose-500 transition-all"><XCircle className="w-5 h-5" /></button>
                     </div>

                     <AnimatePresence mode="wait">
                        {rechargeStep === 1 ? (
                           <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                              <div className="space-y-3 text-right">
                                 <label className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase mr-1">مبلغ الشحن (EGP)</label>
                                 <div className="relative">
                                    <Input 
                                      type="number" 
                                      value={rechargeAmount} 
                                      onChange={e => setRechargeAmount(e.target.value)}
                                      className="h-14 md:h-16 pr-6 pl-14 rounded-xl bg-slate-50 dark:bg-slate-900 border-none font-black text-2xl text-right focus:ring-2 focus:ring-[var(--primary)]/20"
                                      placeholder="0.00"
                                    />
                                    <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 font-bold">ج.م</span>
                                 </div>
                              </div>
                              <div className="grid grid-cols-3 gap-2">
                                 {[100, 250, 500].map(amt => (
                                    <button key={amt} onClick={() => setRechargeAmount(amt.toString())} className={cn("h-10 rounded-lg text-xs font-black border transition-all", rechargeAmount === amt.toString() ? "bg-[var(--primary)] text-white border-[var(--primary)] shadow-md" : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700")}>
                                       {amt} ج.م
                                    </button>
                                 ))}
                              </div>
                              <Button onClick={() => setRechargeStep(2)} disabled={!rechargeAmount || parseInt(rechargeAmount) <= 0} className="w-full h-14 bg-[var(--primary)] hover:opacity-90 rounded-xl font-black gap-2">التالي: بيانات التحويل</Button>
                           </motion.div>
                        ) : (
                           <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5 text-right">
                              <div className="space-y-1.5">
                                 <label className="text-[10px] font-black text-slate-500 mr-1">اسم المحول (كما هو مسجل)</label>
                                 <Input value={form.senderName} onChange={e => setForm({...form, senderName: e.target.value})} className="h-12 rounded-lg bg-slate-50 dark:bg-slate-900 border-none text-right font-bold" placeholder="الاسم بالكامل" />
                              </div>
                              <div className="space-y-1.5">
                                 <label className="text-[10px] font-black text-slate-500 mr-1">رقم المحفظة المحول منها</label>
                                 <Input value={form.senderPhone} onChange={e => setForm({...form, senderPhone: e.target.value})} className="h-12 rounded-lg bg-slate-50 dark:bg-slate-900 border-none text-right font-bold" placeholder="01XXXXXXXXX" dir="ltr" />
                              </div>
                              <div className="space-y-1.5">
                                 <label className="text-[10px] font-black text-slate-500 mr-1">إيصال العملية</label>
                                 <div className="relative border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-6 hover:bg-slate-50 dark:hover:bg-slate-900 transition-all text-center group cursor-pointer">
                                    <input type="file" className="absolute inset-0 opacity-0 cursor-pointer z-10" onChange={e => setForm({...form, screenshot: e.target.files?.[0] || null})} />
                                    <ImageIcon className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                                    <p className="text-[10px] font-bold text-slate-500 truncate">{form.screenshot ? form.screenshot.name : "اضغط لرفع صورة الإيصال"}</p>
                                 </div>
                              </div>
                              <div className="flex gap-3 pt-4">
                                 <Button onClick={() => setRechargeStep(1)} variant="ghost" className="flex-1 h-12 font-bold text-slate-400">رجوع</Button>
                                 <Button onClick={handleRecharge} disabled={isSubmitting || !form.screenshot || !form.senderName} className="flex-[2] h-12 bg-[var(--primary)] hover:opacity-90 rounded-xl font-black gap-2">
                                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} إرسال الطلب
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
