"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import ar from "@/i18n/ar.json";
import { useAuth } from "@/hooks/useAuth";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, User, Lock, ArrowLeft } from "lucide-react";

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
    const isLoggingOut = window.location.search.includes("logout=true");

    if (!authLoading && profile && !isLoggingOut) {
      if (profile.role === "admin" || profile.role === "super_admin") {
        router.push("/admin");
      } else {
        router.push("/dashboard");
      }
    }
  }, [profile, authLoading, router]);

  // Show session-conflict notification if redirected from SSE guard
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("reason") === "session_conflict") {
      toast.error(
        "تم تسجيل الدخول إلى حسابك على جهاز آخر. تم تسجيل خروجك تلقائياً.",
        { duration: 8000, id: "session-conflict-notice" }
      );
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, "", cleanUrl);
    }
  }, []);

  const onSubmit = async (data: LoginValues) => {
    setIsLoading(true);
    const identifier = data.identifier.trim();

    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
    let authIdentifier = identifier;

    if (!isEmail && /^01[0125][0-9]{8}$/.test(identifier)) {
      authIdentifier = `+2${identifier}`;
    }

    try {
      let credentials: any = {};

      if (isEmail) {
        credentials = { email: authIdentifier, password: data.password };
      } else {
        const searchTerms = [authIdentifier];
        if (authIdentifier.startsWith("+2"))
          searchTerms.push(authIdentifier.substring(2));
        if (/^01[0125][0-9]{8}$/.test(authIdentifier))
          searchTerms.push(`+2${authIdentifier}`);

        const { data: profileForPhone } = await supabase
          .from("profiles")
          .select("email")
          .in("phone", searchTerms)
          .maybeSingle();

        if (profileForPhone?.email) {
          credentials = {
            email: profileForPhone.email,
            password: data.password,
          };
        } else {
          credentials = { phone: authIdentifier, password: data.password };
        }
      }

      const { data: result, error } =
        await supabase.auth.signInWithPassword(credentials);

      if (error) {
        const errorMsg = error.message.toLowerCase();
        if (
          errorMsg.includes("phone logins are disabled") ||
          errorMsg.includes("phone_provider_disabled")
        ) {
          throw new Error(
            "تسجيل الدخول برقم الهاتف غير متاح حالياً في النظام، يرجى استخدام البريد الإلكتروني أو التأكد من صحة رقم الهاتف."
          );
        }
        throw error;
      }

      if (result.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", result.user.id)
          .single();

        if (profile?.role !== "admin" && profile?.role !== "super_admin") {
          try {
            await fetch("/api/auth/session", { method: "POST" });
          } catch (sessionErr) {
            console.error("[Login] Failed to register session token:", sessionErr);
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
    <div className="w-full animate-in fade-in slide-in-from-bottom-6 duration-500 ease-out">

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="mb-8">
        {/* Accent line — the form's visual anchor */}
        <div className="w-10 h-1 bg-primary rounded-full mb-5" />

        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight leading-snug">
          مرحباً بعودتك
        </h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
          سجّل دخولك لمتابعة رحلتك التعليمية مع مستر مسعود شوقي
        </p>
      </div>

      {/* ── Form ───────────────────────────────────────────────────────── */}
      <form method="POST" onSubmit={handleSubmit(onSubmit)} className="space-y-5">

        {/* Identifier field */}
        <div className="space-y-1.5">
          <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            {ar.auth.phoneOrEmail}
          </Label>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 peer-focus:text-primary transition-colors">
              <User className="h-4 w-4" />
            </span>
            <Input
              disabled={isLoading}
              {...register("identifier")}
              placeholder="example@mail.com أو 01XXXXXXXXX"
              type="text"
              dir="ltr"
              suppressHydrationWarning
              className={[
                "peer h-12 rounded-xl border bg-slate-50 dark:bg-slate-800/60",
                "pr-10 pl-4 text-base text-slate-900 dark:text-white",
                "placeholder:text-slate-400 placeholder:text-sm",
                "transition-colors duration-200",
                "focus-visible:ring-0 focus-visible:outline-none",
                errors.identifier
                  ? "border-rose-400 focus:border-rose-500 bg-rose-50/40 dark:bg-rose-900/10"
                  : "border-slate-200 dark:border-slate-700 focus:border-primary focus:bg-white dark:focus:bg-slate-800",
              ].join(" ")}
            />
          </div>
          {errors.identifier && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-rose-500 animate-in slide-in-from-top-1 duration-200">
              <span className="inline-block h-1 w-1 rounded-full bg-rose-500 shrink-0" />
              {errors.identifier.message}
            </p>
          )}
        </div>

        {/* Password field */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {ar.auth.password}
            </Label>
            <button
              type="button"
              onClick={() => router.push("/forgot-password")}
              className="text-xs font-semibold text-primary hover:text-primary/80 transition-colors underline-offset-2 hover:underline"
            >
              نسيت كلمة المرور؟
            </button>
          </div>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 transition-colors">
              <Lock className="h-4 w-4" />
            </span>
            <Input
              disabled={isLoading}
              {...register("password")}
              type="password"
              placeholder="••••••••"
              dir="ltr"
              suppressHydrationWarning
              className={[
                "h-12 rounded-xl border bg-slate-50 dark:bg-slate-800/60",
                "pr-10 pl-4 text-base text-slate-900 dark:text-white",
                "placeholder:text-slate-400 placeholder:text-sm",
                "transition-colors duration-200",
                "focus-visible:ring-0 focus-visible:outline-none",
                errors.password
                  ? "border-rose-400 focus:border-rose-500 bg-rose-50/40 dark:bg-rose-900/10"
                  : "border-slate-200 dark:border-slate-700 focus:border-primary focus:bg-white dark:focus:bg-slate-800",
              ].join(" ")}
            />
          </div>
          {errors.password && (
            <p className="flex items-center gap-1.5 text-xs font-medium text-rose-500 animate-in slide-in-from-top-1 duration-200">
              <span className="inline-block h-1 w-1 rounded-full bg-rose-500 shrink-0" />
              {errors.password.message}
            </p>
          )}
        </div>

        {/* Submit */}
        <div className="pt-1">
          <Button
            disabled={isLoading}
            type="submit"
            suppressHydrationWarning
            className={[
              "w-full h-12 rounded-xl text-base font-bold",
              "bg-primary hover:bg-primary/90 text-white",
              "shadow-md shadow-primary/20",
              "transition-all duration-200",
              "hover:-translate-y-px active:translate-y-0",
              "disabled:opacity-60 disabled:cursor-not-allowed disabled:translate-y-0",
              "flex items-center justify-center gap-2",
            ].join(" ")}
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <>
                {ar.auth.login}
                <ArrowLeft className="h-4 w-4 rtl:rotate-180 transition-transform group-hover:-translate-x-0.5" />
              </>
            )}
          </Button>
        </div>
      </form>

      {/* ── Footer ─────────────────────────────────────────────────────── */}
      <div className="mt-7 pt-6 border-t border-slate-100 dark:border-slate-800 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          ليس لديك حساب بعد؟{" "}
          <button
            onClick={() => router.push("/register")}
            className="font-semibold text-slate-900 dark:text-white hover:text-primary dark:hover:text-primary transition-colors"
          >
            أنشئ حسابًا الآن
          </button>
        </p>
      </div>
    </div>
  );
}