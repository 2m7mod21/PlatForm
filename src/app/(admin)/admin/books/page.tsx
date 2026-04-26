"use client";

import * as React from "react";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  BookOpen,
  CheckCircle,
  PlusCircle,
  Save,
  Trash,
  AlertTriangle,
  Package,
  Eye,
  Clock,
  Truck,
  XCircle,
  Phone,
  MapPin,
  User,
  BookText,
  TrendingUp,
  DollarSign,
  ShoppingBag,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  Check,
  Banknote,
  Wallet,
  Smartphone,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { BulkDeleteDangerZone } from "@/components/admin/BulkDeleteDangerZone";
import { bulkDeleteBooksAdmin } from "@/app/actions/admin";

const BOOKS_PAGE_SIZE = 12;

type TabType = "books" | "orders" | "settings";

export default function AdminBooksPage() {
  const [supabase] = React.useState(() => createClient());
  const [activeTab, setActiveTab] = React.useState<TabType>("books");

  const [storeSettings, setStoreSettings] = React.useState<any>({ id: 1, shipping_cost: 0, enabled_payment_methods: ["cod"] });
  const [settingsSaving, setSettingsSaving] = React.useState(false);

  // Books state
  const [books, setBooks] = React.useState<any[]>([]);
  const [booksTotalCount, setBooksTotalCount] = React.useState(0);
  const [booksLoading, setBooksLoading] = React.useState(true);
  const [bookDialogOpen, setBookDialogOpen] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [editingBook, setEditingBook] = React.useState<any>(null);
  const [deletingBook, setDeletingBook] = React.useState<any>(null);
  const [bookSearch, setBookSearch] = React.useState("");
  const [booksPage, setBooksPage] = React.useState(1);

  const [bookForm, setBookForm] = React.useState({
    title: "",
    description: "",
    author: "أحمد سمارة",
    price: 0,
    discount_price: null as number | null,
    grade_level: "الثالث الثانوي",
    subject: "كيمياء",
    cover_image_url: "",
    stock_quantity: 0,
    is_available: true,
    status: "published",
  });

  // Orders state
  const [orders, setOrders] = React.useState<any[]>([]);
  const [ordersLoading, setOrdersLoading] = React.useState(true);
  const [orderSearch, setOrderSearch] = React.useState("");
  const [orderStatusFilter, setOrderStatusFilter] = React.useState("all");
  const [expandedOrder, setExpandedOrder] = React.useState<string | null>(null);

  // Fetch Books
  const fetchBooks = React.useCallback(async () => {
    setBooksLoading(true);
    let query = supabase
      .from("books")
      .select("id, title, author, price, discount_price, grade_level, subject, cover_image_url, stock_quantity, is_available, status, total_sold, created_at", { count: "exact" })
      .range((booksPage - 1) * BOOKS_PAGE_SIZE, booksPage * BOOKS_PAGE_SIZE - 1)
      .order("created_at", { ascending: false });

    if (bookSearch.trim()) {
      const term = bookSearch.trim();
      query = query.or(`title.ilike.%${term}%,subject.ilike.%${term}%`);
    }

    const { data, error, count } = await query;
    if (error) toast.error("خطأ في جلب الكتب");
    else {
      setBooks(data || []);
      setBooksTotalCount(count || 0);
    }
    setBooksLoading(false);
  }, [supabase, bookSearch, booksPage]);

  // Fetch Orders
  const fetchOrders = React.useCallback(async () => {
    setOrdersLoading(true);
    let query = supabase
      .from("book_orders")
      .select("id, student_id, student_name, student_phone, shipping_address, quantity, total_price, status, notes, created_at, confirmed_at, shipped_at, delivered_at, cancelled_at, book_id, books:book_id(title, cover_image_url, price)")
      .order("created_at", { ascending: false });

    if (orderStatusFilter !== "all") {
      query = query.eq("status", orderStatusFilter);
    }

    const { data, error } = await query;
    if (error) toast.error("خطأ في جلب الطلبات");
    else setOrders(data || []);
    setOrdersLoading(false);
  }, [supabase, orderStatusFilter]);

  // Fetch Store Settings
  const fetchStoreSettings = React.useCallback(async () => {
    const { data } = await supabase.from("store_settings").select("*").single();
    if (data) setStoreSettings(data);
  }, [supabase]);

  React.useEffect(() => {
    fetchBooks();
    fetchOrders();
    fetchStoreSettings();
  }, [fetchBooks, fetchOrders, fetchStoreSettings]);

  React.useEffect(() => {
    setBooksPage(1);
  }, [bookSearch]);

  const handleSaveSettings = async () => {
    setSettingsSaving(true);
    try {
      const { error } = await supabase.from("store_settings").upsert({
        id: storeSettings.id || 1,
        shipping_cost: storeSettings.shipping_cost,
        enabled_payment_methods: storeSettings.enabled_payment_methods,
        updated_at: new Date().toISOString()
      });
      if (error) throw error;
      toast.success("تم تحديث الإعدادات بنجاح ✨");
    } catch (err: any) {
      toast.error(err.message || "فشل حفظ الإعدادات");
    } finally {
      setSettingsSaving(false);
    }
  };

  // Book CRUD
  const handleOpenAddBook = () => {
    setEditingBook(null);
    setBookForm({
      title: "",
      description: "",
      author: "أحمد سمارة",
      price: 0,
      discount_price: null,
      grade_level: "الثالث الثانوي",
      subject: "كيمياء",
      cover_image_url: "",
      stock_quantity: 0,
      is_available: true,
      status: "published",
    });
    setBookDialogOpen(true);
  };

  const handleOpenEditBook = (book: any) => {
    setEditingBook(book);
    setBookForm({
      title: book.title || "",
      description: book.description || "",
      author: book.author || "أحمد سمارة",
      price: book.price || 0,
      discount_price: book.discount_price || null,
      grade_level: book.grade_level || "الثالث الثانوي",
      subject: book.subject || "كيمياء",
      cover_image_url: book.cover_image_url || "",
      stock_quantity: book.stock_quantity || 0,
      is_available: book.is_available ?? true,
      status: book.status || "published",
    });
    setBookDialogOpen(true);
  };

  const handleSaveBook = async () => {
    try {
      if (!bookForm.title || !bookForm.grade_level || !bookForm.subject) {
        toast.error("يرجى ملء الحقول الأساسية");
        return;
      }

      const payload = {
        title: bookForm.title,
        description: bookForm.description || null,
        author: bookForm.author,
        price: Number(bookForm.price),
        discount_price: bookForm.discount_price ? Number(bookForm.discount_price) : null,
        grade_level: bookForm.grade_level,
        subject: bookForm.subject,
        cover_image_url: bookForm.cover_image_url || null,
        stock_quantity: Number(bookForm.stock_quantity),
        is_available: bookForm.is_available,
        status: bookForm.status,
      };

      if (editingBook) {
        const { error } = await supabase.from("books").update(payload).eq("id", editingBook.id);
        if (error) throw error;
        toast.success("تم تحديث الكتاب بنجاح");
      } else {
        const { error } = await supabase.from("books").insert([payload]);
        if (error) throw error;
        toast.success("تم إضافة الكتاب بنجاح");
      }

      setBookDialogOpen(false);
      fetchBooks();
    } catch (error: any) {
      toast.error(error.message || "حدث خطأ أثناء الحفظ");
    }
  };

  const handleDeleteBook = async () => {
    try {
      if (!deletingBook) return;
      const { error } = await supabase.from("books").delete().eq("id", deletingBook.id);
      if (error) throw error;
      toast.success("تم حذف الكتاب بنجاح");
      setDeleteDialogOpen(false);
      setDeletingBook(null);
      fetchBooks();
    } catch (error: any) {
      toast.error(error.message || "فشل في حذف الكتاب");
    }
  };

  // Order Actions
  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from("book_orders")
        .update({ status: newStatus })
        .eq("id", orderId);
      if (error) throw error;
      toast.success(`تم تحديث حالة الطلب إلى: ${statusLabels[newStatus]?.label}`);
      fetchOrders();
      fetchBooks(); // Refresh stock
    } catch (error: any) {
      toast.error(error.message || "فشل تحديث الطلب");
    }
  };

  const filteredBooks = books;
  const booksTotalPages = Math.max(1, Math.ceil(booksTotalCount / BOOKS_PAGE_SIZE));

  const filteredOrders = orders.filter(
    (o) =>
      (o.student_name || "").toLowerCase().includes(orderSearch.toLowerCase()) ||
      (o.student_phone || "").includes(orderSearch) ||
      (o.books?.title || "").toLowerCase().includes(orderSearch.toLowerCase())
  );

  const statusLabels: Record<string, { label: string; color: string; icon: any }> = {
    pending: { label: "في الانتظار", color: "bg-amber-500/10 text-amber-600 border-amber-500/20", icon: Clock },
    confirmed: { label: "مؤكد", color: "bg-blue-500/10 text-blue-600 border-blue-500/20", icon: CheckCircle },
    shipped: { label: "تم الشحن", color: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20", icon: Truck },
    delivered: { label: "تم التوصيل", color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20", icon: Check },
    cancelled: { label: "ملغي", color: "bg-rose-500/10 text-rose-600 border-rose-500/20", icon: XCircle },
  };

  // Stats
  const totalRevenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + Number(o.total_price || 0), 0);
  const pendingOrders = orders.filter((o) => o.status === "pending").length;
  const totalSold = books.reduce((sum, b) => sum + (b.total_sold || 0), 0);

  const buildOrderTimeline = (order: any) => {
    const timeline = [
      { key: "pending", label: "تم إنشاء الطلب", at: order.created_at },
      { key: "confirmed", label: "تم التأكيد", at: order.confirmed_at },
      { key: "shipped", label: "خرج للشحن", at: order.shipped_at },
      { key: "delivered", label: "تم التوصيل", at: order.delivered_at },
    ];

    if (order.cancelled_at) {
      timeline.push({ key: "cancelled", label: "تم إلغاء الطلب", at: order.cancelled_at });
    }

    return timeline.filter((item) => item.at);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500 rtl">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="bg-[var(--primary)] w-2 h-7 rounded-full" />
            <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
              إدارة المكتبة
            </h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-sm">
            إدارة الكتب والمذكرات وطلبات الشراء
          </p>
        </div>

        {activeTab === "books" && (
          <Button
            onClick={handleOpenAddBook}
            className="h-12 px-6 rounded-2xl bg-[var(--primary)] hover:opacity-90 shadow-xl shadow-[var(--primary-glow)]/20 gap-2 font-black transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <PlusCircle className="w-5 h-5" /> إضافة كتاب
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400">إجمالي الكتب</p>
            <p className="text-lg font-black text-slate-900 dark:text-white">{booksTotalCount}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400">طلبات معلقة</p>
            <p className="text-lg font-black text-amber-600">{pendingOrders}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400">إجمالي المبيعات</p>
            <p className="text-lg font-black text-emerald-600">{totalSold}</p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase text-slate-400">الإيرادات</p>
            <p className="text-lg font-black text-indigo-600">{totalRevenue.toFixed(0)} ج.م</p>
          </div>
        </div>
      </div>

      {activeTab === "books" ? (
        <BulkDeleteDangerZone
          title="حذف جماعي للكتب"
          description="يمكنك حذف كل الكتب أو كتب صف معين فقط. سيتم حذف الطلبات والسجل الزمني المرتبط بهذه الكتب أيضًا."
          entityLabel="كتاب"
          buttonLabel="حذف الكتب"
          onConfirm={bulkDeleteBooksAdmin}
          onCompleted={fetchBooks}
        />
      ) : null}

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-fit">
        <button
          onClick={() => setActiveTab("books")}
          className={cn(
            "px-5 py-2.5 rounded-lg text-xs font-black transition-all",
            activeTab === "books"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          )}
        >
          📚 الكتب والمذكرات
        </button>
        <button
          onClick={() => setActiveTab("orders")}
          className={cn(
            "px-5 py-2.5 rounded-lg text-xs font-black transition-all relative",
            activeTab === "orders"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          )}
        >
          📦 الطلبات
          {pendingOrders > 0 && (
            <span className="absolute -top-1 -left-1 w-5 h-5 bg-rose-500 text-white rounded-full text-[10px] font-black flex items-center justify-center">
              {pendingOrders}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("settings")}
          className={cn(
            "px-5 py-2.5 rounded-lg text-xs font-black transition-all",
            activeTab === "settings"
              ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
              : "text-slate-500 hover:text-slate-700"
          )}
        >
          ⚙️ إعدادات المتجر
        </button>
      </div>

      {/* === SETTINGS TAB === */}
      {activeTab === "settings" && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 shadow-sm border border-slate-200 dark:border-slate-800 space-y-8 max-w-3xl">
           <div className="space-y-1">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">إعدادات المتجر والدفع</h2>
              <p className="text-sm font-bold text-slate-400">تحكم بتكلفة الشحن ووسائل الدفع المتاحة للطلاب.</p>
           </div>
           
           <div className="space-y-6">
              <div className="space-y-3">
                 <Label className="text-xs font-black text-slate-500 uppercase tracking-widest">تكلفة التوصيل الافتراضية (جنية مصري)</Label>
                 <Input 
                   type="number" 
                   value={storeSettings.shipping_cost} 
                   onChange={e => setStoreSettings({...storeSettings, shipping_cost: Number(e.target.value)})}
                   className="h-14 bg-slate-50 dark:bg-slate-800 rounded-xl text-lg font-black"
                 />
              </div>

              <div className="space-y-3">
                 <Label className="text-xs font-black text-slate-500 uppercase tracking-widest">وسائل الدفع المفعلة</Label>
                 <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      { id: "cod", label: "الدفع عند الاستلام", icon: <Banknote className="w-5 h-5"/> },
                      { id: "platform_wallet", label: "رصيد المنصة", icon: <Wallet className="w-5 h-5"/> },
                      { id: "wallet", label: "فودافون كاش", icon: <Smartphone className="w-5 h-5"/> }
                    ].map(method => {
                       const isEnabled = storeSettings.enabled_payment_methods?.includes(method.id);
                       return (
                         <div 
                           key={method.id}
                           onClick={() => {
                              let m = storeSettings.enabled_payment_methods || [];
                              if (m.includes(method.id)) {
                                m = m.filter((x: string) => x !== method.id);
                              } else {
                                m = [...m, method.id];
                              }
                              setStoreSettings({...storeSettings, enabled_payment_methods: m});
                           }}
                           className={cn(
                             "relative p-4 rounded-xl border-2 flex flex-col gap-3 cursor-pointer transition-all",
                             isEnabled 
                               ? "border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)]" 
                               : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400"
                           )}
                         >
                            <div className="flex justify-between items-start">
                               {method.icon}
                               {isEnabled && <CheckCircle2 className="w-5 h-5 text-[var(--primary)]" />}
                            </div>
                            <span className="font-black text-sm">{method.label}</span>
                         </div>
                       );
                    })}
                 </div>
              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                 <Button disabled={settingsSaving} onClick={handleSaveSettings} className="h-14 px-8 bg-[var(--primary)] hover:opacity-90 text-white rounded-xl font-black text-sm gap-2 w-full md:w-auto">
                    {settingsSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    حفظ التغييرات
                 </Button>
              </div>
           </div>
        </div>
      )}

      {/* === BOOKS TAB === */}
      {activeTab === "books" && (
        <div className="space-y-4">
          {/* Search */}
          <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md">
            <div className="relative">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="ابحث عن كتاب..."
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                className="h-11 pl-4 pr-11 rounded-xl border-transparent bg-slate-50 dark:bg-slate-800 font-medium text-xs focus:ring-[var(--primary)]/20"
              />
            </div>
          </div>

          {/* Books List */}
          {booksLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredBooks.map((book) => (
                <div
                  key={book.id}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-3 flex items-center gap-3 hover:border-[var(--primary)]/20 transition-all group"
                >
                  {/* Cover */}
                  <div className="w-14 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden flex-shrink-0">
                    {book.cover_image_url ? (
                      <img src={book.cover_image_url} alt={book.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <BookText className="w-6 h-6 text-slate-300" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {book.title}
                      </h3>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded text-[9px] font-black uppercase",
                          book.status === "published"
                            ? "bg-emerald-500/10 text-emerald-600"
                            : book.status === "out_of_stock"
                            ? "bg-rose-500/10 text-rose-600"
                            : "bg-slate-100 text-slate-500"
                        )}
                      >
                        {book.status === "published" ? "منشور" : book.status === "out_of_stock" ? "نفذ" : "مسودة"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400">
                      <span>{book.grade_level}</span>
                      <span>•</span>
                      <span>{book.subject}</span>
                      <span>•</span>
                      <span>المخزون: {book.stock_quantity}</span>
                      <span>•</span>
                      <span>المبيعات: {book.total_sold}</span>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="text-left flex-shrink-0">
                    <div className="flex items-baseline gap-1">
                      <span className="text-lg font-black text-slate-900 dark:text-white">
                        {book.price}
                      </span>
                      <span className="text-xs font-bold text-slate-400">ج.م</span>
                    </div>
                    {book.discount_price && (
                      <span className="text-[10px] text-rose-500 font-bold line-through">
                        {book.discount_price} ج.م
                      </span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleOpenEditBook(book)}
                      className="h-9 w-9 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-500 hover:text-[var(--primary)] hover:bg-[var(--primary-soft)]"
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setDeletingBook(book);
                        setDeleteDialogOpen(true);
                      }}
                      className="h-9 w-9 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}

              {filteredBooks.length === 0 && (
                <div className="py-16 text-center text-slate-400">
                  <BookText className="w-10 h-10 mx-auto mb-3 text-slate-200" />
                  <p className="font-black text-sm">لا توجد كتب</p>
                </div>
              )}

              {booksTotalPages > 1 ? (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setBooksPage((page) => Math.max(1, page - 1))}
                    disabled={booksPage === 1}
                    className="rounded-xl text-xs font-black"
                  >
                    السابق
                  </Button>
                  {Array.from({ length: booksTotalPages }, (_, index) => index + 1).map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => setBooksPage(pageNumber)}
                      className={cn(
                        "h-10 min-w-10 rounded-xl px-3 text-xs font-black transition",
                        booksPage === pageNumber
                          ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                          : "border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200",
                      )}
                    >
                      {pageNumber}
                    </button>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setBooksPage((page) => Math.min(booksTotalPages, page + 1))}
                    disabled={booksPage === booksTotalPages}
                    className="rounded-xl text-xs font-black"
                  >
                    التالي
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* === ORDERS TAB === */}
      {activeTab === "orders" && (
        <div className="space-y-4">
          {/* Orders Filters */}
          <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md flex flex-col md:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="ابحث باسم الطالب أو الهاتف..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="h-11 pl-4 pr-11 rounded-xl border-transparent bg-slate-50 dark:bg-slate-800 font-medium text-xs"
              />
            </div>
            <Select value={orderStatusFilter} onValueChange={setOrderStatusFilter}>
              <SelectTrigger className="md:w-44 h-11 rounded-xl border-transparent bg-slate-50 dark:bg-slate-800 font-bold text-xs">
                <SelectValue placeholder="حالة الطلب" />
              </SelectTrigger>
              <SelectContent className="rtl">
                <SelectItem value="all">كل الحالات</SelectItem>
                <SelectItem value="pending">في الانتظار</SelectItem>
                <SelectItem value="confirmed">مؤكد</SelectItem>
                <SelectItem value="shipped">تم الشحن</SelectItem>
                <SelectItem value="delivered">تم التوصيل</SelectItem>
                <SelectItem value="cancelled">ملغي</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Orders List */}
          {ordersLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredOrders.map((order) => {
                const st = statusLabels[order.status] || statusLabels.pending;
                const StIcon = st.icon;
                const isExpanded = expandedOrder === order.id;

                return (
                  <div
                    key={order.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-all"
                  >
                    {/* Main Row */}
                    <div
                      className="p-3 flex items-center gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      onClick={() => setExpandedOrder(isExpanded ? null : order.id)}
                    >
                      <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center flex-shrink-0">
                        <StIcon className={cn("w-5 h-5", st.color.includes("amber") ? "text-amber-500" : st.color.includes("blue") ? "text-blue-500" : st.color.includes("emerald") ? "text-emerald-500" : st.color.includes("indigo") ? "text-indigo-500" : "text-rose-500")} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {order.student_name}
                          </span>
                          <span className={cn("px-2 py-0.5 rounded text-[9px] font-black border", st.color)}>
                            {st.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 mt-0.5">
                          <span>{order.books?.title || "كتاب"}</span>
                          <span>•</span>
                          <span>{order.quantity} نسخة</span>
                          <span>•</span>
                          <span>{new Date(order.created_at).toLocaleDateString("ar-EG")}</span>
                        </div>
                      </div>

                      <div className="text-left flex-shrink-0">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {Number(order.total_price).toFixed(0)} ج.م
                        </span>
                      </div>

                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      )}
                    </div>

                    {/* Expanded Details */}
                    <AnimatePresence>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="px-4 pb-4 pt-1 border-t border-slate-100 dark:border-slate-800 space-y-3">
                            {/* Contact Info */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                                <Phone className="w-3.5 h-3.5 text-slate-400" />
                                <span className="font-bold" dir="ltr">{order.student_phone}</span>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 md:col-span-2">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                                <span className="font-bold truncate">{order.shipping_address || "غير محدد"}</span>
                              </div>
                            </div>

                            {order.notes && (
                              <div className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-800 p-2 rounded-lg">
                                <span className="font-black text-slate-400">ملاحظات: </span>
                                {order.notes}
                              </div>
                            )}

                            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                              <div className="mb-3 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                خط سير الطلب
                              </div>
                              <div className="grid gap-2 md:grid-cols-2">
                                {buildOrderTimeline(order).map((step) => (
                                  <div key={`${order.id}-${step.key}`} className="rounded-lg bg-white px-3 py-2 text-xs dark:bg-slate-900">
                                    <div className="font-black text-slate-800 dark:text-slate-200">{step.label}</div>
                                    <div className="mt-1 font-bold text-slate-400">
                                      {new Date(step.at).toLocaleString("ar-EG")}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex items-center gap-2 flex-wrap">
                              {order.status === "pending" && (
                                <>
                                  <Button
                                    onClick={() => updateOrderStatus(order.id, "confirmed")}
                                    className="h-8 px-4 rounded-lg bg-[var(--primary)] hover:opacity-90 text-white text-[11px] font-black gap-1.5"
                                  >
                                    <CheckCircle className="w-3.5 h-3.5" />
                                    تأكيد
                                  </Button>
                                  <Button
                                    onClick={() => updateOrderStatus(order.id, "cancelled")}
                                    variant="ghost"
                                    className="h-8 px-4 rounded-lg text-rose-600 hover:bg-rose-50 text-[11px] font-bold gap-1.5"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    إلغاء
                                  </Button>
                                </>
                              )}
                              {order.status === "confirmed" && (
                                <Button
                                  onClick={() => updateOrderStatus(order.id, "shipped")}
                                  className="h-8 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-black gap-1.5"
                                >
                                  <Truck className="w-3.5 h-3.5" />
                                  تم الشحن
                                </Button>
                              )}
                              {order.status === "shipped" && (
                                <Button
                                  onClick={() => updateOrderStatus(order.id, "delivered")}
                                  className="h-8 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black gap-1.5"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  تم التوصيل
                                </Button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}

              {filteredOrders.length === 0 && (
                <div className="py-16 text-center text-slate-400">
                  <Package className="w-10 h-10 mx-auto mb-3 text-slate-200" />
                  <p className="font-black text-sm">لا توجد طلبات</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========== BOOK ADD/EDIT DIALOG ========== */}
      <Dialog open={bookDialogOpen} onOpenChange={setBookDialogOpen}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden border-none shadow-2xl rounded-2xl bg-white dark:bg-slate-950 rtl">
          <div className="h-1.5 bg-[var(--primary)] shadow-sm shadow-[var(--primary-glow)]/50" />
          <div className="p-6">
            <DialogHeader className="mb-5 items-start">
              <DialogTitle className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {editingBook ? "تعديل الكتاب" : "إضافة كتاب جديد"}
              </DialogTitle>
              <DialogDescription className="text-slate-500 font-bold text-xs">
                أدخل بيانات الكتاب بدقة
              </DialogDescription>
            </DialogHeader>

            <div className="grid md:grid-cols-2 gap-5">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                    عنوان الكتاب *
                  </Label>
                  <Input
                    value={bookForm.title}
                    onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })}
                    className="h-10 rounded-xl text-xs"
                    placeholder="مثال: مذكرة الكيمياء العضوية"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                    المؤلف
                  </Label>
                  <Input
                    value={bookForm.author}
                    onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })}
                    className="h-10 rounded-xl text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                      المرحلة *
                    </Label>
                    <Select
                      value={bookForm.grade_level}
                      onValueChange={(v) => setBookForm({ ...bookForm, grade_level: v })}
                    >
                      <SelectTrigger className="h-10 rounded-xl font-bold text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rtl">
                        <SelectItem value="الأول الثانوي">الأول الثانوي</SelectItem>
                        <SelectItem value="الثاني الثانوي">الثاني الثانوي</SelectItem>
                        <SelectItem value="الثالث الثانوي">الثالث الثانوي</SelectItem>
                        <SelectItem value="عام">عام</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                      المادة *
                    </Label>
                    <Input
                      value={bookForm.subject}
                      onChange={(e) => setBookForm({ ...bookForm, subject: e.target.value })}
                      className="h-10 rounded-xl text-xs"
                      placeholder="كيمياء"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                      السعر (ج.م) *
                    </Label>
                    <Input
                      type="number"
                      value={bookForm.price}
                      onChange={(e) => setBookForm({ ...bookForm, price: Number(e.target.value) })}
                      className="h-10 rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                      سعر الخصم
                    </Label>
                    <Input
                      type="number"
                      value={bookForm.discount_price || ""}
                      onChange={(e) =>
                        setBookForm({ ...bookForm, discount_price: e.target.value ? Number(e.target.value) : null })
                      }
                      className="h-10 rounded-xl text-xs"
                      placeholder="اختياري"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                      المخزون
                    </Label>
                    <Input
                      type="number"
                      value={bookForm.stock_quantity}
                      onChange={(e) => setBookForm({ ...bookForm, stock_quantity: Number(e.target.value) })}
                      className="h-10 rounded-xl text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                    وصف الكتاب
                  </Label>
                  <Textarea
                    value={bookForm.description}
                    onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })}
                    className="h-[80px] rounded-xl resize-none text-xs"
                    placeholder="وصف مختصر..."
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                    رابط صورة الغلاف
                  </Label>
                  <Input
                    value={bookForm.cover_image_url}
                    onChange={(e) => setBookForm({ ...bookForm, cover_image_url: e.target.value })}
                    className="h-10 rounded-xl text-xs"
                    placeholder="https://example.com/cover.jpg"
                    dir="ltr"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="font-black text-[10px] uppercase tracking-widest text-slate-500">
                    حالة النشر
                  </Label>
                  <Select
                    value={bookForm.status}
                    onValueChange={(v) => setBookForm({ ...bookForm, status: v })}
                  >
                    <SelectTrigger className="h-10 rounded-xl font-bold text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rtl">
                      <SelectItem value="draft">مسودة</SelectItem>
                      <SelectItem value="published">منشور</SelectItem>
                      <SelectItem value="out_of_stock">نفذت الكمية</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button variant="ghost" onClick={() => setBookDialogOpen(false)} className="h-10 px-5 rounded-xl font-bold text-xs">
                إلغاء
              </Button>
              <Button onClick={handleSaveBook} className="h-10 px-8 rounded-xl bg-blue-600 hover:bg-blue-700 font-black gap-2 text-xs">
                <Save className="w-4 h-4" /> حفظ
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-md p-6 rounded-2xl bg-white dark:bg-slate-950 rtl border-none shadow-2xl">
          <div className="flex flex-col items-center gap-5 text-center">
            <div className="w-16 h-16 rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <DialogTitle className="text-xl font-black text-slate-900 dark:text-white">
                حذف الكتاب؟
              </DialogTitle>
              <DialogDescription className="font-medium text-slate-500 text-sm">
                سيتم حذف هذا الكتاب نهائياً ولن يمكن استرجاعه.
              </DialogDescription>
            </div>
            <div className="flex w-full gap-3">
              <Button variant="ghost" className="flex-1 h-11 rounded-xl font-bold" onClick={() => setDeleteDialogOpen(false)}>
                تراجع
              </Button>
              <Button
                variant="destructive"
                className="flex-1 h-11 rounded-xl font-black gap-2 bg-rose-600 hover:bg-rose-700"
                onClick={handleDeleteBook}
              >
                <Trash2 className="w-4 h-4" /> تأكيد الحذف
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
