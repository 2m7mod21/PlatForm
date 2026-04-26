"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  Ticket, Plus, Trash2, Search, Copy, CheckCircle2, Clock, 
  Users, Zap, ShieldCheck, X, Loader2, Calendar, AlertCircle, ArrowUpRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

export default function AdminCouponsPage() {
  const supabase = createClient();
  const [coupons, setCoupons] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState("");

  const [formData, setFormData] = useState({
    code: "",
    type: "discount",
    value: 0,
    maxUses: 100,
    courseId: "all",
    expiresAt: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [{ data: couponData }, { data: courseData }] = await Promise.all([
        supabase.from('coupons').select('id, code, discount_type, discount_value, max_uses, used_count, expires_at, course_id, created_at').order('created_at', { ascending: false }),
        supabase.from('courses').select('id, title').eq('status', 'published')
      ]);
      setCoupons(couponData || []);
      setCourses(courseData || []);
    } catch (error) {
      toast.error("خطأ في جلب البيانات");
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!formData.code) return toast.error("يرجى إدخال كود الخصم");
    setIsCreating(true);
    try {
      const { error } = await supabase.from('coupons').insert([{
        code: formData.code.toUpperCase(),
        discount_type: formData.type,
        discount_value: formData.type === 'full_access' ? 100 : formData.value,
        max_uses: formData.maxUses,
        course_id: formData.courseId === 'all' ? null : formData.courseId,
        expires_at: formData.expiresAt || null,
        used_count: 0
      }]);
      if (error) throw error;
      toast.success("تم إنشاء الكود بنجاح ✨");
      setShowModal(false);
      fetchData();
      setFormData({ code: "", type: "discount", value: 0, maxUses: 100, courseId: "all", expiresAt: "" });
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا الكود؟")) return;
    try {
      const { error } = await supabase.from('coupons').delete().eq('id', id);
      if (error) throw error;
      toast.success("تم الحذف");
      setCoupons(prev => prev.filter(c => c.id !== id));
    } catch (error) {
      toast.error("فشل الحذف");
    }
  };

  const generateCode = () => {
     const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
     let code = '';
     for (let i = 0; i < 8; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
     setFormData(prev => ({ ...prev, code }));
  };

  const filteredCoupons = coupons.filter(c => c.code.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 pb-20 text-right rtl min-h-screen" dir="rtl">
      
      {/* 🚀 Sleek Minimalistic Control Bar */}
      <div className="flex flex-col lg:flex-row items-center gap-4 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl p-4 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm transition-all duration-500">
          <div className="relative flex-1 group w-full">
            <Search className="absolute right-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300 group-focus-within:text-[var(--primary)] transition-colors z-10" />
            <input 
              type="text" 
              placeholder="ابحث عن كود مائع أو دورة معينة..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="relative w-full h-14 bg-white dark:bg-slate-950 pr-14 pl-8 rounded-2xl font-bold text-slate-700 dark:text-white border border-slate-100 dark:border-slate-800 focus:border-[var(--primary)]/50 focus:ring-4 focus:ring-[var(--primary)]/5 transition-all text-sm outline-none z-10"
            />
          </div>
          <div className="flex items-center gap-3 w-full lg:w-auto">
            <div className="flex-1 lg:w-32 h-14 bg-[var(--primary-soft)] px-6 rounded-2xl border border-[var(--primary)]/10 flex flex-col justify-center">
               <p className="text-[9px] font-black text-[var(--primary)] uppercase tracking-widest leading-none mb-1">الإجمالي</p>
               <p className="text-lg font-black text-[var(--primary)] tabular-nums leading-none">{coupons.length}</p>
            </div>
            <button 
              onClick={() => setShowModal(true)}
              className="h-14 px-8 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-2xl font-black flex items-center gap-3 transition-all active:scale-95 shadow-lg shadow-[var(--primary-glow)] shrink-0"
            >
               إنشاء كوبون <Plus className="w-5 h-5" />
            </button>
          </div>
      </div>

      {/* Grid Header (Desktop) */}
      <div className="hidden lg:grid grid-cols-12 gap-4 px-10 py-5 bg-slate-50 dark:bg-slate-900/30 rounded-3xl border border-slate-100 dark:border-slate-800/50">
         <div className="col-span-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">كود الاشتراك</div>
         <div className="col-span-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">قيمة وتخصيص العرض</div>
         <div className="col-span-2 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">الإحصائيات</div>
         <div className="col-span-2 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">الانتهاء</div>
         <div className="col-span-2 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left px-4">الإجراءات</div>
      </div>

      {/* Strip List */}
      <div className="space-y-3">
        {loading ? (
             <div className="bg-white dark:bg-slate-900 rounded-[2rem] p-20 flex flex-col items-center justify-center space-y-4 border border-slate-100 dark:border-slate-800">
                <Loader2 className="w-10 h-10 text-[var(--primary)] animate-spin" />
                <p className="text-[10px] font-black text-slate-400 tracking-[0.34em] uppercase">تجهيز البيانات...</p>
             </div>
        ) : (
          <AnimatePresence>
            {filteredCoupons.map((coupon) => (
              <motion.div 
                 layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }}
                 key={coupon.id} 
                 className="group bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-xl transition-all p-4 lg:p-5"
              >
                 <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                    <div className="col-span-3 flex items-center gap-5">
                       <div className="w-14 h-14 bg-slate-50 dark:bg-slate-950 rounded-2xl flex items-center justify-center border-2 border-dashed border-slate-100 dark:border-slate-800 group-hover:border-[var(--primary-soft)] transition-all font-black text-slate-300 group-hover:text-[var(--primary)]">
                          <Ticket className="w-6 h-6" />
                       </div>
                       <div className="space-y-1">
                          <h4 className="text-xl font-black text-slate-900 dark:text-white tracking-widest">{coupon.code}</h4>
                          <button onClick={() => {navigator.clipboard.writeText(coupon.code); toast.success("نسخ الكود");}} className="text-[9px] font-black text-[var(--primary)] uppercase flex items-center gap-1.5"><Copy className="w-3 h-3" /> نسخ سريع</button>
                       </div>
                    </div>

                    <div className="col-span-3 space-y-1.5">
                       <div className={cn("inline-flex items-center gap-2 px-3 py-1.5 rounded-xl font-black text-[11px] uppercase tracking-tighter", coupon.discount_type === 'full_access' ? "bg-emerald-500/10 text-emerald-600" : "bg-[var(--primary-soft)] text-[var(--primary)]")}>
                          {coupon.discount_type === 'full_access' ? 'تفعيل كامل مجاني' : coupon.discount_type === 'fixed_amount' ? `خصم ${coupon.discount_value} ج.م` : `خصم بقيمة ${coupon.discount_value}%`}
                       </div>
                       <p className="text-[10px] font-bold text-slate-400 line-clamp-1">{coupon.course_id ? courses.find(c => c.id === coupon.course_id)?.title : "عام (كافة دورات المنصة)"}</p>
                    </div>

                    <div className="col-span-2 flex flex-col items-center gap-2 px-4">
                       <div className="w-full bg-slate-100 dark:bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-100 dark:border-slate-800">
                          <div className="h-full bg-[var(--primary)] group-hover:bg-[var(--primary-glow)] transition-all" style={{ width: `${Math.min(((coupon.used_count || 0) / (coupon.max_uses || 1)) * 100, 100)}%` }} />
                       </div>
                       <span className="text-[10px] font-black text-slate-400 tabular-nums">{coupon.used_count} / {coupon.max_uses || '∞'} مستخدم</span>
                    </div>

                    <div className="col-span-2 text-center">
                       <div className="inline-flex items-center gap-2 text-xs font-black text-slate-500 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-100 dark:border-slate-800">
                          <Clock className="w-3.5 h-3.5" />
                          {coupon.expires_at ? new Date(coupon.expires_at).toLocaleDateString() : 'دائم'}
                       </div>
                    </div>

                    <div className="col-span-2 flex items-center lg:justify-end gap-2 px-4">
                       <button onClick={() => handleDelete(coupon.id)} className="w-11 h-11 bg-rose-50 dark:bg-rose-500/10 rounded-2xl flex items-center justify-center text-rose-500 hover:bg-rose-600 hover:text-white transition-all shadow-sm"><Trash2 className="w-5 h-5" /></button>
                       <button className="w-11 h-11 bg-slate-50 dark:bg-slate-950 rounded-2xl flex items-center justify-center text-slate-400 hover:text-[var(--primary)] transition-all"><ArrowUpRight className="w-5 h-5" /></button>
                    </div>
                 </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>

      {/* Creation Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-[3rem] shadow-2xl border border-white/10 p-10 space-y-8">
               <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white">كوبون مبيعات جديد 🎫</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 uppercase">إصدار وترخيص كود اشتراك</p>
                  </div>
                  <button onClick={() => setShowModal(false)} className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all"><X className="w-5 h-5" /></button>
               </div>

               <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2 md:col-span-2">
                     <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">كود الاشتراك</Label>
                     <div className="relative group">
                        <Input value={formData.code} onChange={(e) => setFormData({...formData, code: e.target.value})} className="h-16 bg-slate-50 dark:bg-white/5 border-2 border-[var(--primary)]/20 rounded-2xl font-black text-center text-2xl tracking-[0.25em] uppercase text-[var(--primary)]" placeholder="SUMMER-CODE" />
                        <button onClick={generateCode} className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-xl shadow-lg shadow-[var(--primary-glow)]"><Zap className="w-5 h-5" /></button>
                     </div>
                  </div>

                  <div className="space-y-2 text-right">
                     <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">نوع العرض</Label>
                     <select 
                       value={formData.type} 
                       onChange={(e) => setFormData({...formData, type: e.target.value})} 
                       className="w-full h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-6 font-black outline-none appearance-none text-right text-slate-900 dark:text-white cursor-pointer"
                     >
                        <option value="discount" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">نسبة خصم (%)</option>
                        <option value="fixed_amount" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">مبلغ ثابت (ج.م)</option>
                        <option value="full_access" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">تفعيل كامل</option>
                     </select>
                  </div>

                  {formData.type !== 'full_access' && (
                    <div className="space-y-2">
                       <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">القيمة الرقمية</Label>
                       <Input type="number" value={formData.value} onChange={(e) => setFormData({...formData, value: parseInt(e.target.value)})} className="h-14 font-black text-right rounded-2xl border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm" />
                    </div>
                  )}

                  <div className="space-y-2">
                     <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">الكمية المتاحة</Label>
                     <Input type="number" value={formData.maxUses} onChange={(e) => setFormData({...formData, maxUses: parseInt(e.target.value)})} className="h-14 font-black text-right rounded-2xl border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm" />
                  </div>

                  <div className="space-y-2 md:col-span-2">
                     <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">صلاحية لدورة معينة</Label>
                     <select 
                       value={formData.courseId} 
                       onChange={(e) => setFormData({...formData, courseId: e.target.value})} 
                       className="w-full h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 px-6 font-black outline-none appearance-none text-right text-slate-900 dark:text-white cursor-pointer"
                     >
                        <option value="all" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">كافة محتوى المنصة</option>
                        {courses.map(c => (
                           <option key={c.id} value={c.id} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                             {c.title}
                           </option>
                        ))}
                     </select>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                     <Label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">تاريخ انتهاء الصلاحية</Label>
                     <Input type="date" value={formData.expiresAt} onChange={(e) => setFormData({...formData, expiresAt: e.target.value})} className="h-14 font-black text-right rounded-2xl border-slate-100 shadow-sm" />
                  </div>
               </div>

               <Button 
                onClick={handleCreate} 
                disabled={isCreating}
                className="w-full h-18 bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] rounded-[2rem] font-black text-xl shadow-xl shadow-[var(--primary-glow)] active:scale-95 transition-all"
               >
                  {isCreating ? <Loader2 className="w-6 h-6 animate-spin" /> : "إصدار الكود الآن ⚡"}
               </Button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
