"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Phone, Lock, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

const parentLoginSchema = z.object({
  phone: z.string().min(10, { message: "رقم الهاتف غير صحيح" }),
  password: z.string().min(6, { message: "كلمة المرور يجب أن تكون 6 أحرف على الأقل" }),
});

type ParentLoginValues = z.infer<typeof parentLoginSchema>;

export function ParentLoginForm() {
  const router = useRouter();
  const supabase = createClient();
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ParentLoginValues>({
    resolver: zodResolver(parentLoginSchema),
  });

  const onSubmit = async (data: ParentLoginValues) => {
    setIsLoading(true);
    let phone = data.phone;

    // Format phone to E.164 if needed
    if (/^01[0125][0-9]{8}$/.test(phone)) {
      phone = `+2${phone}`;
    }

    try {
      // Call Supabase Edge Function
      const { data: result, error } = await supabase.functions.invoke('parent-login', {
        body: { phone, password: data.password }
      });

      if (error) throw error;
      if (result.error) throw new Error(result.error);

      // 1. Set the session manually in Supabase client
      const { error: sessionError } = await supabase.auth.setSession(result.session);
      if (sessionError) throw sessionError;

      // 2. Set custom cookies for role and student_id
      document.cookie = `manasa_role=parent; path=/; max-age=${60 * 60 * 24 * 7}`;
      document.cookie = `manasa_student_id=${result.student_id}; path=/; max-age=${60 * 60 * 24 * 7}`;

      toast.success(`أهلاً بك ولي أمر الطالب: ${result.student_name}`);
      
      // 3. Redirect to parent dashboard
      router.push("/parent/dashboard");
      router.refresh();

    } catch (error: any) {
      toast.error(error.message || "بيانات الدخول غير صحيحة");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full animate-in fade-in slide-in-from-bottom-8 duration-700 ease-out">
      <div className="text-center mb-8 space-y-2">
          <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">بوابة ولي الأمر 👋</h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium">سجل دخولك لمتابعة نشاط ابنك التعليمي</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-2 relative group">
          <Label className="text-slate-700 font-bold ml-1">رقم هاتف ولي الأمر</Label>
          <div className="relative flex items-center">
             <div className="absolute right-4 text-slate-400 group-focus-within:text-[var(--primary)] transition-colors">
                <Phone className="w-5 h-5" />
             </div>
             <Input
               disabled={isLoading}
               {...register("phone")}
               placeholder="01XXXXXXXXX"
               type="tel"
               dir="ltr"
               className="h-14 bg-slate-50 border-slate-200 focus:bg-white pl-4 pr-12 text-lg font-bold text-slate-900 placeholder:text-slate-400 rounded-2xl transition-all duration-300 shadow-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-right"
             />
          </div>
          {errors.phone && (
            <p className="text-sm font-bold text-rose-500 mt-1 animate-in slide-in-from-top-1 text-right">{errors.phone.message}</p>
          )}
        </div>

        <div className="space-y-2 relative group">
          <Label className="text-slate-700 font-bold ml-1">كلمة مرور الطالب</Label>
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
               className="h-14 bg-slate-50 border-slate-200 focus:bg-white pl-4 pr-12 text-lg font-bold text-slate-900 placeholder:text-slate-400 rounded-2xl transition-all duration-300 shadow-sm focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-right"
             />
          </div>
          {errors.password && (
            <p className="text-sm font-bold text-rose-500 mt-1 animate-in slide-in-from-top-1 text-right">{errors.password.message}</p>
          )}
        </div>

        <Button
          disabled={isLoading}
          type="submit"
          className="w-full h-14 text-lg font-black bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] shadow-xl shadow-[var(--primary-glow)] rounded-2xl group transition-all duration-300 hover:translate-y-[-2px] flex items-center justify-center gap-2"
        >
          {isLoading ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : (
             <>
                دخول ولي الأمر
                <ChevronRight className="w-5 h-5 rotate-180 group-hover:-translate-x-1 transition-transform" />
             </>
          )}
        </Button>
      </form>
    </div>
  );
}
