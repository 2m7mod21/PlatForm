"use client";

import dynamic from "next/dynamic";
import { StudentSidebar } from "@/components/layout/StudentSidebar";
import { useLanguage } from "@/components/providers/LanguageContext";

import { useDeviceTracker } from "@/hooks/useDeviceTracker";
import { useAuth } from "@/hooks/useAuth";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/providers/SidebarContext";
import { usePathname } from "next/navigation";
import { MobileNav } from "@/components/layout/MobileNav";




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

const AnnouncementPopup = dynamic(
  () => import("@/components/announcements/AnnouncementPopup").then((module) => module.AnnouncementPopup),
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
  const isExamPlayerPage = pathname.includes("/quizzes/");
  const isExamResultsPage = pathname.includes("/results");
  const isCourseContentPage = pathname.includes("/learn") || (pathname.startsWith("/courses/") && pathname.split('/').filter(Boolean).length >= 2);

  const isFullWidthPage = isCourseContentPage || isExamPlayerPage || isExamResultsPage;
  const isDeviceLimitPage = pathname.includes("/device-limit");
  const { user, profile, isReady, isLoading: authLoading } = useAuth();
  const showSidebar = !!user && !isDeviceLimitPage;

  useDeviceTracker(user?.id);

  if (!isReady || authLoading) {
    // Lightweight inline skeleton — avoids full-page spinner blocking interaction
    return (
       <div className="fixed inset-0 bg-white dark:bg-[#020617] z-[100] flex flex-col items-center justify-center gap-6 animate-in fade-in duration-300 rtl" dir="rtl">
          <div className="relative">
             <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-slate-400 font-bold text-sm animate-pulse">جاري تهيئة بيئتك التعليمية...</p>
       </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col pt-0 transition-colors duration-300" dir={isRTL ? "rtl" : "ltr"}>

      {!isDeviceLimitPage && <ForumReplyPopup userId={user?.id} />}
      {!isDeviceLimitPage && user?.id && (
        <AnnouncementPopup userId={user.id} gradeLevel={(profile as any)?.grade_level ?? null} />
      )}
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
            "w-full mx-auto transition-all duration-300 flex flex-col flex-1",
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
