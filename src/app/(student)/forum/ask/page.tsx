"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, HelpCircle, ImageIcon, Layers, Send, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { createQuestion } from "@/app/actions/forum";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { ImageUpload } from "@/components/shared/ImageUpload";

export default function AskQuestionPage() {
  const router = useRouter();
  const supabase = createClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [content, setContent] = useState("");

  useEffect(() => {
    const fetchCategories = async () => {
      const { data } = await supabase.from("forum_categories").select("id, name, icon").order("name");
      if (data) {
        setCategories(data);
        if (data[0]?.id) {
          setSelectedCategory(data[0].id);
        }
      }
    };

    void fetchCategories();
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);

    const normalizedContent = content.trim();
    const derivedTitle = normalizedContent.split("\n")[0].slice(0, 90).trim();

    if (!normalizedContent || !derivedTitle) {
      toast.error("اكتب السؤال أولًا");
      setIsSubmitting(false);
      return;
    }

    try {
      const result = await createQuestion({
        title: derivedTitle,
        content: normalizedContent,
        category_id: selectedCategory || null,
        tags: [],
        image_url: attachmentUrl || null,
      });

      if (result.success) {
        toast.success("تم إرسال سؤالك بنجاح");
        router.push("/forum");
      } else {
        toast.error(result.error || "حدث خطأ أثناء نشر السؤال");
      }
    } catch {
      toast.error("حدث خطأ غير متوقع");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-20 rtl" dir="rtl">
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/60 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-indigo-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="text-right">
            <Link href="/forum" className="mb-4 flex flex-row-reverse items-center gap-1 text-xs font-bold text-slate-400 transition hover:text-indigo-600">
              <ArrowRight className="h-3.5 w-3.5 rotate-180" />
              العودة للمنتدى
            </Link>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white">اكتب سؤالك مباشرة</h1>
            <p className="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400">
              اكتب السؤال كما هو، وسيظهر للطلاب من نفس صفك مع رد الإدارة داخل القائمة نفسها.
            </p>
          </div>

          <div className="flex items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50 p-5 text-indigo-600 dark:border-indigo-800/50 dark:bg-indigo-950/30">
            <HelpCircle className="h-10 w-10" />
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="space-y-8 rounded-3xl border border-slate-200/60 bg-white p-8 shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <div className="space-y-4">
              <label className="flex flex-row-reverse items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-400">
                <Layers className="h-3.5 w-3.5 text-indigo-500" />
                اختر القسم التعليمي
              </label>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {categories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setSelectedCategory(category.id)}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-xl border p-3 text-[11px] font-black transition-all",
                      selectedCategory === category.id
                        ? "scale-[1.02] border-indigo-600 bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                        : "border-slate-100 bg-slate-50 text-slate-500 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800",
                    )}
                  >
                    <span className="text-base">{category.icon || "📚"}</span>
                    {category.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black uppercase tracking-widest text-slate-400">السؤال</label>
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                required
                rows={10}
                placeholder="اكتب السؤال بالتفصيل هنا..."
                className="w-full resize-none rounded-2xl border border-slate-100 bg-slate-50 px-6 py-4 text-right text-sm font-bold text-slate-900 transition-all focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-800/50 dark:text-white"
              />
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex flex-row-reverse items-center gap-2 text-xs font-black uppercase tracking-widest text-slate-500">
                <ImageIcon className="h-4 w-4 text-emerald-500" />
                صورة مرفقة اختيارية
              </div>
              <ImageUpload
                bucket="payment_proofs"
                defaultValue={attachmentUrl}
                onUploadComplete={setAttachmentUrl}
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className={cn(
                "flex w-full items-center justify-center gap-3 rounded-2xl bg-slate-900 py-5 text-lg font-black text-white shadow-xl shadow-indigo-600/20 transition-all hover:scale-[1.01] active:scale-[0.98] dark:bg-indigo-600",
                isSubmitting && "cursor-not-allowed opacity-70",
              )}
            >
              {isSubmitting ? (
                <>
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  جارٍ إرسال السؤال...
                </>
              ) : (
                <>
                  <Send className="h-5 w-5 -rotate-45" />
                  تأكيد وإرسال السؤال
                </>
              )}
            </button>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-1">
          <div className="relative overflow-hidden rounded-3xl bg-slate-900 p-8 text-white shadow-xl">
            <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-indigo-500/20 blur-3xl" />
            <h3 className="relative z-10 flex flex-row-reverse items-center gap-2 text-lg font-black">
              <ShieldCheck className="h-5 w-5 text-indigo-400" />
              قبل الإرسال
            </h3>

            <ul className="relative z-10 mt-6 space-y-4 text-right">
              {[
                "السؤال يظهر لطلاب نفس صفك فقط.",
                "الردود تأتي من الإدارة وتظهر داخل المنتدى مباشرة.",
                "يمكنك إرفاق صورة إذا كان السؤال من ورقة أو واجب.",
                "اكتب السؤال كما هو، ولا تحتاج لعنوان منفصل.",
              ].map((item, index) => (
                <li key={item} className="flex gap-3">
                  <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/20 text-[10px] font-black text-indigo-300">
                    {index + 1}
                  </div>
                  <p className="text-xs font-black leading-relaxed text-slate-300">{item}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </form>
    </div>
  );
}
