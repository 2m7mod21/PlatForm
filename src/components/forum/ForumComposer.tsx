"use client";

import { useEffect, useState, useTransition } from "react";
import { ImageIcon, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { createQuestion } from "@/app/actions/forum";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { ImageUpload } from "@/components/shared/ImageUpload";

type ForumCategory = {
  id: string;
  name: string;
};

export function ForumComposer({
  categories: initialCategories,
  onQuestionCreated,
}: {
  categories?: ForumCategory[];
  onQuestionCreated?: () => void;
}) {
  const supabase = createClient();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [categories, setCategories] = useState<ForumCategory[]>(initialCategories || []);
  const [selectedCategory, setSelectedCategory] = useState(initialCategories?.[0]?.id || "");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [content, setContent] = useState("");
  const effectiveCategoryId = selectedCategory || categories[0]?.id || null;

  useEffect(() => {
    if (initialCategories?.length) {
      setCategories(initialCategories);
      if (!selectedCategory && initialCategories[0]?.id) {
        setSelectedCategory(initialCategories[0].id);
      }
      return;
    }

    const fetchCategories = async () => {
      const { data } = await supabase.from("forum_categories").select("id, name").order("name");
      if (data) {
        setCategories(data);
        if (!selectedCategory && data[0]?.id) {
          setSelectedCategory(data[0].id);
        }
      }
    };

    void fetchCategories();
  }, [initialCategories, selectedCategory, supabase]);

  const handleSubmit = () => {
    const normalizedContent = content.trim();
    const derivedTitle = normalizedContent.split("\n")[0].slice(0, 90).trim();

    if (!normalizedContent || !derivedTitle) {
      toast.error("اكتب السؤال أولًا");
      return;
    }

    startTransition(async () => {
      const result = await createQuestion({
        title: derivedTitle,
        content: normalizedContent,
        category_id: effectiveCategoryId,
        tags: [],
        image_url: attachmentUrl || null,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("تم نشر سؤالك وظهر الآن داخل المنتدى");
      setContent("");
      setAttachmentUrl("");
      onQuestionCreated?.();
      router.refresh();
    });
  };

  return (
    <div className="overflow-hidden rounded-[1.6rem] border border-slate-200/60 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            rows={3}
            placeholder="اكتب سؤالك هنا..."
            className="min-h-[110px] flex-1 resize-none rounded-[1.2rem] border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium leading-7 text-slate-900 placeholder:text-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white"
          />

          <div className="w-[112px] shrink-0 space-y-2 rounded-[1rem] border border-slate-200 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-800/30">
            <div className="flex items-center gap-1 text-[9px] font-black uppercase tracking-widest text-slate-500">
              <ImageIcon className="h-3.5 w-3.5 text-emerald-500" />
              صورة
            </div>
            <ImageUpload
              bucket="payment_proofs"
              defaultValue={attachmentUrl}
              onUploadComplete={setAttachmentUrl}
              className="w-full"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="text-[10px] font-bold text-slate-400">
            {effectiveCategoryId
              ? `سيُنشر في ${categories.find((item) => item.id === effectiveCategoryId)?.name || "القسم العام"}`
              : "سيُنشر في القسم العام"}
          </div>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-2xl bg-[var(--primary)] px-5 py-2.5 text-sm font-black text-[var(--primary-foreground)] shadow-lg transition hover:opacity-90 disabled:opacity-60"
          >
            <Send className="h-4 w-4 rtl:-scale-x-100" />
            {isPending ? "جارٍ نشر السؤال..." : "نشر السؤال"}
          </button>
        </div>
      </div>
    </div>
  );
}
