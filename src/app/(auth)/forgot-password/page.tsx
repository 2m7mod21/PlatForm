"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import Link from "next/link";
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

const forgotSchema = z.object({
  email: z.string().email({ message: "يرجى إدخال بريد إلكتروني صالح" }),
});

export default function ForgotPasswordPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const supabase = createClient();

  const form = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: z.infer<typeof forgotSchema>) {
    setIsLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });

    setIsLoading(false);

    if (error) {
      toast.error(error.message || "حدث خطأ أثناء إرسال رابط إعادة التعيين");
      return;
    }

    setIsSuccess(true);
  }

  return (
    <div className="flex min-h-screen items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-50">
      <div className="w-full max-w-sm m-auto bg-white p-8 rounded-xl shadow-sm border border-slate-100">
        <div className="space-y-2 text-center mb-6">
          <h1 className="text-2xl font-bold tracking-tight">{ar.auth.forgotPassword}</h1>
          <p className="text-sm text-slate-500">
            أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور
          </p>
        </div>

        {isSuccess ? (
          <div className="text-center space-y-4 animate-in fade-in zoom-in">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
              <svg className="h-6 w-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-emerald-900">تم إرسال الرابط بنجاح</h3>
            <p className="text-sm text-slate-600">يرجى التحقق من صندوق الوارد الخاص بك.</p>
            <Button asChild variant="outline" className="w-full mt-4">
              <Link href="/login">{ar.auth.login}</Link>
            </Button>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{ar.auth.email}</FormLabel>
                    <FormControl>
                      <Input dir="ltr" className="text-right" placeholder="student@example.com" disabled={isLoading} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="w-full font-bold bg-blue-600 hover:bg-blue-700" disabled={isLoading}>
                {isLoading ? ar.common.loading : ar.auth.resetPassword}
              </Button>
            </form>
          </Form>
        )}

        {!isSuccess && (
          <div className="mt-6 text-center text-sm text-slate-500">
            تذكرت كلمة المرور؟{" "}
            <Link href="/login" className="font-semibold text-blue-600 hover:text-blue-500">
              {ar.auth.login}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
