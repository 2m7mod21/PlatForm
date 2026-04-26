"use client";

import React, { useState } from "react";
import { X, Loader2, ImageIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ImageUploadProps {
  bucket?: string;
  defaultValue?: string;
  onUploadComplete: (url: string) => void;
  className?: string;
}

export function ImageUpload({
  bucket = "payment_proofs",
  defaultValue,
  onUploadComplete,
  className,
}: ImageUploadProps) {
  const [image, setImage] = useState<string | null>(defaultValue || null);
  const [uploading, setUploading] = useState(false);
  const supabase = createClient();

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("يرجى اختيار ملف صورة صالح");
      return;
    }

    setUploading(true);
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
      const filePath = `uploads/${fileName}`;
      const candidateBuckets = Array.from(new Set([bucket, "payment_proofs", "quizzes", "support_attachments"]));

      let finalUrl = "";
      let finalError: any = null;

      for (const bucketName of candidateBuckets) {
        const { error: uploadError } = await supabase.storage.from(bucketName).upload(filePath, file);

        if (uploadError) {
          finalError = uploadError;
          const message = uploadError.message?.toLowerCase() || "";
          if (message.includes("bucket not found")) {
            continue;
          }
          throw uploadError;
        }

        finalUrl = supabase.storage.from(bucketName).getPublicUrl(filePath).data.publicUrl;
        break;
      }

      if (!finalUrl) {
        throw finalError || new Error("تعذر الوصول إلى bucket صالح للرفع");
      }

      setImage(finalUrl);
      onUploadComplete(finalUrl);
      toast.success("تم رفع الصورة بنجاح");
    } catch (error: any) {
      toast.error("فشل رفع الصورة: " + error.message);
    } finally {
      setUploading(false);
    }
  };

  const removeImage = () => {
    setImage(null);
    onUploadComplete("");
  };

  return (
    <div className={cn("relative", className)}>
      {image ? (
        <div className="group relative aspect-square max-h-24 overflow-hidden rounded-lg border-2 border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
          <img src={image} alt="Uploaded" className="h-full w-full object-contain" />
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
            <button
              type="button"
              onClick={removeImage}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500 text-white transition-transform hover:scale-110"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <label className="group flex min-h-16 w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 transition-all hover:border-emerald-500 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900">
          <div className="flex flex-col items-center justify-center px-2 py-3">
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-emerald-500" />
            ) : (
              <>
                <ImageIcon className="mb-1 h-5 w-5 text-slate-300 transition-colors group-hover:text-emerald-500" />
                <p className="text-[10px] font-bold text-slate-500">إرفاق</p>
              </>
            )}
          </div>
          <input type="file" className="hidden" accept="image/*" onChange={handleUpload} disabled={uploading} />
        </label>
      )}
    </div>
  );
}
