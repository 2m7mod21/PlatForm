"use client";

import { useState, useEffect } from "react";
import { useLanguage } from "@/components/providers/LanguageContext";
import {
  Search,
  BookOpen,
  ShoppingCart,
  Star,
  Package,
  Filter,
  SortAsc,
  SortDesc,
  CheckCircle2,
  Loader2,
  BookText,
  Sparkles,
  ArrowUpRight,
  X,
  Phone,
  MapPin,
  User,
  Clock,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import Link from "next/link";
import { useCartStore } from "@/store/useCartStore";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface Book {
  id: string;
  title: string;
  description: string | null;
  author: string;
  price: number;
  discount_price: number | null;
  grade_level: string;
  subject: string;
  cover_image_url: string | null;
  stock_quantity: number;
  is_available: boolean;
  status: string;
  total_sold: number;
  created_at: string;
}

export default function BookstorePage() {
  const { profile, isLoading: authLoading, isInitialized } = useAuth();
  const { isRTL } = useLanguage();
  const supabase = createClient();

  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [mounted, setMounted] = useState(false);

  // Filters
  const [search, setSearch] = useState("");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc" | "popular">("newest");

  // Cart
  const cartItems = useCartStore((state) => state.items);
  const addItem = useCartStore((state) => state.addItem);

  // My Orders
  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [showMyOrders, setShowMyOrders] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (isInitialized) {
      fetchBooks();
      fetchMyOrders();
    }
  }, [isInitialized]);

  const fetchBooks = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("books")
        .select("*")
        .eq("status", "published")
        .eq("is_available", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setBooks(data || []);
    } catch (err) {
      console.error("Failed to fetch books:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMyOrders = async () => {
    if (!profile?.id) return;
    try {
      const { data } = await supabase
        .from("book_orders")
        .select("*, books:book_id(title, cover_image_url)")
        .eq("student_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(10);
      setMyOrders(data || []);
    } catch (err) {
      console.error("Failed to fetch orders:", err);
    }
  };

  const handleAddToCart = (e: React.MouseEvent, book: Book) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Check if max stock reached in cart
    const existing = cartItems.find((i) => i.bookId === book.id);
    if (existing && existing.quantity >= book.stock_quantity) {
      toast.warning("لقد أضفت كل الكمية المتاحة للسلة");
      return;
    }

    addItem({
      bookId: book.id,
      title: book.title,
      price: book.discount_price || book.price,
      cover_image_url: book.cover_image_url,
      stock_quantity: book.stock_quantity,
      quantity: 1
    });
    toast.success("تم الإضافة لسلة المشتريات 🛒");
  };

  const subjects = [...new Set(books.map((b) => b.subject))];

  const filteredBooks = books
    .filter((b) => {
      const matchesSearch =
        b.title.toLowerCase().includes(search.toLowerCase()) ||
        (b.description || "").toLowerCase().includes(search.toLowerCase());
      const matchesGrade = gradeFilter === "all" || b.grade_level === gradeFilter;
      const matchesSubject = subjectFilter === "all" || b.subject === subjectFilter;
      return matchesSearch && matchesGrade && matchesSubject;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "price_asc":
          return (a.discount_price || a.price) - (b.discount_price || b.price);
        case "price_desc":
          return (b.discount_price || b.price) - (a.discount_price || a.price);
        case "popular":
          return b.total_sold - a.total_sold;
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });

  const statusLabels: Record<string, { label: string; color: string }> = {
    pending: { label: "قيد المراجعة", color: "bg-amber-500/10 text-amber-600 border-amber-500/20" },
    confirmed: { label: "تم التأكيد", color: "bg-blue-500/10 text-blue-600 border-blue-500/20" },
    shipped: { label: "تم الشحن", color: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20" },
    delivered: { label: "تم التوصيل", color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" },
    cancelled: { label: "ملغي", color: "bg-rose-500/10 text-rose-600 border-rose-500/20" },
  };

  if (!mounted || authLoading || (loading && !books.length))
    return (
      <div className="flex items-center justify-center min-h-[70vh] text-center p-6">
        <div className="flex flex-col items-center gap-8 max-w-sm">
          <div className="relative">
            <div className="w-20 h-20 border-4 border-[var(--primary-soft)] border-t-[var(--primary)] rounded-full animate-spin" />
            <BookText className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 text-[var(--primary)]" />
          </div>
          <div className="space-y-2">
            <p className="text-2xl font-black text-slate-800 dark:text-white tracking-tighter">
              جاري تحميل المكتبة
            </p>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] animate-pulse">
              يرجى الانتظار قليلاً
            </p>
          </div>
        </div>
      </div>
    );

  return (
    <div className="space-y-5 pb-24 rtl animate-in fade-in duration-500" dir="rtl">
      {/* Header */}
      <div
        className="relative overflow-hidden rounded-[2rem] p-6 md:p-8 shadow-2xl shadow-[var(--primary)]/20 border border-white/10 group bg-gradient-to-br from-[var(--primary)] via-[var(--primary)]/90 to-[var(--primary)]/80"
      >
        <div className="absolute top-0 right-0 w-full h-full bg-white/5 blur-[120px] pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-white/10 rounded-full blur-[80px] group-hover:scale-125 transition-transform duration-1000" />

        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-right">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/10 rounded-xl border border-white/20 text-white text-[9px] font-black uppercase tracking-[0.3em]">
              <Sparkles className="w-3.5 h-3.5" /> متجر المذكرات
            </div>
            <h1 className="text-2xl md:text-4xl font-black text-white tracking-wider leading-none">
              📚  متجر الكتب
            </h1>
            <p className="text-white/60 font-bold text-sm max-w-lg leading-relaxed">
              احصل على أفضل المذكرات المطبوعة واستمتع بتجربة تعليمية متكاملة
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setShowMyOrders(!showMyOrders)}
              className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 rounded-xl border border-white/20 text-white text-xs font-black transition-all"
            >
              <Package className="w-4 h-4" />
              طلباتي ({myOrders.length})
            </button>
          </div>
        </div>
      </div>

      {/* My Orders Panel */}
      <AnimatePresence>
        {showMyOrders && myOrders.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-sm text-slate-800 dark:text-white flex items-center gap-2">
                  <Package className="w-4 h-4 text-[var(--primary)]" />
                  طلباتي الأخيرة
                </h3>
                <button onClick={() => setShowMyOrders(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2">
                {myOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl"
                  >
                    <div className="w-10 h-10 rounded-lg bg-[var(--primary-soft)] flex items-center justify-center flex-shrink-0">
                      <BookOpen className="w-5 h-5 text-[var(--primary)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                        {order.books?.title || "كتاب"}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {order.quantity} نسخة • {order.total_price} ج.م
                      </p>
                    </div>
                    <span
                      className={cn(
                        "px-3 py-1 rounded-lg text-[10px] font-black border",
                        statusLabels[order.status]?.color || "bg-slate-100 text-slate-500"
                      )}
                    >
                      {statusLabels[order.status]?.label || order.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filters Bar */}
      <div className="sticky top-4 z-40">
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border border-white/20 dark:border-slate-800 p-2 rounded-2xl shadow-xl flex flex-col md:flex-row gap-2 items-center">
          <div className="flex-1 relative group w-full">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300 group-focus-within:text-[var(--primary)] transition-colors" />
            <Input
              type="text"
              placeholder="ابحث عن مذكرة..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 bg-slate-50 dark:bg-slate-950 border-none pr-10 pl-4 rounded-xl font-bold text-slate-900 dark:text-white focus:ring-4 focus:ring-[var(--primary)]/5 transition-all text-xs"
            />
          </div>

          <Select value={gradeFilter} onValueChange={setGradeFilter}>
            <SelectTrigger className="w-full md:w-40 h-11 rounded-xl border-none bg-slate-50 dark:bg-slate-950 font-bold text-xs">
              <SelectValue placeholder="المرحلة" />
            </SelectTrigger>
            <SelectContent className="rtl">
              <SelectItem value="all">كل المراحل</SelectItem>
              <SelectItem value="الأول الثانوي">الأول الثانوي</SelectItem>
              <SelectItem value="الثاني الثانوي">الثاني الثانوي</SelectItem>
              <SelectItem value="الثالث الثانوي">الثالث الثانوي</SelectItem>
            </SelectContent>
          </Select>

          <Select value={subjectFilter} onValueChange={setSubjectFilter}>
            <SelectTrigger className="w-full md:w-36 h-11 rounded-xl border-none bg-slate-50 dark:bg-slate-950 font-bold text-xs">
              <SelectValue placeholder="المادة" />
            </SelectTrigger>
            <SelectContent className="rtl">
              <SelectItem value="all">كل المواد</SelectItem>
              {subjects.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
            <SelectTrigger className="w-full md:w-40 h-11 rounded-xl border-none bg-slate-50 dark:bg-slate-950 font-bold text-xs">
              <SelectValue placeholder="ترتيب" />
            </SelectTrigger>
            <SelectContent className="rtl">
              <SelectItem value="newest">الأحدث</SelectItem>
              <SelectItem value="price_asc">السعر: الأقل</SelectItem>
              <SelectItem value="price_desc">السعر: الأعلى</SelectItem>
              <SelectItem value="popular">الأكثر مبيعاً</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Books Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 md:gap-4">
        <AnimatePresence mode="popLayout">
          {filteredBooks.map((book, i) => (
            <motion.div
              key={book.id}
              layout
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ delay: i * 0.02 }}
              className="group relative flex flex-col bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:border-[var(--primary)]/20 transition-all duration-400"
            >
              {/* Cover Image */}
              <div className="relative aspect-[4/5] p-2 overflow-hidden bg-gradient-to-br from-[var(--primary)]/5 to-[var(--primary)]/10">
                {book.cover_image_url ? (
                  <img
                    src={book.cover_image_url}
                    className="object-cover w-full h-full rounded-xl shadow-sm transition-transform duration-500 group-hover:scale-105"
                    alt={book.title}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                    <BookText className="w-10 h-10 text-[var(--primary)]/30" />
                    <span className="text-[9px] font-black text-[var(--primary)]/30 uppercase tracking-widest">
                      مذكرة
                    </span>
                  </div>
                )}

                {/* Discount badge */}
                {book.discount_price && book.discount_price < book.price && (
                  <div className="absolute top-2 left-2 bg-rose-500 text-white px-2 py-1 rounded-lg text-[10px] font-black shadow-lg">
                    خصم {Math.round(((book.price - book.discount_price) / book.price) * 100)}%
                  </div>
                )}

                {/* Grade badge */}
                <div className="absolute top-2 right-2 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm px-2 py-1 rounded-lg text-[9px] font-black text-[var(--primary)]">
                  {book.grade_level.replace("ال", "").replace(" الثانوي", " ث")}
                </div>

                {/* Sold count */}
                {book.total_sold > 0 && (
                  <div className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-sm text-white px-2 py-1 rounded-lg text-[9px] font-black flex items-center gap-1">
                    <TrendingUp className="w-3 h-3" />
                    {book.total_sold}
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="p-3 flex flex-col flex-1 gap-2">
                <div className="flex items-center gap-1">
                  <span className="text-[9px] font-bold text-[var(--primary)] bg-[var(--primary)]/5 px-1.5 py-0.5 rounded">
                    {book.subject}
                  </span>
                </div>

                <h3 className="font-black text-base md:text-xl text-slate-800 dark:text-white line-clamp-2 md:leading-snug min-h-[2.5rem] md:min-h-[3.25rem] transition-colors group-hover:text-[var(--primary)]">
                  {book.title}
                </h3>

                {book.description && (
                  <p className="text-[10px] md:text-xs text-slate-400 line-clamp-2 leading-tight">
                    {book.description}
                  </p>
                )}

                {/* Price */}
                <div className="flex items-center justify-between mt-auto pt-3">
                  {book.discount_price && book.discount_price < book.price ? (
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-black text-rose-600 bg-rose-50 dark:bg-rose-500/10 px-2 py-0.5 rounded-lg border border-rose-100 dark:border-rose-500/20">
                        {book.discount_price} ج.م
                      </span>
                      <span className="text-xs font-bold text-slate-400 line-through">
                        {book.price}
                      </span>
                    </div>
                  ) : (
                    <span className="text-lg font-black text-[var(--primary)] bg-[var(--primary-soft)] px-2 py-0.5 rounded-lg border border-[var(--primary-glow)]">
                      {book.price > 0 ? `${book.price} ج.م` : "مجاني"}
                    </span>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 mt-2">
                  <Link 
                    href={`/bookstore/${book.id}`}
                    className="flex-1 h-10 rounded-xl font-bold text-xs bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 transition-all border border-slate-100 dark:border-slate-700"
                  >
                    التفاصيل
                  </Link>
                  <Button
                    onClick={(e) => handleAddToCart(e, book)}
                    disabled={book.stock_quantity <= 0}
                    className={cn(
                       "flex-1 h-10 rounded-xl font-black text-[11px] transition-all flex items-center justify-center gap-1.5 shadow-md flex-shrink-0",
                       book.stock_quantity > 0 ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "bg-slate-400"
                    )}
                  >
                    {book.stock_quantity > 0 ? (
                      <>
                        <ShoppingCart className="w-3.5 h-3.5" />
                        أضف للسلة
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5" />
                        نفذت الكمية
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Empty State */}
      {filteredBooks.length === 0 && !loading && (
        <div className="py-20 flex flex-col items-center justify-center text-center gap-5 bg-slate-50/50 dark:bg-slate-900/50 rounded-2xl border-2 border-dashed border-slate-100 dark:border-slate-800">
          <BookText className="w-12 h-12 text-slate-200" />
          <div className="space-y-1">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">
              لا توجد مذكرات حالياً
            </h3>
            <p className="text-slate-400 text-sm font-bold">
              جرب تغيير الفلاتر أو البحث بكلمة مختلفة
            </p>
          </div>
          <Button
            onClick={() => {
              setSearch("");
              setGradeFilter("all");
              setSubjectFilter("all");
            }}
            className="bg-[var(--primary)] text-[var(--primary-foreground)] font-black px-6 h-10 rounded-xl"
          >
            عرض الكل
          </Button>
        </div>
      )}

      {/* Floating Cart Badge */}
      <AnimatePresence>
        {cartItems.length > 0 && mounted && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.9 }}
            className="fixed bottom-6 right-6 z-50 flex"
          >
            <Link href="/bookstore/checkout" className="group">
              <div 
                className="relative bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl p-4 shadow-2xl flex items-center gap-4 transition-all hover:scale-105 active:scale-95"
              >
                <div className="relative">
                   <ShoppingCart className="w-8 h-8" />
                   <span className="absolute -top-2 -right-2 w-5 h-5 bg-white text-emerald-600 rounded-full text-[10px] font-black flex items-center justify-center shadow-lg border border-emerald-100">
                     {cartItems.reduce((sum, i) => sum + i.quantity, 0)}
                   </span>
                </div>
                <div>
                   <p className="text-[10px] font-black uppercase tracking-widest text-emerald-100 leading-none">إجمالي السلة</p>
                   <p className="font-black text-xl leading-none mt-1">
                     {cartItems.reduce((sum, i) => sum + (i.price * i.quantity), 0)} <span className="text-xs font-bold opacity-80">ج.م</span>
                   </p>
                </div>
              </div>
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
