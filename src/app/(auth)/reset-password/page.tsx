"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import ar from "@/i18n/ar.json";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";

const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, { message: ar.auth.passwordHint })
    .regex(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/, { message: ar.auth.passwordHint }),
  password_confirm: z.string(),
}).refine((data) => data.password === data.password_confirm, {
  message: "كلمات المرور غير متطابقة",
  path: ["password_confirm"],
});

export default function ResetPasswordPage() {
  const [isLoading, setIsLoading] = useState(false);
  const supabase = createClient();
  const router = useRouter();

  const form = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", password_confirm: "" },
  });

  async function onSubmit(values: z.infer<typeof resetPasswordSchema>) {
    setIsLoading(true);

    const { error } = await supabase.auth.updateUser({
      password: values.password
    });

    setIsLoading(false);

    if (error) {
      toast.error(error.message || "فشل إعادة تعيين كلمة المرور");
      return;
    }

    toast.success("تم تغيير كلمة المرور بنجاح");
    router.push("/dashboard");
  }

  return (
    <div className="flex min-h-screen items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-50">
      <div className="w-full max-w-sm m-auto bg-white p-8 rounded-xl shadow-sm border border-slate-100">
        <div className="space-y-2 text-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight">{ar.auth.resetPassword}</h1>
          <p className="text-sm text-slate-500">أدخل كلمة المرور الجديدة لحسابك</p>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{ar.auth.password}</FormLabel>
                  <FormControl>
                    <Input dir="ltr" className="text-right" type="password" disabled={isLoading} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="password_confirm"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{ar.auth.confirmPassword}</FormLabel>
                  <FormControl>
                    <Input dir="ltr" className="text-right" type="password" disabled={isLoading} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button type="submit" className="w-full font-bold bg-blue-600 hover:bg-blue-700" disabled={isLoading}>
              {isLoading ? ar.common.loading : ar.common.save}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
}
