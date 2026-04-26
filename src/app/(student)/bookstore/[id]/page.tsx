"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useCartStore } from "@/store/useCartStore";
import { toast } from "sonner";
import { motion } from "framer-motion";
import {
  ChevronRight,
  ShoppingCart,
  BookText,
  AlertTriangle,
  Star,
  CheckCircle2,
  TrendingUp,
  Truck,
  ShieldCheck,
  Minus,
  Plus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default function BookDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const bookId = params.id as string;

  const [book, setBook] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  
  const cartItems = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.addItem);

  useEffect(() => {
    fetchBook();
  }, [bookId]);

  const fetchBook = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("books")
        .select("*")
        .eq("id", bookId)
        .single();
      
      if (error) throw error;
      setBook(data);
    } catch (err) {
      toast.error("حدث خطأ أثناء تحميل بيانات الكتاب");
    } finally {
      setLoading(false);
    }
  };

  const handleAddToCart = () => {
    if (!book) return;

    const existing = cartItems.find((i) => i.bookId === book.id);
    const totalInCart = (existing?.quantity || 0) + quantity;

    if (totalInCart > book.stock_quantity) {
      toast.warning(`لا يمكنك إضافة المزيد. المتاح في المخزن ${book.stock_quantity} نسخة فقط.`);
      return;
    }

    addItem({
      bookId: book.id,
      title: book.title,
      price: book.discount_price || book.price,
      cover_image_url: book.cover_image_url,
      stock_quantity: book.stock_quantity,
      quantity: quantity
    });
    
    toast.success("تم الإضافة لسلة المشتريات 🛒");
    
    // Optionally redirect to checkout if they want to buy immediately
    // router.push('/bookstore/checkout');
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="w-10 h-10 border-4 border-[var(--primary-soft)] border-t-[var(--primary)] rounded-full animate-spin" />
      </div>
    );
  }

  if (!book) {
    return (
      <div className="py-20 text-center">
        <h2 className="text-2xl font-black text-slate-800 dark:text-white">الكتاب غير موجود</h2>
        <Button onClick={() => router.push("/bookstore")} className="mt-4">
          العودة للمكتبة
        </Button>
      </div>
    );
  }

  const hasDiscount = book.discount_price && book.discount_price < book.price;
  const currentPrice = hasDiscount ? book.discount_price : book.price;

  return (
    <div className="min-h-[80vh] pb-24 rtl animate-in fade-in duration-500" dir="rtl">
      {/* Header Navigation */}
      <div className="mb-6 flex items-center justify-between">
         <button onClick={() => router.back()} className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center hover:bg-slate-100 transition-all group">
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white" />
         </button>
         
         <Link href="/bookstore/checkout" className="relative group">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center hover:bg-emerald-100 transition-all border border-emerald-100">
               <ShoppingCart className="w-5 h-5" />
               <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-600 text-white rounded-full text-[9px] font-black flex items-center justify-center shadow-sm">
                  {cartItems.reduce((sum, i) => sum + i.quantity, 0)}
               </span>
            </div>
         </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Book Cover Image */}
        <div className="lg:col-span-4 space-y-4">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full aspect-[4/5] rounded-[2rem] overflow-hidden bg-gradient-to-br from-[var(--primary-soft)] to-[var(--primary-glow)] p-4 border border-[var(--primary-glow)] shadow-xl relative"
          >
            {hasDiscount && (
              <div className="absolute top-4 left-4 z-10 bg-rose-500 text-white px-3 py-1.5 rounded-xl text-xs font-black shadow-lg">
                خصم {Math.round(((book.price - book.discount_price) / book.price) * 100)}%
              </div>
            )}
            {book.cover_image_url ? (
              <img
                src={book.cover_image_url}
                className="w-full h-full object-cover rounded-xl shadow-lg"
                alt={book.title}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-3 bg-white/50 rounded-xl">
                <BookText className="w-16 h-16 text-[var(--primary-glow)]" />
                <span className="text-xs font-black text-[var(--primary-glow)] uppercase tracking-widest">غلاف المذكرة</span>
              </div>
            )}
          </motion.div>
          
          <div className="grid grid-cols-2 gap-3">
             <div className="bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center gap-2">
                <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 flex items-center justify-center"><Truck className="w-5 h-5" /></div>
                <h4 className="text-[10px] uppercase font-black tracking-widest text-slate-400">توصيل سريع</h4>
                <p className="text-xs font-black text-slate-800 dark:text-white leading-tight">لجميع المحافظات</p>
             </div>
             <div className="bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center gap-2">
                <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></div>
                <h4 className="text-[10px] uppercase font-black tracking-widest text-slate-400">جودة الطباعة</h4>
                <p className="text-xs font-black text-slate-800 dark:text-white leading-tight">نسخة أصلية 100%</p>
             </div>
          </div>
        </div>

        {/* Book Details */}
        <div className="lg:col-span-8 flex flex-col pt-4">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 bg-[var(--primary-soft)] text-[var(--primary)] rounded-xl text-xs font-black">
                {book.subject}
              </span>
              <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold">
                {book.grade_level}
              </span>
              {book.total_sold > 50 && (
                <span className="px-3 py-1 bg-amber-50 dark:bg-amber-500/10 text-amber-600 border border-amber-200 dark:border-amber-500/20 rounded-xl text-xs font-black flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  الأكثر مبيعاً
                </span>
              )}
            </div>

            {/* Title & Author */}
            <div className="space-y-2">
              <h1 className="text-3xl md:text-5xl font-black text-slate-900 dark:text-white leading-tight tracking-tight">
                {book.title}
              </h1>
              <p className="text-base text-slate-500 font-bold flex items-center gap-2">
                تأليف: {book.author || "أحمد سمارة"}
              </p>
            </div>

            {/* Price */}
            <div className="pt-4 pb-6 border-y border-slate-100 dark:border-slate-800/60">
               <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-2">السعر</p>
               <div className="flex items-end gap-3">
                 <span className={cn(
                    "text-4xl md:text-5xl font-black tabular-nums tracking-tighter shadow-sm",
                    hasDiscount ? "text-rose-600" : "text-[var(--primary)]"
                 )}>
                   {currentPrice} <span className="text-xl md:text-2xl font-bold opacity-70">ج.م</span>
                 </span>
                 {hasDiscount && (
                   <span className="text-lg text-slate-400 font-bold line-through mb-1.5">
                     {book.price} ج.م
                   </span>
                 )}
               </div>
            </div>

            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest">
                تفاصيل المذكرة
              </h3>
              <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed font-medium whitespace-pre-wrap bg-slate-50 dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800">
                {book.description || "لا يوجد وصف إضافي لهذه المذكرة حالياً."}
              </p>
            </div>

            {/* Purchase Action Box */}
            <div className="bg-white dark:bg-slate-900 border border-[var(--primary-glow)] rounded-[2rem] p-6 shadow-xl space-y-6 relative overflow-hidden">
               <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--primary-soft)] rounded-full blur-2xl -mr-10 -mt-10" />
               <div className="relative z-10 flex flex-col sm:flex-row items-end sm:items-center gap-6">
                  
                  {/* Quantity */}
                  <div className="space-y-2 w-full sm:w-auto">
                     <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">الكمية المطلوبة</label>
                     <div className="flex items-center gap-4 bg-slate-50 dark:bg-slate-950 p-2 border border-slate-200 dark:border-slate-800 rounded-xl">
                        <button 
                           onClick={() => setQuantity(Math.max(1, quantity - 1))}
                           className="w-10 h-10 rounded-lg flex items-center justify-center bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-900 border border-slate-100 shadow-sm"
                        >
                           <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center font-black tabular-nums text-lg">{quantity}</span>
                        <button 
                           onClick={() => setQuantity(Math.min(book.stock_quantity, quantity + 1))}
                           disabled={quantity >= book.stock_quantity}
                           className="w-10 h-10 rounded-lg flex items-center justify-center bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-900 border border-slate-100 shadow-sm disabled:opacity-50"
                        >
                           <Plus className="w-4 h-4" />
                        </button>
                     </div>
                  </div>

                  {/* Add to cart / Out of stock */}
                  <div className="flex-1 w-full flex flex-col sm:flex-row gap-3">
                     {book.stock_quantity > 0 ? (
                        <>
                           <Button 
                              onClick={handleAddToCart}
                              className="flex-1 h-16 rounded-[1.25rem] text-sm font-black gap-2 transition-transform active:scale-95 shadow-xl shadow-[var(--primary-glow)] bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90"
                           >
                              <ShoppingCart className="w-5 h-5" />
                              إضافة للسلة ({currentPrice * quantity} ج.م)
                           </Button>
                           <Button 
                              onClick={() => {
                                 handleAddToCart();
                                 router.push('/bookstore/checkout');
                              }}
                              className="flex-1 h-16 rounded-[1.25rem] text-sm font-black gap-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl shadow-emerald-500/20"
                           >
                              <CheckCircle2 className="w-5 h-5" />
                              شراء الآن
                           </Button>
                        </>
                     ) : (
                        <div className="w-full flex items-center justify-center gap-2 p-5 bg-slate-100 dark:bg-slate-800 text-slate-500 rounded-2xl font-black">
                           <AlertTriangle className="w-5 h-5" />
                           عذراً، نفذت الكمية من المخزن
                        </div>
                     )}
                  </div>
               </div>
               
               {book.stock_quantity > 0 && book.stock_quantity <= 10 && (
                  <p className="text-xs font-bold text-amber-600 bg-amber-50 dark:bg-amber-500/10 p-3 rounded-xl border border-amber-200 dark:border-amber-500/20 flex items-center gap-2 w-fit">
                     <AlertTriangle className="w-4 h-4" />
                     سارع بالطلب! لم يتبق سوى {book.stock_quantity} نسخ.
                  </p>
               )}
            </div>
            
          </motion.div>
        </div>
      </div>
    </div>
  );
}
