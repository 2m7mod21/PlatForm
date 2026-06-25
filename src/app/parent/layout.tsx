"use client";

import React from 'react';
import { useAuth } from "@/hooks/useAuth";
import { 
  LogOut, 
  Sparkles, 
  User, 
  ChevronRight,
  ShieldCheck,
  Bell
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export default function ParentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, clearAuth } = useAuth();
  const router = useRouter();
  const supabase = createClient();
  const [queryClient] = React.useState(() => new QueryClient());

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      clearAuth();
      // Clear parent cookies
      document.cookie = "manasa_role=; path=/; max-age=0";
      document.cookie = "manasa_student_id=; path=/; max-age=0";
      toast.success("تم تسجيل الخروج بنجاح");
      router.push("/parent/login");
      router.refresh();
    } catch (error) {
      toast.error("حدث خطأ أثناء تسجيل الخروج");
    }
  };

  return (
    <QueryClientProvider client={queryClient}>
    <div className="min-h-screen bg-slate-950 text-white font-sans rtl selection:bg-amber-500/20" dir="rtl">
      
      {/* Premium Parent Header */}
      <header className="sticky top-0 z-[100] bg-slate-950/80 backdrop-blur-xl border-b border-slate-900">
         <div className="max-w-[1400px] mx-auto px-6 h-20 flex items-center justify-between">
            <div className="flex items-center gap-6">
               <div className="flex items-center gap-3 group">
                  <div className="w-10 h-10 bg-amber-600 rounded-xl flex items-center justify-center shadow-lg group-hover:rotate-6 transition-transform">
                     <Sparkles className="w-5 h-5 text-white" />
                  </div>
                  <div>
                     <h1 className="text-sm font-black text-white leading-none">بوابة ولي الأمر</h1>
                     <p className="text-[10px] font-bold text-amber-500 mt-1 uppercase tracking-widest">تطبيق مانسا التعليمي</p>
                  </div>
               </div>
               
               <div className="h-8 w-px bg-slate-900 hidden md:block" />
               
               {/* Student Chip */}
               <div className="hidden md:flex items-center gap-3 bg-slate-900 border border-slate-850 px-4 py-2 rounded-2xl">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500">
                     <User className="w-4 h-4" />
                  </div>
                  <div className="text-right">
                     <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1">ابنك الطالب</p>
                     <p className="text-xs font-black text-white leading-none">{profile?.full_name || "جاري التحميل..."}</p>
                  </div>
               </div>
            </div>

            <div className="flex items-center gap-3">
               <Button variant="ghost" size="icon" className="w-10 h-10 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-400">
                  <Bell className="w-5 h-5" />
               </Button>
               <Button 
                  onClick={handleLogout}
                  variant="ghost" 
                  className="h-11 px-5 rounded-2xl bg-rose-500/10 hover:bg-rose-500 hover:text-white text-rose-500 transition-all font-black text-xs gap-2"
               >
                  تسجيل الخروج <LogOut className="w-4 h-4" />
               </Button>
            </div>
         </div>
      </header>

      <main className="max-w-[1400px] mx-auto px-6 py-10 pb-32 animate-in fade-in slide-in-from-bottom-4 duration-700">
         
         {/* Welcome Section */}
         <div className="mb-12 space-y-2">
            <div className="flex items-center gap-3 mb-2">
               <span className="px-3 py-1 bg-amber-500/10 text-amber-500 text-[9px] font-black uppercase tracking-widest rounded-full border border-amber-500/20">
                  لوحة المتابعة
               </span>
               <div className="h-px flex-1 bg-slate-900" />
            </div>
            <h2 className="text-4xl font-black text-white tracking-tighter uppercase leading-tight">
               أهلاً بك، {profile?.parent_name || "ولي الأمر"} 👋
            </h2>
            <p className="text-slate-400 font-bold text-lg max-w-2xl">
               هنا يمكنك متابعة كل ما يخص المستوى التعليمي والمالي للطالب {profile?.full_name} بدقة وشفافية.
            </p>
         </div>

         {children}
      </main>

      {/* Footer Branding */}
      <footer className="py-12 border-t border-slate-900 opacity-40">
         <div className="max-w-[1400px] mx-auto px-6 text-center space-y-4">
            <div className="flex items-center justify-center gap-3">
               <ShieldCheck className="w-5 h-5" />
               <p className="text-[10px] font-black uppercase tracking-widest">تشفير كامل للبيانات وأمان عالي المستوى</p>
            </div>
            <p className="text-[9px] font-bold">جميع الحقوق محفوظة منصة مانسا التعليمية © {new Date().getFullYear()}</p>
         </div>
      </footer>

    </div>
    </QueryClientProvider>
  );
}
