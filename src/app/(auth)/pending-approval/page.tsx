"use client";

import * as React from "react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import { Loader2, LogOut, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function PendingApprovalPage() {
  const { profile, isLoading, clearAuth, refreshProfile } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && profile) {
      if (profile.approval_status === "approved") {
        router.push("/dashboard");
      } else if (profile.role === "admin" || profile.role === "super_admin") {
        router.push("/admin");
      }
    }
  }, [profile, isLoading, router]);

  const [isChecking, setIsChecking] = React.useState(false);

  const handleCheckStatus = async () => {
    if (!profile?.id) return;
    setIsChecking(true);
    try {
      // Clear cached profile cookie so middleware fetches fresh data
      document.cookie = "manasa-user-profile=; path=/; max-age=0";
      
      const freshProfile = await refreshProfile(profile.id);
      
      if (freshProfile?.approval_status === "approved") {
        toast.success("تم تفعيل حسابك بنجاح! جاري تحويلك...");
        router.push("/dashboard");
      } else {
        toast.info("حسابك ما زال قيد المراجعة. سنقوم بتسجيل خروجك الآن، يرجى المحاولة لاحقاً.");
        // Sign out and go to login as the button text implies
        const supabase = createClient();
        await supabase.auth.signOut();
        clearAuth();
        setTimeout(() => {
          router.push("/login?checked=true");
        }, 2000);
      }
    } catch (error) {
      console.error("Check status error:", error);
      window.location.reload();
    } finally {
      setIsChecking(false);
    }
  };

  const handleLogoutToHome = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    clearAuth();
    router.push("/");
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4 bg-slate-50 font-sans" dir="rtl">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl border border-slate-100 p-8 text-center space-y-6 animate-in fade-in zoom-in duration-500">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 shadow-inner">
          <Clock className="h-10 w-10" />
        </div>
        
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-slate-900">حسابك قيد المراجعة ⏳</h2>
          <p className="text-slate-500 font-medium leading-relaxed">
            تم إنشاء حسابك بنجاح! نحن الآن نراجع بياناتك للتأكد من كل شيء. سيتم تفعيل حسابك خلال دقائق قليلة.
          </p>
        </div>

        <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100/50">
          <p className="text-xs text-blue-700 font-bold leading-relaxed">
            💡 يمكنك محاولة تحديث الحالة، أو تسجيل الخروج والعودة لاحقاً.
          </p>
        </div>
        
        <div className="pt-4 border-t border-slate-100 flex flex-col gap-3">
             <Button 
                onClick={handleCheckStatus}
                disabled={isChecking}
                className="h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-lg shadow-xl shadow-blue-500/10 transition-all"
             >
                {isChecking ? (
                  <>
                    <Loader2 className="ml-2 h-5 w-5 animate-spin" />
                    جاري التحقق...
                  </>
                ) : (
                  "تسجيل الخروج والعودة لتسجيل الدخول"
                )}
             </Button>
             
             <Button 
                variant="outline"
                onClick={handleLogoutToHome}
                className="h-12 rounded-xl font-bold border-slate-200 hover:bg-slate-50 transition-all text-slate-600"
             >
                <LogOut className="w-4 h-4 ml-2" />
                تسجيل الخروج
             </Button>
        </div>
      </div>
    </div>
  );
}
