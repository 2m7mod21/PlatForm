"use client";

import dynamic from "next/dynamic";
import { StudentSidebar } from "@/components/layout/StudentSidebar";
import { useLanguage } from "@/components/providers/LanguageContext";
import { useSessionTracker } from "@/hooks/useSessionTracker";
import { useDeviceTracker } from "@/hooks/useDeviceTracker";
import { useAuth } from "@/hooks/useAuth";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/providers/SidebarContext";
import { usePathname } from "next/navigation";
import { MobileNav } from "@/components/layout/MobileNav";

const BetaPopup = dynamic(
  () => import("@/components/layout/BetaPopup").then((module) => module.BetaPopup),
  { ssr: false }
);

const FloatingSupportButton = dynamic(
  () =>
    import("@/components/support/FloatingSupportButton").then(
      (module) => module.FloatingSupportButton
    ),
  { ssr: false }
);

const ForumReplyPopup = dynamic(
  () => import("@/components/forum/ForumReplyPopup").then((module) => module.ForumReplyPopup),
  { ssr: false }
);

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isRTL } = useLanguage();
  const { isPlatformSidebarCollapsed } = useSidebar();
  const pathname = usePathname() || "";
  const isFullWidthPage = pathname.includes("/learn") || (pathname.startsWith("/courses/") && pathname.split('/').filter(Boolean).length >= 2);
  const isDeviceLimitPage = pathname.includes("/device-limit");
  const { user, isReady, isLoading: authLoading } = useAuth();
  const showSidebar = !!user && !isDeviceLimitPage;
  useSessionTracker(user?.id);
  useDeviceTracker(user?.id);

  if (!isReady || authLoading) {
    return (
       <div className="fixed inset-0 bg-white dark:bg-[#020617] z-[100] flex flex-col items-center justify-center gap-6 animate-in fade-in duration-500 rtl" dir="rtl">
          <div className="relative">
             <div className="w-20 h-20 border-4 border-[var(--primary-soft)] border-t-[var(--primary)] rounded-full animate-spin" />
             <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 text-[var(--primary)]" />
          </div>
          <div className="text-center space-y-2">
             <h2 className="text-3xl font-black text-slate-800 dark:text-white tracking-tighter">أكاديمية مستر أحمد سامي</h2>
             <p className="text-slate-400 font-bold text-sm">جاري تهيئة بيئتك التعليمية...</p>
          </div>
       </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col pt-0 transition-colors duration-300" dir={isRTL ? "rtl" : "ltr"}>
      <BetaPopup />
      {!isDeviceLimitPage && <ForumReplyPopup userId={user?.id} />}
      <div className="flex flex-col lg:flex-row flex-1 relative">
        {showSidebar && <StudentSidebar />}
        <main className={cn(
          "flex-1 min-w-0 min-h-screen transition-all duration-500 ease-in-out pb-24 lg:pb-0",
          showSidebar 
            ? (isRTL ? (isPlatformSidebarCollapsed ? "lg:mr-20" : "lg:mr-[280px]") : (isPlatformSidebarCollapsed ? "lg:ml-20" : "lg:ml-[280px]"))
            : "m-0",
          isDeviceLimitPage && "pb-0"
        )}>
          <div className={cn(
            "w-full mx-auto transition-all duration-300",
            (!isFullWidthPage && !isDeviceLimitPage) ? "max-w-[1600px] p-4 md:p-6 lg:p-10" : "max-w-full p-0"
          )}>
            {children}
          </div>
        </main>
      </div>
      {!isDeviceLimitPage && <MobileNav />}
      {!isDeviceLimitPage && <FloatingSupportButton />}
    </div>
  );
}
