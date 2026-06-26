"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Trophy, User, BrainCircuit } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/LanguageContext";

export function MobileNav() {
  const pathname = usePathname();
  const { isRTL } = useLanguage();

  const navItems = [
    {
      href: "/dashboard",
      icon: Home,
      label: isRTL ? "الرئيسية" : "Home",
    },
    {
      href: "/quizzes",
      icon: BrainCircuit,
      label: isRTL ? "الامتحانات" : "Exams",
    },
    {
      href: "/exam-results",
      icon: Trophy,
      label: isRTL ? "نتائجي" : "Results",
    },
    {
      href: "/profile",
      icon: User,
      label: isRTL ? "حسابي" : "Profile",
    },
  ];

  return (
    <div className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-30 w-[95%] max-w-md">
      <nav className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-2 px-4 shadow-2xl flex items-center justify-between gap-1 supports-[backdrop-filter]:bg-[var(--card)]/85 supports-[backdrop-filter]:backdrop-blur-md">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              className={cn(
                "flex flex-col items-center gap-1 p-2 rounded-xl transition-all duration-300 relative group min-w-[64px]",
                isActive ? "text-primary" : "text-[var(--muted-foreground)]"
              )}
            >
              <div className={cn(
                "p-2 rounded-lg transition-all duration-300",
                isActive ? "bg-primary" : "group-hover:bg-[var(--muted)]"
              )}>
                <item.icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 2} />
              </div>
              <span className={cn(
                "text-[10px] font-bold transition-all duration-300",
                isActive ? "opacity-100 scale-100" : "opacity-60 scale-95"
              )}>
                {item.label}
              </span>
              {isActive && (
                <div className="absolute -top-1 w-1 h-1 bg-primary rounded-full shadow-[0_0_8px_var(--primary)]" />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
