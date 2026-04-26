"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import ar from "@/i18n/ar.json";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Mail, Phone, Lock, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

const loginSchema = z.object({
  identifier: z.string().min(1, { message: ar.validation.required }),
  password: z.string().min(6, { message: ar.validation.passwordMin }),
});

type LoginValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const router = useRouter();
  const supabase = createClient();
  const [isLoading, setIsLoading] = useState(false);
  const [method, setMethod] = useState<"phone" | "email">("phone");

  const { profile, isLoading: authLoading } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  // Redirect if already logged in, BUT SKIP if we just logged out
  useEffect(() => {
    const isLoggingOut = window.location.search.includes('logout=true');
    
    if (!authLoading && profile && !isLoggingOut) {
      if (profile.role === 'admin' || profile.role === 'super_admin') {
        router.push('/admin');
      } else {
        router.push('/dashboard');
      }
    }
  }, [profile, authLoading, router]);

  const onSubmit = async (data: LoginValues) => {
    setIsLoading(true);
    let emailOrPhone = data.identifier;

    // Auto format Egyptian phone number to E.164 if they used phone method
    if (method === "phone" && /^01[0125][0-9]{8}$/.test(emailOrPhone)) {
      emailOrPhone = `+2${emailOrPhone}`;
    }

    try {
      // Clear any stale session cookies before signing in
      document.cookie = "manasa-user-profile=; path=/; max-age=0";
      document.cookie = "manasa-user-devices=; path=/; max-age=0";

      const credentials = method === "email" 
        ? { email: emailOrPhone, password: data.password }
        : { phone: emailOrPhone, password: data.password };
        
      const { data: result, error } = await supabase.auth.signInWithPassword(credentials);
      
      if (error) throw error;
      
      if (result.user) {
        // Fetch profile to determine role-based redirection
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", result.user.id)
          .single();

        // 🛑 DEVICE LIMITING LOGIC (Skip for admins)
        if (profile?.role !== 'admin' && profile?.role !== 'super_admin') {
          // Get or create unique ID for this browser/device
          let deviceUniqueId = localStorage.getItem('manasa_device_id');
          if (!deviceUniqueId) {
             deviceUniqueId = crypto.randomUUID();
             localStorage.setItem('manasa_device_id', deviceUniqueId);
          }
          // Also set as cookie for middleware to see
          document.cookie = `manasa_device_id=${deviceUniqueId}; path=/; max-age=31536000; SameSite=Lax`;

          // Check if this device is already registered
          const { data: existingDevice } = await supabase
            .from('user_devices')
            .select('id')
            .eq('user_id', result.user.id)
            .eq('device_id', deviceUniqueId)
            .maybeSingle();

          if (!existingDevice) {
            // Count registered devices
            const { count, error: countError } = await supabase
              .from('user_devices')
              .select('*', { count: 'exact', head: true })
              .eq('user_id', result.user.id);

            if (count && count >= 2) {
              // Sign out first to invalidate the session on this unauthorized device
              await supabase.auth.signOut();
              // Redirect to the blocking page
              router.push('/device-limit');
              setIsLoading(false);
              return;
            }

            // Register new device
            await supabase.from('user_devices').insert({
              user_id: result.user.id,
              device_id: deviceUniqueId,
              device_name: navigator.userAgent.substring(0, 50) + "..."
            });
          } else {
            // Update last seen
            await supabase.from('user_devices')
              .update({ last_seen: new Date().toISOString() })
              .eq('id', existingDevice.id);
          }
        }

        toast.success("تم تسجيل الدخول بنجاح");
        
        if (profile?.role === "admin" || profile?.role === "super_admin") {
          await supabase.auth.signOut();
          toast.error("يرجى تسجيل الدخول من بوابة الإدارة الخاصة بك.");
          setIsLoading(false);
          return;
        } else if (profile?.role === "instructor") {
          router.push("/studio");
        } else if (profile?.role === "parent") {
          router.push("/parent");
        } else {
          router.push("/dashboard");
        }
      }
    } catch (error: any) {
      toast.error(error.message || "بيانات الدخول غير صحيحة");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-8 duration-700 ease-out">
      <div className="text-center mb-8 space-y-2">
          <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">مرحباً بعودتك! 👋</h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">سجل دخولك لمتابعة رحلتك مع مستر أحمد سامي</p>
      </div>

      <div className="bg-slate-100 p-1.5 rounded-2xl flex relative mb-8">
        <div
          className={`absolute top-1.5 bottom-1.5 w-[calc(50%-0.375rem)] bg-white rounded-xl shadow-sm transition-transform duration-300 ease-in-out ${
            method === "email" ? "translate-x-0 left-1.5" : "translate-x-full left-1.5"
          }`}
        />
        <button
          type="button"
          onClick={() => setMethod("phone")}
          suppressHydrationWarning
          className={`flex-1 py-3 text-sm font-bold z-10 rounded-xl transition-colors ${
            method === "phone" ? "text-[var(--primary)] dark:text-[var(--primary-soft)]" : "text-slate-500 hover:text-slate-900"
          }`}
        >
          رقم الهاتف
        </button>
        <button
          type="button"
          onClick={() => setMethod("email")}
          suppressHydrationWarning
          className={`flex-1 py-3 text-sm font-bold z-10 rounded-xl transition-colors ${
            method === "email" ? "text-[var(--primary)] dark:text-[var(--primary-soft)]" : "text-slate-500 hover:text-slate-900"
          }`}
        >
          البريد الإلكتروني
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-2 relative group">
          <Label className="text-slate-700 font-bold ml-1">{method === "phone" ? ar.auth.phone : ar.auth.email}</Label>
          <div className="relative flex items-center">
             <div className="absolute right-4 text-slate-400 group-focus-within:text-[var(--primary)] transition-colors">
                {method === "phone" ? <Phone className="w-5 h-5" /> : <Mail className="w-5 h-5" />}
             </div>
             <Input
               disabled={isLoading}
               {...register("identifier")}
               placeholder={method === "phone" ? "01XXXXXXXXX" : "name@example.com"}
               type={method === "email" ? "email" : "tel"}
               dir="ltr"
               suppressHydrationWarning
               className="h-14 bg-slate-50 border-slate-200 focus:bg-white pl-4 pr-12 text-lg font-bold text-slate-900 placeholder:text-slate-400 rounded-2xl transition-all duration-300 shadow-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
             />
          </div>
          {errors.identifier && (
            <p className="text-sm font-bold text-rose-500 mt-1 animate-in slide-in-from-top-1">{errors.identifier.message}</p>
          )}
        </div>

        <div className="space-y-2 relative group">
          <div className="flex items-center justify-between">
             <Label className="text-slate-700 font-bold ml-1">{ar.auth.password}</Label>
             <button type="button" onClick={() => router.push("/forgot-password")} className="text-sm font-black text-[var(--primary)] hover:opacity-80 transition-colors">نسيت كلمة المرور؟</button>
          </div>
          <div className="relative flex items-center">
             <div className="absolute right-4 text-slate-400 group-focus-within:text-[var(--primary)] transition-colors">
                <Lock className="w-5 h-5" />
             </div>
             <Input
               disabled={isLoading}
               {...register("password")}
               type="password"
               placeholder="••••••••"
               dir="ltr"
               suppressHydrationWarning
               className="h-14 bg-slate-50 border-slate-200 focus:bg-white pl-4 pr-12 text-lg font-bold text-slate-900 placeholder:text-slate-400 rounded-2xl transition-all duration-300 shadow-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
             />
          </div>
          {errors.password && (
            <p className="text-sm font-bold text-rose-500 mt-1 animate-in slide-in-from-top-1">{errors.password.message}</p>
          )}
        </div>

        <Button
          disabled={isLoading}
          type="submit"
          suppressHydrationWarning
          className="w-full h-14 text-lg font-black bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] shadow-xl shadow-[var(--primary-glow)] rounded-2xl group transition-all duration-300 hover:translate-y-[-2px]"
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-6 w-6 animate-spin" />
          ) : (
             <>
               {ar.auth.login}
               <ChevronRight className="w-5 h-5 ml-2 rtl:-scale-x-100 group-hover:translate-x-1 transition-transform" />
             </>
          )}
        </Button>
      </form>
      
      <p className="mt-8 text-center text-slate-500 font-medium">
         ليس لديك حساب؟{" "}
          <button onClick={() => router.push("/register")} className="text-[var(--primary)] font-black hover:underline underline-offset-4">
             قم بإنشاء حساب جديد
          </button>
      </p>
    </div>
  );
}
