"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ar from "@/i18n/ar.json";
import { 
  Users, 
  Settings, 
  BookOpen, 
  CreditCard, 
  LayoutDashboard, 
  MessageSquare, 
  Bell, 
  LogOut, 
  Menu,
  BarChart,
  Search,
  Tags,
  Activity,
  MessagesSquare,
  BrainCircuit,
  ClipboardCheck,
  ShieldCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { motion, AnimatePresence } from "framer-motion";

import { ThemeToggle } from "./ThemeToggle";

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [counts, setCounts] = useState({
    pendingUsers: 0,
    pendingPayments: 0,
    support: 0
  });
  const [userData, setUserData] = useState<{ name: string; email: string; role?: string; permissions?: string[] } | null>(null);
  const supabase = createClient();

  useEffect(() => {
    const fetchUserData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, permissions")
          .eq("id", user.id)
          .single();

        setUserData({
          name: user.user_metadata?.full_name || user.user_metadata?.name || "المسؤول",
          email: user.email || "admin@ensan.com",
          role: profile?.role,
          permissions: profile?.permissions || []
        });
      }
    };
    fetchUserData();

    const fetchCounts = async () => {
      const [
        { count: uCount }, 
        { count: pCount },
        { count: sCount }
      ] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }).in('approval_status', ['pending', 'pending_verification']).eq('role', 'student'),
        supabase.from('payments').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        supabase.from('support_tickets').select('*', { count: 'exact', head: true }).eq('status', 'open')
      ]);
      setCounts({
        pendingUsers: uCount || 0,
        pendingPayments: pCount || 0,
        support: sCount || 0
      });
    };
    fetchCounts();

    // Real-time Subscriptions
    const channels = [
      supabase.channel('admin_counts')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, fetchCounts)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, fetchCounts)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, fetchCounts)
        .subscribe()
    ];

    return () => {
      supabase.removeChannel(channels[0]);
    };
  }, [supabase]);

  const allNavItems = useMemo(() => [
    { href: "/admin", icon: LayoutDashboard, label: "لوحة التحكم", requiredPermission: null },
    { href: "/admin/users", icon: Users, label: "إدارة المستخدمين", pending: counts.pendingUsers, requiredPermission: "manage_students" },
    { href: "/admin/payments", icon: CreditCard, label: "المدفوعات", pending: counts.pendingPayments, requiredPermission: "manage_payments" },
    { href: "/admin/admins", icon: ShieldCheck, label: "إدارة المسؤولين", requiredPermission: "manage_admins" },
    { href: "/admin/courses", icon: BookOpen, label: "إدارة الكورسات", requiredPermission: "manage_courses" },
    { href: "/admin/quizzes", icon: BrainCircuit, label: "إدارة الاختبارات", requiredPermission: "manage_courses" },
    { href: "/admin/grading", icon: ClipboardCheck, label: "تصحيح المقاليات", requiredPermission: "manage_courses" },
    { href: "/admin/coupons", icon: Tags, label: "إدارة الكوبونات", requiredPermission: "manage_payments" },
    { href: "/admin/tracking", icon: Activity, label: "متابعة تقدم الطلاب", requiredPermission: "view_reports" },
    { href: "/admin/books", icon: BookOpen, label: "إدارة المكتبة", requiredPermission: "manage_library" },
    { href: "/admin/support", icon: MessageSquare, label: "مركز الدعم", pending: counts.support, requiredPermission: "manage_support" },
    { href: "/admin/forum", icon: MessagesSquare, label: "إدارة المنتدى", requiredPermission: "manage_support" },
    { href: "/admin/announcements", icon: Bell, label: "الإعلانات", requiredPermission: "manage_notifications" },
    { href: "/admin/analytics", icon: BarChart, label: "التقارير والإحصائيات", requiredPermission: "view_reports" },
    { href: "/admin/settings", icon: Settings, label: "الإعدادات", requiredPermission: "manage_settings" },
  ], [counts.pendingPayments, counts.pendingUsers, counts.support]);

  const navItems = useMemo(() => {
    if (!userData) return [];
    if (userData.role === "super_admin") return allNavItems;
    
    return allNavItems.filter(item => 
      !item.requiredPermission || (userData.permissions && userData.permissions.includes(item.requiredPermission))
    );
  }, [allNavItems, userData]);

  useEffect(() => {
    navItems.forEach((item) => {
      if (item.href !== pathname) {
        router.prefetch(item.href);
      }
    });
  }, [navItems, pathname, router]);

  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const supabaseClient = createClient();
      await supabaseClient.auth.signOut();

      // Clear local session storage
      Object.keys(localStorage).forEach(key => {
        if (key.includes('supabase.auth.token') || key.includes('sb-')) {
          localStorage.removeItem(key);
        }
      });

      window.location.replace("/login?logout=true");
    } catch (error) {
      console.error("Logout error:", error);
      window.location.replace("/login?logout=true");
    }
  };

  return (
    <>
      {/* Mobile Trigger */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "lg:hidden fixed top-4 right-4 z-50 p-2.5 rounded-xl shadow-lg border transition-all duration-300",
          isOpen 
            ? "bg-rose-500 border-rose-400 text-white rotate-90" 
            : "bg-slate-900 border-slate-700 text-slate-100"
        )}
      >
        <Menu className="w-6 h-6" />
      </button>

      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[100]"
            onClick={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>

      <aside className={cn(
        "fixed top-0 right-0 z-[110] h-screen w-72 bg-slate-900 border-l border-slate-800/50 flex flex-col transition-all duration-500 ease-in-out text-slate-300 shadow-2xl overflow-hidden",
        isOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"
      )}>
        {/* Animated Background Glow */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/10 blur-[100px] rounded-full pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] bg-primary/10 blur-[80px] rounded-full pointer-events-none" />

        <div className="relative p-8 border-b border-white/5 flex flex-col gap-6">
            <div className="flex items-center justify-between">
               <Link href="/admin" className="flex items-center gap-3 group transition-transform hover:scale-105 active:scale-95">
                  <div className="relative w-16 h-16 rounded-2xl bg-white flex items-center justify-center shadow-lg shadow-primary/20 overflow-hidden">
                    <img src="/logo.png" alt="Logo" className="w-full h-full object-contain p-1.5" />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xl font-black text-white leading-tight tracking-tight uppercase">المسؤول</span>
                    <span className="text-[10px] text-primary font-bold uppercase tracking-widest leading-none">Admin Control</span>
                  </div>
               </Link>
               <ThemeToggle />
            </div>

           {/* Quick Search & Notifications */}
           <div className="flex items-center gap-2">
              <div className="relative group flex-1">
                 <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-blue-400 transition-colors" />
                 <input 
                   type="text" 
                   placeholder="ابحث..." 
                   className="w-full bg-slate-800/40 border border-slate-700/50 rounded-xl py-2 pr-10 pl-4 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/40 transition-all"
                 />
              </div>
              <button className="h-9 w-9 bg-slate-800/60 rounded-xl border border-slate-700/50 flex items-center justify-center text-slate-400 hover:text-blue-400 hover:bg-slate-800 transition-all relative group">
                 <Bell className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                 <span className="absolute top-2 right-2.5 w-1.5 h-1.5 bg-rose-500 rounded-full" />
              </button>
           </div>
        </div>

        <nav className="flex-1 overflow-y-auto custom-scrollbar pt-6 px-4 space-y-1.5 scroll-smooth relative z-10">
          <div className="px-4 mb-2 text-[10px] font-bold text-slate-600 uppercase tracking-widest">القائمة الرئيسية</div>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                onMouseEnter={() => router.prefetch(item.href)}
                onClick={() => setIsOpen(false)}
                className={cn(
                  "flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-300 group relative",
                  isActive 
                    ? "bg-primary text-white shadow-lg shadow-primary/20" 
                    : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-100"
                )}
              >
                <div className="flex items-center gap-3.5">
                   <item.icon className={cn(
                      "w-5 h-5 transition-transform duration-300", 
                      isActive ? "text-white scale-110" : "text-slate-500 group-hover:text-primary group-hover:scale-110"
                   )} />
                   <span className="truncate">{item.label}</span>
                </div>
                
                <div className="flex items-center gap-2">
                  {!!item.pending && (
                     <motion.span 
                        initial={{ scale: 0.8 }}
                        animate={{ scale: 1 }}
                        key={item.pending}
                        className={cn(
                          "px-2 py-0.5 rounded-lg text-[10px] font-black min-w-[20px] text-center",
                          isActive ? "bg-white/20 text-white" : "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                        )}
                     >
                        {item.pending}
                     </motion.span>
                  )}
                  {isActive && <motion.div layoutId="active-pill" className="w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.8)]" />}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-6 border-t border-white/5 space-y-4 relative z-10">
          <div className="flex items-center gap-3 px-2">
            <div className="w-10 h-10 rounded-full border-2 border-slate-700 bg-slate-800 flex items-center justify-center text-slate-400 font-bold overflow-hidden shadow-inner">
               <Users className="w-6 h-6" />
            </div>
            <div className="flex-1 overflow-hidden">
               <p className="text-sm font-bold text-white truncate">أهلًا بك، {userData?.name || "المسؤول"}</p>
               <p className="text-[10px] text-slate-500 truncate lowercase">{userData?.email || "admin@ensan.com"}</p>
            </div>
          </div>
          
          <Button 
            variant="ghost" 
            className="w-full justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-400/5 gap-3 rounded-xl border border-transparent hover:border-rose-400/20 transition-all group font-bold"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <LogOut className={cn("w-4 h-4 group-hover:-translate-x-1 transition-transform", isLoggingOut && "animate-spin")} />
            {isLoggingOut ? "جاري الخروج..." : ar.auth.logout}
          </Button>
        </div>
      </aside>
    </>
  );
}
