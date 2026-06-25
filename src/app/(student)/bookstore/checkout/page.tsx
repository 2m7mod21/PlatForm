"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { 
  CreditCard, 
  Wallet, 
  ShieldCheck, 
  Loader2, 
  CheckCircle2, 
  Smartphone,
  ChevronLeft,
  Image as ImageIcon,
  Copy,
  LayoutDashboard,
  MessageCircle,
  ChevronRight,
  Info,
  Check,
  Truck,
  BookText,
  Trash2,
  MapPin,
  Banknote,
  Navigation,
  User,
  ShoppingCart
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { incrementCouponUsage } from "@/app/actions/coupon";
import { useAuth } from "@/hooks/useAuth";
import { useCartStore } from "@/store/useCartStore";
import { PaymentPolicies } from "@/components/shared/PaymentPolicies";

export default function BookstoreCheckoutPage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const cartItems = useCartStore((state) => state.items);
  const getTotalPrice = useCartStore((state) => state.getTotalPrice);
  const updateQuantity = useCartStore((state) => state.updateQuantity);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);

  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const { profile: liveProfile, isInitialized: authInitialized } = useAuth();
  const [user, setUser] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "wallet" | "platform_wallet" | null>(null);
  const walletNumber = "01021481077"; 

  const [deliveryForm, setDeliveryForm] = useState({
    fullName: "",
    phone: "",
    address: "",
    governorate: "",
    notes: ""
  });

  const [storeSettings, setStoreSettings] = useState<any>({ shipping_cost: 0, enabled_payment_methods: ["cod"] });
  const [promoCode, setPromoCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);

  const [walletForm, setWalletForm] = useState({
    senderName: "",
    senderPhone: "",
    screenshot: null as File | null
  });
  
  const [walletBalance, setWalletBalance] = useState(0);
  const [showPolicies, setShowPolicies] = useState(false);
  const [agreedToPolicies, setAgreedToPolicies] = useState(false);

  useEffect(() => {
    if (liveProfile) {
      setWalletBalance(liveProfile.wallet_balance || 0);
      setDeliveryForm(prev => ({
        ...prev,
        fullName: prev.fullName || liveProfile.full_name || "",
        phone: prev.phone || liveProfile.phone || "",
      }));
    }
  }, [liveProfile]);

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    fetchUser();
  }, [supabase]);

  const fetchStoreSettings = useCallback(async () => {
    const { data } = await supabase.from('store_settings').select('*').single();
    if (data) setStoreSettings(data);
  }, [supabase]);

  useEffect(() => { 
    fetchStoreSettings();
  }, [fetchStoreSettings]);

  // If cart is empty and not checked out
  useEffect(() => {
     if (cartItems.length === 0 && !isSuccess && !isLoading) {
        toast.info("سلة المشتريات فارغة");
        router.push("/bookstore");
     }
  }, [cartItems.length, isSuccess, isLoading, router]);

  const copyNumber = () => {
    navigator.clipboard.writeText(walletNumber);
    toast.success("تم نسخ الرقم بنجاح! 📋");
  };

  const applyPromoCode = async () => {
    if (!promoCode || cartItems.length === 0) return;
    setIsApplyingPromo(true);
    try {
      const { data: coupon, error } = await supabase
        .from('coupons')
        .select('*')
        .eq('code', promoCode.trim().toUpperCase())
        .single();
      if (error || !coupon) {
        toast.error("كود الخصم غير موجود أو مكتوب بالشكل الخطأ");
        setDiscount(0); return;
      }
      if (coupon.max_uses && coupon.used_count >= coupon.max_uses) {
        toast.error("الكود وصل لأقصى عدد استخدام");
        setDiscount(0); return;
      }
      if (coupon.expires_at && new Date(coupon.expires_at) < new Date()) {
        toast.error("انتهت صلاحية الكود");
        setDiscount(0); return;
      }
      let calculatedDiscount = 0;
      const cartTotal = getTotalPrice();
      if (coupon.discount_type === 'fixed_amount') {
         calculatedDiscount = coupon.discount_value;
      } else if (coupon.discount_type === 'percentage') {
         calculatedDiscount = Math.round((cartTotal * coupon.discount_value) / 100);
      } else {
         calculatedDiscount = cartTotal;
      }
      calculatedDiscount = Math.min(calculatedDiscount, cartTotal);
      setDiscount(calculatedDiscount);
      toast.success("تم تطبيق الخصم بنجاح! ✨");
    } catch (err) {
      toast.error("حدث خطأ أثناء فحص الكود");
    } finally {
      setIsApplyingPromo(false);
    }
  };

  const nextStep = () => {
    if (cartItems.length === 0) return toast.error("سلة المشتريات فارغة");

    if (currentStep === 1 && (!deliveryForm.fullName || !deliveryForm.phone || !deliveryForm.address || !deliveryForm.governorate)) {
       return toast.warning("يرجى ملء جميع بيانات التوصيل بما فيها المحافظة");
    }

    if (currentStep === 2 && !paymentMethod) return toast.warning("يرجى اختيار وسيلة الدفع");
    
    if (currentStep === 2 && paymentMethod === 'platform_wallet' && walletBalance < (getTotalPrice() + storeSettings.shipping_cost - discount)) {
       return toast.error("رصيدك الحالي غير كافٍ للطلب. يمكنك اختيار وسيلة دفع أخرى.");
    }
    
    if (currentStep === 3 && paymentMethod === 'wallet' && (!walletForm.senderName || !walletForm.senderPhone || !walletForm.screenshot)) {
       return toast.warning("يرجى إكمال البيانات ورفع صورة إيصال التحويل");
    }

    if (currentStep === 3 && !agreedToPolicies) {
       return toast.warning("يرجى الموافقة على سياسة الدفع والاسترجاع أولاً");
    }

    setCurrentStep(prev => prev + 1);
  };

  const prevStep = () => setCurrentStep(prev => prev - 1);

  const handleFinalCheckout = async () => {
    if (!user || cartItems.length === 0) return;
    setIsLoading(true);
    try {
        const finalPrice = getTotalPrice() + storeSettings.shipping_cost - discount;

        if (paymentMethod === 'platform_wallet') {
           if (walletBalance < finalPrice) throw new Error("الرصيد غير كافٍ");

           // 1. Update Profile Balance
           const { error: balError } = await supabase
              .from('profiles')
              .update({ wallet_balance: walletBalance - finalPrice })
              .eq('id', user.id);
           if (balError) throw balError;
        }

        let screenshotUrl = null;
        if (paymentMethod === 'wallet' && walletForm.screenshot) {
            const fileExt = walletForm.screenshot.name.split('.').pop();
            const fileName = `bookorder-${user.id}-${Math.random()}.${fileExt}`;
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('payment_proofs')
                .upload(fileName, walletForm.screenshot);
            if (uploadError) throw uploadError;
            const { data: { publicUrl } } = supabase.storage.from('payment_proofs').getPublicUrl(fileName);
            screenshotUrl = publicUrl;
        }

        // Insert Orders
        const ordersData = cartItems.map(item => ({
            student_id: user.id,
            book_id: item.bookId,
            quantity: item.quantity,
            total_price: item.price * item.quantity,
            student_name: deliveryForm.fullName,
            student_phone: deliveryForm.phone,
            shipping_address: `${deliveryForm.governorate} - ${deliveryForm.address}`,
            status: paymentMethod === 'platform_wallet' ? 'confirmed' : 'pending',
            notes: `Payment: ${paymentMethod}. ${
              paymentMethod === 'wallet' 
              ? `Sender: ${walletForm.senderName}, Img: ${screenshotUrl}` 
              : ''
            } | Coupon: ${promoCode || 'None'} | ${deliveryForm.notes}`
        }));

        const { error: orderError } = await supabase.from('book_orders').insert(ordersData);
        if (orderError) throw orderError;

        if (paymentMethod === 'platform_wallet') {
           // Create Instant Payment Record for books
           await supabase
              .from('payments')
              .insert({
                  user_id: user.id,
                  amount_egp: finalPrice,
                  method: 'wallet',
                  status: 'paid',
                  processed_at: new Date().toISOString(),
                  metadata: { type: 'book_purchase', items: cartItems.length }
              });
        }

        // Increment coupon if used
        if (promoCode) {
            await incrementCouponUsage(promoCode);
        }

        clearCart();
        setIsSuccess(true);
        toast.success("تم تأكيد طلبك بنجاح! 🎉");
    } catch (err: any) {
        toast.error("فشل إرسال الطلب: " + err.message);
    } finally {
        setIsLoading(false);
    }
  };

  const finalPrice = getTotalPrice() + storeSettings.shipping_cost - discount;
  const steps = [
    { id: 1, name: "معلومات التوصيل" },
    { id: 2, name: "الوسيلة" },
    { id: 3, name: "التأكيد" }
  ];

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-[#FDFDFD] dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-right rtl" dir="rtl">
         <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-card w-full max-w-2xl rounded-[3rem] border border-card-border shadow-card-shadow p-10 md:p-16 text-center space-y-10"
         >
            <div className="relative">
               <div className="w-24 h-24 bg-[#2D1F7B]/10 rounded-[2rem] flex items-center justify-center mx-auto text-[#2D1F7B] rotate-6 shadow-xl shadow-[#2D1F7B]/10">
                  <CheckCircle2 className="w-12 h-12" />
               </div>
            </div>

            <div className="space-y-4">
               <h2 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter uppercase">تم استلام طلبك بنجاح! 📦🎉</h2>
               <p className="text-slate-500 font-bold text-lg leading-relaxed max-w-lg mx-auto">
                  {paymentMethod === 'platform_wallet' 
                    ? 'تم تأكيد الدفع من محفظتك بنجاح وبدأنا بتجهيز شحنتك المكونة من مكتبتنا المميزة. سيتم التواصل معك قريباً للتوصيل.'
                    : 'لقد استلمنا طلبك وجاري مراجعته. سيتم التواصل معك قريباً على رقم هاتفك لتأكيد عملية الشحن والتوصيل.'}
               </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6">
                <Link href="/bookstore" className="w-full">
                  <Button className="w-full h-16 bg-primary hover:opacity-90 text-primary rounded-2xl font-black text-lg gap-3 shadow-xl active:scale-[0.98] transition-all">
                     <BookText className="w-6 h-6" /> العودة للمكتبة
                  </Button>
               </Link>
               <Button variant="outline" className="w-full h-16 rounded-2xl border-slate-200 border-2 font-black text-lg gap-3 text-slate-700 dark:text-slate-300 hover:bg-slate-50 transition-all cursor-not-allowed">
                  <Truck className="w-6 h-6 text-[#2D1F7B]" /> تتبع الشحنة قريباً
               </Button>
            </div>
         </motion.div>
      </div>
    );
  }

  // If loading user or not initialized
  if (!user && !isLoading) {
    return <div className="min-h-screen bg-[#FDFDFD] flex items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-[100vh] bg-[#FDFDFD] dark:bg-slate-950 font-sans text-right pb-20 rtl selection:bg-[#2D1F7B]/20" dir="rtl">
      <PaymentPolicies 
        isOpen={showPolicies} 
        onClose={() => setShowPolicies(false)} 
        type="book"
      />
      <header className="border-b border-card-border bg-card/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-[1400px] mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.back()} className="w-10 h-10 rounded-xl bg-background border border-card-border flex items-center justify-center hover:bg-slate-100 transition-all group">
               <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground" />
            </button>
            <div>
               <h1 className="text-sm font-black text-slate-900 dark:text-white leading-none">إتمام الطلب</h1>
               <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest leading-none">خطوات بسيطة لوصول كتبك</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-primary px-3 md:px-4 py-2 rounded-xl">
             <ShieldCheck className="w-4 h-4 text-primary" />
             <span className="text-[10px] font-black text-primary uppercase tracking-widest leading-none hidden sm:inline">طلب آمن ومضمون</span>
             <span className="text-[10px] font-black text-primary uppercase tracking-widest leading-none sm:hidden">آمن</span>
          </div>
        </div>
      </header>

      <div className="max-w-[1400px] mx-auto px-6 py-10">
         <div className="grid lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-8 space-y-6">
                <div className="bg-card rounded-[2rem] border border-card-border shadow-card-shadow overflow-hidden">
                  <div className="bg-background px-4 md:px-8 py-5 border-b border-card-border flex items-center gap-3 md:gap-4 overflow-x-auto no-scrollbar">
                       {steps.map((step, idx) => (
                          <React.Fragment key={step.id}>
                             <div className="flex-shrink-0 flex items-center gap-2">
                                <div className={cn(
                                   "w-7 h-7 md:w-8 md:h-8 rounded-lg flex items-center justify-center text-[10px] md:text-xs font-black transition-all",
                                   currentStep === step.id ? "bg-primary text-primary shadow-lg shadow-primary" : 
                                   currentStep > step.id ? "bg-primary text-primary" : "bg-white dark:bg-slate-900 text-slate-300 border border-slate-100 dark:border-slate-800"
                                )}>
                                   {currentStep > step.id ? <Check className="w-4 h-4" /> : step.id}
                                </div>
                                <span className={cn(
                                   "text-[10px] md:text-[11px] font-black uppercase tracking-widest leading-none hidden xs:inline",
                                   currentStep === step.id ? "text-slate-900 dark:text-white" : "text-slate-300"
                                )}>{step.name}</span>
                             </div>
                             {idx < steps.length - 1 && <ChevronLeft className="w-3 h-3 text-slate-200 shrink-0 mx-1 md:mx-2" />}
                          </React.Fragment>
                       ))}
                   </div>

                  <div className="p-8 md:p-12 min-h-[400px]">
                     <AnimatePresence mode="wait">
                        
                        {/* 1. DELIVERY FORM */}
                        {currentStep === 1 && (
                           <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
                              <div className="space-y-2">
                                 <h2 className="text-2xl font-black text-foreground tracking-tight">بيانات الشحن والتوصيل 📍</h2>
                                 <p className="text-sm font-bold text-muted-foreground leading-relaxed">أدخل تفاصيل العنوان والاتصال لنتمكن من توصيل الطلب إليك بسلام وسرعة.</p>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-100 dark:border-slate-800/50 mt-4">
                                 <div className="space-y-1.5 pt-4">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">الاسم بالكامل *</label>
                                    <div className="relative">
                                      <User className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                                      <Input value={deliveryForm.fullName} onChange={e => setDeliveryForm(prev => ({ ...prev, fullName: e.target.value }))} className="h-12 rounded-xl text-xs font-bold pr-11" placeholder="أدخل اسمك الحقيقي" />
                                    </div>
                                 </div>
                                 <div className="space-y-1.5 pt-4">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">رقم الهاتف (للتواصل السريع) *</label>
                                    <div className="relative">
                                      <Smartphone className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                                      <Input value={deliveryForm.phone} onChange={e => setDeliveryForm(prev => ({ ...prev, phone: e.target.value }))} className="h-12 rounded-xl text-xs font-bold pr-11" placeholder="01xxxxxxxxx" dir="ltr" />
                                    </div>
                                 </div>
                                 <div className="space-y-1.5 pt-4 md:col-span-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">المحافظة *</label>
                                    <Select value={deliveryForm.governorate} onValueChange={v => setDeliveryForm(prev => ({...prev, governorate: v}))}>
                                       <SelectTrigger className="h-12  rounded-xl text-xs font-bold border-slate-200 dark:border-slate-800 focus:ring-[#2D1F7B]/20">
                                          <SelectValue placeholder="اختر المحافظة" />
                                       </SelectTrigger>
                                       <SelectContent className="rtl max-h-56" style={{backgroundColor: "#0f172b"}}>
                                          {["القاهرة", "الجيزة", "الإسكندرية", "الدقهلية", "الشرقية", "المنوفية", "القليوبية", "البحيرة", "الغربية", "بور سعيد", "دمياط", "الإسماعيلية", "السويس", "كفر الشيخ", "الفيوم", "بني سويف", "مطروح", "شمال سيناء", "جنوب سيناء", "المنيا", "أسيوط", "سوهاج", "قنا", "البحر الأحمر", "الأقصر", "أسوان", "الوادى الجديد"].map(gov => (
                                             <SelectItem key={gov} value={gov} className="text-xs font-bold font-sans">{gov}</SelectItem>
                                          ))}
                                       </SelectContent>
                                    </Select>
                                 </div>
                                 <div className="space-y-1.5 md:col-span-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">العنوان التفصيلي *</label>
                                    <div className="relative">
                                      <MapPin className="absolute right-4 top-4 w-4 h-4 text-slate-300" />
                                      <Textarea value={deliveryForm.address} onChange={e => setDeliveryForm(prev => ({ ...prev, address: e.target.value }))} className="h-24 rounded-xl text-xs font-bold resize-none pr-11 pt-4 leading-relaxed" placeholder="المحافظة - المدينة - الشارع - رقم العقار - علامة مميزة..." />
                                    </div>
                                 </div>
                                 <div className="space-y-1.5 md:col-span-2">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">ملاحظات لشركة الشحن (اختياري)</label>
                                    <div className="relative">
                                      <MessageCircle className="absolute right-4 top-4 w-4 h-4 text-slate-300" />
                                      <Textarea value={deliveryForm.notes} onChange={e => setDeliveryForm(prev => ({ ...prev, notes: e.target.value }))} className="h-16 rounded-xl text-xs font-bold resize-none pr-11 pt-4" placeholder="مثال: يرجى التوصيل في الفترة المسائية" />
                                    </div>
                                 </div>
                              </div>
                           </motion.div>
                        )}

                        {/* 2. PAYMENT METHOD */}
                        {currentStep === 2 && (
                           <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
                              <div className="space-y-2">
                                 <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">طريقة الدفع 💸</h2>
                                 <p className="text-sm font-bold text-slate-400 leading-relaxed">كيف تود سداد قيمة هذا الطلب؟ اختر الوسيلة الأنسب لك.</p>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 pt-2 border-t border-slate-100 dark:border-slate-800/50 mt-4">
                                 {storeSettings.enabled_payment_methods?.includes('cod') && (
                                   <div onClick={() => setPaymentMethod('cod')} className={cn("relative p-6 mt-4 rounded-[2rem] border-2 transition-all duration-300 group cursor-pointer", paymentMethod === 'cod' ? "border-[#2D1F7B] bg-[#2D1F7B]/5 shadow-lg" : "border-card-border bg-background hover:border-[#2D1F7B]/40")}>
                                      <div className="flex flex-col items-center gap-4 text-center">
                                         <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white transition-all shadow-md", paymentMethod === 'cod' ? "bg-[#2D1F7B]" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                                            <Banknote className="w-6 h-6" />
                                         </div>
                                         <div>
                                            <h3 className="font-black text-slate-900 dark:text-white text-base leading-none">الدفع عند الاستلام</h3>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-2 leading-none">COD</p>
                                         </div>
                                      </div>
                                   </div>
                                 )}
                                 
                                 {storeSettings.enabled_payment_methods?.includes('platform_wallet') && (
                                   <div onClick={() => setPaymentMethod('platform_wallet')} className={cn("relative p-6 mt-4 rounded-[2rem] border-2 transition-all duration-300 group cursor-pointer", paymentMethod === 'platform_wallet' ? "border-[#2D1F7B] bg-[#2D1F7B]/5 shadow-lg" : "border-card-border bg-background hover:border-[#2D1F7B]/40")}>
                                       <div className="flex flex-col items-center gap-4 text-center">
                                          <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white transition-all shadow-md", paymentMethod === 'platform_wallet' ? "bg-emerald-600" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                                             <Wallet className="w-6 h-6" />
                                          </div>
                                          <div>
                                             <h3 className="font-black text-slate-900 dark:text-white text-base leading-none">محفظة المنصة</h3>
                                             <p className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mt-2 leading-none">متاح: {walletBalance} ج.م</p>
                                          </div>
                                       </div>
                                   </div>
                                 )}

                                 {storeSettings.enabled_payment_methods?.includes('wallet') && (
                                   <div onClick={() => setPaymentMethod('wallet')} className={cn("relative p-6 mt-4 rounded-[2rem] border-2 transition-all duration-300 group cursor-pointer", paymentMethod === 'wallet' ? "border-[#2D1F7B] bg-[#2D1F7B]/5 shadow-lg" : "border-card-border bg-background hover:border-[#2D1F7B]/40")}>
                                      <div className="flex flex-col items-center gap-4 text-center">
                                         <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center text-white transition-all shadow-md", paymentMethod === 'wallet' ? "bg-slate-900" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                                            <Smartphone className="w-6 h-6" />
                                         </div>
                                         <div>
                                            <h3 className="font-black text-slate-900 dark:text-white text-base leading-none">فودافون كاش</h3>
                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-2 leading-none">تحويل وإرفاق إيصال</p>
                                         </div>
                                      </div>
                                   </div>
                                 )}
                              </div>
                           </motion.div>
                        )}

                        {/* 3. CONFIRMATION */}
                        {currentStep === 3 && (
                           <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="space-y-8">
                              {paymentMethod === 'wallet' ? (
                                 <div className="space-y-8">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                       <div className="p-6 bg-slate-950 text-white rounded-[2rem] space-y-5 border border-slate-800 shadow-2xl relative overflow-hidden group">
                                          <div className="absolute top-0 right-0 w-24 h-24 bg-[#2D1F7B]/50 rounded-full blur-3xl -mr-12 -mt-12" />
                                          <div className="space-y-1 relative z-10">
                                             <p className="text-[9px] font-black uppercase text-indigo-300 tracking-widest leading-none mb-1">القيمة المطلوب تحويلها</p>
                                             <div className="flex items-baseline gap-2">
                                                <h4 className="text-4xl font-black tracking-tight leading-none">{finalPrice}</h4>
                                                <span className="text-[10px] font-bold opacity-40 leading-none">ج.م</span>
                                             </div>
                                          </div>
                                          <div className="space-y-2 relative z-10">
                                              <p className="text-[10px] font-bold text-white/50 leading-none">رقم التحويل الرسمي (للمكتبة):</p>
                                              <div className="flex items-center justify-between bg-white/5 border border-white/10 p-3 rounded-2xl group-hover:border-[#2D1F7B]/80 transition-all">
                                                 <span className="text-xl font-black tracking-widest tabular-nums leading-none text-white">{walletNumber}</span>
                                                 <button onClick={copyNumber} className="w-9 h-9 bg-[#2D1F7B] rounded-xl flex items-center justify-center hover:bg-[#1C1355] transition-all active:scale-90 shadow-lg"><Copy className="w-4 h-4" /></button>
                                              </div>
                                          </div>
                                       </div>
                                       <div className="space-y-4 flex flex-col justify-center">
                                          <div className="space-y-2">
                                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2 leading-none">اسمك في المحفظة</label>
                                             <Input value={walletForm.senderName} onChange={e => setWalletForm({...walletForm, senderName: e.target.value})} className="h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 font-bold text-slate-900 dark:text-white" placeholder="الاسم ثلاثي" />
                                          </div>
                                          <div className="space-y-2">
                                             <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2 leading-none">الرقم المحول منه</label>
                                             <Input value={walletForm.senderPhone} onChange={e => setWalletForm({...walletForm, senderPhone: e.target.value})} className="h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 font-bold tracking-widest text-slate-900 dark:text-white" placeholder="01XXX..." dir="ltr" />
                                          </div>
                                       </div>
                                    </div>
                                    <div className="space-y-2">
                                       <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-2 leading-none">إيصال التحويل (Screenshot) *ضروري</label>
                                       <div 
                                          onClick={() => fileInputRef.current?.click()}
                                          className={cn(
                                             "relative border-2 border-dashed rounded-2xl p-6 md:p-8 transition-all text-center group cursor-pointer",
                                             walletForm.screenshot ? "border-emerald-500 bg-emerald-50/10" : "border-slate-200 dark:border-slate-700 hover:bg-slate-50/50 hover:border-[#2D1F7B]"
                                          )}
                                       >
                                          <input 
                                             type="file" 
                                             ref={fileInputRef}
                                             className="hidden" 
                                             accept="image/*"
                                             onChange={e => setWalletForm({...walletForm, screenshot: e.target.files?.[0] || null})} 
                                          />
                                          <div className="flex flex-col items-center">
                                             <ImageIcon className={cn("w-8 h-8 mb-2 transition-all group-hover:scale-110", walletForm.screenshot ? "text-emerald-500" : "text-slate-200")} />
                                             <p className={cn("text-[10px] font-black uppercase tracking-widest leading-none", walletForm.screenshot ? "text-emerald-600" : "text-slate-500")}>
                                                {walletForm.screenshot ? `تم اختيار: ${walletForm.screenshot.name}` : "اضغط هنا لرفع صورة الإيصال"}
                                             </p>
                                             {walletForm.screenshot && (
                                                <p className="text-[8px] text-emerald-500 mt-2">انقر لتغيير الصورة</p>
                                             )}
                                          </div>
                                       </div>
                                    </div>
                                 </div>
                              ) : (
                                <div className="py-14 text-center space-y-8">
                                  <div className="w-20 h-20 bg-emerald-50 rounded-[1.5rem] flex items-center justify-center mx-auto text-emerald-600 shadow-xl shadow-emerald-500/10 rotate-3">
                                     <CheckCircle2 className="w-10 h-10" />
                                  </div>
                                  <div className="space-y-2">
                                     <h2 className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter uppercase">تأكيد نهائي للطلب ✅</h2>
                                     <p className="text-sm font-bold text-slate-500 max-w-sm mx-auto leading-relaxed">يرجى التأكد من المنتجات والعنوان قبل تأكيد إرسال الطلب بشكل نهائي.</p>
                                  </div>

                                  <div className="max-w-md mx-auto pt-6">
                                     <label 
                                       className={cn(
                                         "flex items-start gap-3 p-4 rounded-2xl border-2 transition-all cursor-pointer group",
                                         agreedToPolicies ? "border-[#2D1F7B] bg-[#2D1F7B]/5" : "border-slate-100 dark:border-slate-800 hover:border-[#2D1F7B]/40"
                                       )}
                                     >
                                        <div className="pt-0.5">
                                           <div className={cn(
                                              "w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all",
                                              agreedToPolicies ? "bg-[#2D1F7B] border-[#2D1F7B]" : "border-slate-300 dark:border-slate-700"
                                           )}>
                                              {agreedToPolicies && <Check className="w-3.5 h-3.5 text-white" />}
                                           </div>
                                           <input 
                                              type="checkbox" 
                                              className="hidden" 
                                              checked={agreedToPolicies} 
                                              onChange={(e) => setAgreedToPolicies(e.target.checked)} 
                                           />
                                        </div>
                                        <p className="text-xs font-bold text-slate-600 dark:text-slate-400 leading-relaxed text-right">
                                           أوافق على <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowPolicies(true); }} className="text-[#2D1F7B] underline decoration-dotted underline-offset-4 hover:opacity-80">سياسة الدفع والاسترجاع</button> وقوانين المنصة الخاصة بالكتب.
                                        </p>
                                     </label>
                                  </div>
                                </div>
                              )}
                           </motion.div>
                        )}
                     </AnimatePresence>
                  </div>

                  <div className="px-8 pb-10 flex flex-col md:flex-row gap-3 border-t border-slate-100 dark:border-slate-800/50 pt-8">
                     {currentStep > 1 && (
                        <Button onClick={prevStep} variant="ghost" className="h-14 px-8 rounded-2xl font-black text-xs text-slate-400 uppercase tracking-widest leading-none">السابق</Button>
                     )}
                      <Button 
                        onClick={currentStep === 3 ? handleFinalCheckout : nextStep} 
                        disabled={isLoading || (currentStep === 3 && !agreedToPolicies)} 
                        className={cn("flex-1 h-14 rounded-2xl font-black text-lg transition-all active:scale-[0.98] outline-none shadow-xl", currentStep === 3 ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20" : "bg-[#2D1F7B] hover:bg-[#1C1355] text-white shadow-[#2D1F7B]/10")}
                      >
                         {isLoading ? <Loader2 className="animate-spin w-6 h-6" /> : (currentStep === 3 ? "تأكيد الطلب نهائياً 🚀" : "الخطوة التالية ➡️")}
                      </Button>
                  </div>
               </div>
            </div>

            <div className="lg:col-span-4 space-y-6">
               <div className="bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-[2rem] shadow-sm p-6 space-y-6">
                  <h3 className="font-black text-lg text-slate-900 dark:text-white tracking-tight flex items-center gap-2"><ShoppingCart className="w-4 h-4 text-slate-400" /> سلة المشتريات</h3>
                  
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                     <AnimatePresence>
                        {cartItems.map(item => (
                           <motion.div key={item.bookId} layout initial={{opacity:0, scale:0.95}} animate={{opacity:1, scale:1}} exit={{opacity:0, scale:0.95}} className="flex gap-3 p-3 bg-slate-50 dark:bg-slate-800/30 rounded-2xl border border-slate-100 dark:border-slate-800 group relative">
                              <div className="w-16 h-[5rem] rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 relative">
                                 {item.cover_image_url ? (
                                    <Image src={item.cover_image_url} width={64} height={80} className="w-full h-full object-cover group-hover:scale-105 transition-transform" alt={item.title} />
                                 ) : (
                                    <BookText className="w-6 h-6 text-slate-300 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                                 )}
                              </div>
                              <div className="flex-1 min-w-0 flex flex-col pt-1">
                                 <h4 className="font-black text-[11px] text-slate-800 dark:text-white leading-tight line-clamp-2 pr-4">{item.title}</h4>
                                 <div className="mt-auto flex items-center justify-between">
                                    <p className="text-sm font-black text-[#2D1F7B]">{item.price} ج.م</p>
                                    <div className="flex items-center gap-1.5 bg-background dark:bg-slate-900 rounded-lg p-1 border border-card-border shadow-sm">
                                       <button onClick={() => updateQuantity(item.bookId, item.quantity - 1)} disabled={item.quantity <= 1} className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30">-</button>
                                       <span className="text-[10px] font-black w-3 text-center text-foreground">{item.quantity}</span>
                                       <button onClick={() => updateQuantity(item.bookId, item.quantity + 1)} disabled={item.quantity >= item.stock_quantity} className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-30">+</button>
                                    </div>
                                 </div>
                                 <button onClick={() => removeItem(item.bookId)} className="absolute top-3 left-3 w-6 h-6 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded-md flex items-center justify-center transition-all">
                                    <Trash2 className="w-3.5 h-3.5" />
                                 </button>
                              </div>
                           </motion.div>
                        ))}
                     </AnimatePresence>
                  </div>
                  
                  <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-slate-800">
                     <div className="flex justify-between items-center text-xs font-bold text-slate-400"><span>إجمالي عدد الكتب</span><span className="font-black text-slate-900 dark:text-white">{cartItems.reduce((sum,i)=>sum+i.quantity, 0)}</span></div>
                     <div className="flex justify-between items-center text-xs font-bold text-slate-400"><span>تكلفة المشتريات</span><span className="font-black text-slate-900 dark:text-white">{getTotalPrice()} ج.م</span></div>
                     <div className="flex justify-between items-center text-xs font-bold text-slate-400"><span>التوصيل</span><span className="font-black text-[#2D1F7B]">{storeSettings.shipping_cost} ج.م</span></div>

                     <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                        <div className="flex gap-2">
                           <Input placeholder="كود الخصم (إن وجد)" value={promoCode} onChange={e => setPromoCode(e.target.value)} className="h-10 text-[10px] font-black border-card-border bg-background rounded-xl text-foreground" />
                           <Button onClick={applyPromoCode} disabled={isApplyingPromo} className="h-10 bg-slate-900 dark:bg-slate-800 hover:bg-black text-white px-4 rounded-xl font-black text-[10px]">تطبيق</Button>
                        </div>
                        <AnimatePresence>
                           {discount > 0 && (
                              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex justify-between items-center px-3 py-2 bg-emerald-50 text-emerald-600 rounded-xl font-black">
                                 <span className="text-[10px] uppercase">كوبون فعال ✨</span><span className="text-xs">-{discount} ج.م</span>
                              </motion.div>
                           )}
                        </AnimatePresence>
                     </div>

                     <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center">
                        <div><span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block leading-none mb-2">الإجمالي النهائي</span><div className="text-3xl font-black text-primary tracking-tighter tabular-nums leading-none">{finalPrice}</div></div><div className="text-[10px] font-black text-slate-400/50 uppercase tracking-widest rotate-90 origin-right whitespace-nowrap leading-none">جنية مصري</div>
                     </div>
                  </div>
               </div>
            </div>
         </div>
      </div>
    </div>
  );
}
