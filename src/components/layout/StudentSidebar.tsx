"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ThemeToggle } from "./ThemeToggle";
import { LanguageToggle } from "./LanguageToggle";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/components/providers/LanguageContext";
import { 
  Home, 
  User, 
  BookOpen, 
  PlayCircle, 
  BookText, 
  LogOut,
  Menu,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  Activity,
  Trophy,
  ShieldCheck,
  Info,
  Wallet,
  BrainCircuit,
  Smartphone
} from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useSidebar } from "@/components/providers/SidebarContext";

export function StudentSidebar() {
  const pathname = usePathname();
  const { profile, clearAuth } = useAuth();
  const { isRTL } = useLanguage();
  const { isPlatformSidebarCollapsed } = useSidebar();
  const prefersReducedMotion = useReducedMotion();
  const [isOpen, setIsOpen] = useState(false);
  const [showUserActions, setShowUserActions] = useState(false);

  const isExcludedPage = pathname?.match(/\/(?:ar|en)?\/?courses\/[^/]+(?:\/learn)?$/);
  const primaryColor = isExcludedPage ? '#F0A500' : 'var(--primary)';
  const primaryRgb = isExcludedPage ? '240, 165, 0' : 'var(--primary-rgb)';

  const navItems = useMemo(() => [
    { href: "/dashboard", icon: Home, label: isRTL ? "الصفحة الرئيسية" : "Home" },
    { href: "/my-courses", icon: BookOpen, label: isRTL ? "دوراتي" : "My Courses" },
    { href: "/courses", icon: PlayCircle, label: isRTL ? "الدورات التعليمية" : "Courses" },
    { href: "/quizzes", icon: BrainCircuit, label: isRTL ? "الامتحانات" : "My Exams" },
    { href: "/exam-results", icon: Trophy, label: isRTL ? "نتائج امتحاناتي" : "Exam Results" },
    { href: "/progress", icon: Activity, label: isRTL ? "تقدمي الدراسي" : "My Progress" },
    { href: "/bookstore", icon: BookText, label: isRTL ? "الكـتـب" : "Bookstore" },
    { href: "/forum", icon: MessageSquare, label: isRTL ? "المنتدى (Q&A)" : "Forum" },
    { href: "/wallet", icon: Wallet, label: isRTL ? "المحفظة الإلكترونية" : "E-Wallet" },
    { href: "/profile", icon: User, label: isRTL ? "الملف الشخصي" : "Profile" },
    { href: "/download", icon: Smartphone, label: isRTL ? "تحميل التطبيق" : "Download App" },
    { href: "/about", icon: Info, label: isRTL ? "عن المنصة" : "About Us" },
    { href: "/privacy", icon: ShieldCheck, label: isRTL ? "سياسة الخصوصية" : "Privacy Policy" },
  ], [isRTL]);

  const handleLogout = async () => {
    try {
      const supabaseClient = createClient();
      document.cookie.split(";").forEach((c) => {
        const name = c.split("=")[0].trim();
        if (name.includes('sb-') || name.includes('supabase')) {
          document.cookie = `${name}=; Max-Age=0; path=/;`;
        }
      });
      Object.keys(localStorage).forEach(key => {
        if (key.includes('supabase.auth.token') || key.includes('sb-')) {
          localStorage.removeItem(key);
        }
      });
      clearAuth();
      await supabaseClient.auth.signOut();
      window.location.replace("/login?logout=true");
    } catch (error) {
      console.error("Logout failure:", error);
      window.location.replace("/login?logout=true");
    }
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="lg:hidden fixed top-4 right-4 z-[60] p-3 rounded-xl shadow-lg text-white transition-all hover:scale-105 active:scale-95"
        style={{ backgroundColor: primaryColor }}
      >
        <Menu className="w-6 h-6" />
      </button>

      {isOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      <aside className={cn(
        "fixed top-0 z-[110] h-screen bg-card backdrop-blur-xl border-l border-[var(--border)] flex flex-col transition-all duration-500 shadow-2xl overflow-y-auto no-scrollbar group/sidebar",
        isRTL ? "right-0" : "left-0",
        isPlatformSidebarCollapsed ? "w-20" : "w-[280px]",
        isOpen ? "translate-x-0" : (isRTL ? "translate-x-full lg:translate-x-0" : "-translate-x-full lg:translate-x-0")
      )}>
        {/* Logo Section */}
        <Link href="/dashboard" className={cn("p-8 pb-4 flex flex-col items-center overflow-hidden transition-all duration-500", isPlatformSidebarCollapsed && "p-4")}>
          <div className="flex flex-col items-center gap-2 group cursor-pointer transition-transform hover:scale-105 active:scale-95">
            <div className="relative flex flex-col items-center select-none overflow-hidden transition-all duration-300">
               <Image 
                 src="/logo.png" 
                 alt="منصة عيون الصقر" 
                 width={isPlatformSidebarCollapsed ? 48 : 160} 
                 height={isPlatformSidebarCollapsed ? 48 : 160} 
                 className="object-contain transition-all duration-500 rounded-2xl shadow-xl shadow-primary/10"
               />
            </div>
            {!isPlatformSidebarCollapsed && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center">
                <div className="mt-2 h-[2px] w-20 bg-gradient-to-r from-transparent via-[var(--foreground)]/20 dark:via-white/40 to-transparent rounded-full overflow-hidden">
                  <motion.div initial={{ x: "-100%" }} animate={{ x: "100%" }} transition={{ duration: 3, repeat: Infinity, ease: "linear" }} className="w-full h-full bg-primary" />
                </div>
                <div className="text-[9px] text-[var(--foreground)]/50 dark:text-white/50 tracking-[0.25em] font-mono select-none uppercase mt-1">Arabic DNA</div>
              </motion.div>
            )}
          </div>
        </Link>

        {/* Navigation Items */}
        <div className="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar space-y-2">
          {navItems.map((item, idx) => {
            const isActive = pathname === item.href;
            return (
              <motion.div
                key={item.href}
                initial={prefersReducedMotion ? false : { opacity: 0, x: isRTL ? 15 : -15 }}
                animate={prefersReducedMotion ? undefined : { opacity: 1, x: 0 }}
                transition={prefersReducedMotion ? undefined : { delay: idx * 0.02 }}
              >
                <Link
                  href={item.href}
                  
                  onClick={() => setIsOpen(false)}
                  className={cn(
                    "flex items-center gap-4 px-4 py-3 rounded-2xl text-[14px] font-black transition-all duration-300 group relative",
                    isActive ? "text-white shadow-xl border border-white/10" : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] border border-transparent",
                    isPlatformSidebarCollapsed && "justify-center px-0 px-2"
                  )}
                  style={isActive ? { backgroundColor: primaryColor, boxShadow: `0 8px 24px -8px rgba(${primaryRgb === 'var(--primary-rgb)' ? 'var(--primary-rgb)' : primaryRgb}, 0.4)` } : {}}
                >
                  <div className={cn("flex items-center justify-center transition-all duration-300 shrink-0", isActive ? "text-white scale-110" : "text-[var(--muted-foreground)] opacity-40 group-hover:text-[var(--foreground)] group-hover:opacity-100 group-hover:scale-105")}>
                    <item.icon size={20} strokeWidth={2.5} />
                  </div>
                  {!isPlatformSidebarCollapsed && (
                    <motion.span
                      initial={prefersReducedMotion ? false : { opacity: 0, x: 10 }}
                      animate={prefersReducedMotion ? undefined : { opacity: 1, x: 0 }}
                      className="flex-1 text-right truncate"
                    >
                      {item.label}
                    </motion.span>
                  )}
                  {isActive && !isPlatformSidebarCollapsed && (
                    <div className="shrink-0 opacity-40">
                      {isRTL ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
                    </div>
                  )}
                </Link>
              </motion.div>
            );
          })}
        </div>

        {/* ── Bottom: User Card + Action Buttons ── */}
        <div className={cn("p-3 bg-[var(--muted)]/50 border-t border-[var(--border)] transition-all duration-500", isPlatformSidebarCollapsed && "p-2")}>
          {profile && (
            <div>
              {/* ── Expanded sidebar: user card row ── */}
              {(!isPlatformSidebarCollapsed || isOpen) && (
                <>
                  {/* Card — click to toggle actions */}
                  <div
                    className="flex items-center gap-2 p-2.5 rounded-2xl bg-[var(--muted)] border border-[var(--border)] cursor-pointer transition-all hover:bg-[var(--muted)]/80 select-none"
                    onClick={() => setShowUserActions(v => !v)}
                  >
                    {/* Avatar */}
                    <div className="w-9 h-9 rounded-xl bg-background flex items-center justify-center text-[var(--foreground)] font-black border border-[var(--border)] shrink-0 shadow-inner overflow-hidden">
                      {profile.avatar_url ? (
                        <Image
                          src={profile.avatar_url}
                          width={36}
                          height={36}
                          alt={profile.full_name || "User"}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User size={20} />
                      )}
                    </div>
                    {/* Name + grade */}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-[var(--foreground)] truncate leading-none">{profile.full_name}</p>
                      <p className="text-[10px] text-[var(--muted-foreground)] uppercase tracking-widest leading-none mt-1">{profile.grade_level}</p>
                    </div>
                    {/* Dot indicator */}
                    <div className={cn("w-2 h-2 rounded-full transition-all duration-300 shrink-0", showUserActions ? "bg-blue-400 animate-pulse" : "bg-[var(--foreground)]/15 dark:bg-white/15")} />
                  </div>

                  {/* Action buttons — slide down on toggle */}
                  <AnimatePresence>
                    {showUserActions && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.18 }}
                        className="overflow-hidden"
                      >
                        <div className="flex items-center gap-2 pt-2 px-0.5">
                          {/* ThemeToggle */}
                          <div className="flex-1">
                            <ThemeToggle />
                          </div>
                          {/* LanguageToggle */}
                          <div className="flex-1">
                            <LanguageToggle />
                          </div>
                          {/* Logout */}
                          <button
                            onClick={(e) => { e.stopPropagation(); handleLogout(); }}
                            className="flex-1 flex items-center justify-center gap-1 py-2 h-10 rounded-xl bg-[var(--muted)] hover:bg-rose-500/15 text-[var(--muted-foreground)] hover:text-rose-400 transition-all border border-[var(--border)] hover:border-rose-500/20 text-[11px] font-black"
                            title={isRTL ? "تسجيل الخروج" : "Logout"}
                          >
                            <LogOut size={13} />
                            <span className="text-[10px]">{isRTL ? "خروج" : "Exit"}</span>
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}

              {/* ── Collapsed sidebar: stacked icons ── */}
              {(isPlatformSidebarCollapsed && !isOpen) && (
                <div className="flex flex-col items-center gap-2 lg:flex">
                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-xl bg-[var(--foreground)]/10 dark:bg-white/10 flex items-center justify-center text-[var(--foreground)] dark:text-white font-black border border-[var(--border)] shadow-inner overflow-hidden">
                    {profile.avatar_url ? (
                      <Image
                        src={profile.avatar_url}
                        width={36}
                        height={36}
                        alt={profile.full_name || "User"}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={20} />
                    )}
                  </div>
                  <ThemeToggle />
                  <LanguageToggle />
                  <button
                    onClick={handleLogout}
                    className="w-10 h-10 flex items-center justify-center rounded-xl bg-[var(--muted)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-rose-400 hover:bg-rose-500/15 hover:border-rose-500/20 transition-all"
                    title={isRTL ? "تسجيل الخروج" : "Logout"}
                  >
                    <LogOut size={16} />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.1); border-radius: 10px; }
        .no-scrollbar::-webkit-scrollbar { display: none; }
      `}</style>
    </>
  );
}
