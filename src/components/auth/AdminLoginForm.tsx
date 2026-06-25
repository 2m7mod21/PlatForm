"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Mail, Lock, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

const adminLoginSchema = z.object({
  email: z.string().email({ message: "البريد الإلكتروني غير صحيح" }),
  password: z.string().min(6, { message: "كلمة المرور قصيرة" }),
});

type AdminLoginValues = z.infer<typeof adminLoginSchema>;

export function AdminLoginForm() {
  const router = useRouter();
  const supabase = createClient();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AdminLoginValues>({
    resolver: zodResolver(adminLoginSchema),
  });

  const onSubmit = async (data: AdminLoginValues) => {
    setIsLoading(true);

    try {
      // Clear any stale session cookies before signing in
      document.cookie = "manasa-user-profile=; path=/; max-age=0";
      document.cookie = "manasa-user-devices=; path=/; max-age=0";
      
      const { data: result, error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });
      
      if (error) throw error;
      
      if (result.user) {
        // Verify role
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", result.user.id)
          .single();

        if (profile?.role === "admin" || profile?.role === "super_admin") {
          toast.success("تم تسجيل الدخول كمسؤول بنجاح");
          router.push("/admin");
        } else {
          await supabase.auth.signOut();
          toast.error("هذا الحساب ليس لديه صلاحيات الإدارة.");
        }
      }
    } catch (error: any) {
      toast.error(error.message || "بيانات الدخول غير صحيحة");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-500 ease-out">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div className="space-y-2 relative group">
          <Label className="text-slate-700 dark:text-slate-300 font-bold ml-1">البريد الإلكتروني للإدارة</Label>
          <div className="relative flex items-center">
             <div className="absolute right-4 text-slate-400 group-focus-within:text-rose-500 transition-colors">
                <Mail className="w-5 h-5" />
             </div>
             <Input
               disabled={isLoading}
               {...register("email")}
               placeholder="admin@example.com"
               type="email"
               dir="ltr"
               className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl transition-all duration-300 shadow-sm focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
             />
          </div>
          {errors.email && (
            <p className="text-sm font-bold text-rose-500 mt-1">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-2 relative group">
          <Label className="text-slate-700 dark:text-slate-300 font-bold ml-1">كلمة المرور</Label>
          <div className="relative flex items-center">
             <div className="absolute right-4 text-slate-400 group-focus-within:text-rose-500 transition-colors">
                <Lock className="w-5 h-5" />
             </div>
             <Input
               disabled={isLoading}
               {...register("password")}
               type="password"
               placeholder="••••••••"
               dir="ltr"
               className="h-14 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 pl-4 pr-12 text-lg font-bold text-slate-900 dark:text-white placeholder:text-slate-400 rounded-2xl transition-all duration-300 shadow-sm focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
             />
          </div>
          {errors.password && (
            <p className="text-sm font-bold text-rose-500 mt-1">{errors.password.message}</p>
          )}
        </div>

        <Button
          disabled={isLoading}
          type="submit"
          className="w-full h-14 text-lg font-black bg-rose-600 hover:bg-rose-700 text-white shadow-xl shadow-rose-500/20 rounded-2xl group transition-all duration-300 hover:translate-y-[-2px]"
        >
          {isLoading ? (
            <Loader2 className="mr-2 h-6 w-6 animate-spin" />
          ) : (
             <>
               دخول للإدارة
               <ChevronRight className="w-5 h-5 ml-2 rtl:-scale-x-100 group-hover:translate-x-1 transition-transform" />
             </>
          )}
        </Button>
      </form>
    </div>
  );
}
