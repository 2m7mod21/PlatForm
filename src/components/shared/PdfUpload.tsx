"use client";

import React, { useState, useRef } from "react";
import { Upload, Link2, Loader2, FileText, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { uploadFiles } from "@/lib/uploadthing";

interface PdfUploadProps {
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  dir?: "ltr" | "rtl";
  className?: string;
}

export function PdfUpload({
  value,
  onChange,
  placeholder = "https://...",
  dir = "ltr",
  className,
}: PdfUploadProps) {
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf" && !file.name.endsWith(".pdf")) {
      toast.error("يرجى اختيار ملف PDF صالح");
      return;
    }

    if (file.size > 120 * 1024 * 1024) {
      toast.error("ملف PDF كبير جداً. الحد الأقصى المسموح به هو 120 ميجابايت.");
      return;
    }

    setUploading(true);

    try {
      const res = await uploadFiles("pdfUploader", {
        files: [file],
      });

      if (!res || res.length === 0) {
        throw new Error("لم يتم استلام رابط الملف المرفوع");
      }

      const finalUrl = res[0].url;
      onChange(finalUrl);
      toast.success("تم رفع الملف بنجاح عبر Uploadthing! 🎉");
    } catch (error: any) {
      console.error("PDF upload error:", error);
      toast.error(`فشل رفع الملف: ${error.message || "حدث خطأ أثناء الرفع"}`);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };


  const handleClear = () => {
    onChange("");
    toast.success("تم مسح الرابط");
  };

  return (
    <div className={`space-y-3 w-full ${className || ""}`}>
      {/* Link Input Row */}
      <div className="relative flex items-center gap-2">
        <div className="relative flex-1">
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            dir={dir}
            className="h-14 rounded-2xl border-2 border-[var(--border)] px-11 font-bold text-base focus:ring-4 focus:ring-primary/10 focus:border-primary w-full bg-[var(--muted)]"
          />
          <Link2 className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          {value && (
            <button
              type="button"
              onClick={handleClear}
              className="absolute left-4 top-1/2 -translate-y-1/2 p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-full transition-colors text-rose-500"
              title="مسح الرابط"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Upload area or button */}
      <div className="flex flex-col sm:flex-row items-center gap-3">
        <label className="flex-1 w-full flex items-center justify-center gap-2 h-14 rounded-2xl border-2 border-dashed border-slate-200 hover:border-primary hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900 cursor-pointer transition-all">
          {uploading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="font-bold text-sm text-[var(--foreground)]">جاري رفع الملف...</span>
            </>
          ) : (
            <>
              <Upload className="w-5 h-5 text-slate-400 group-hover:text-primary" />
              <div className="text-right">
                <p className="font-black text-sm text-[var(--foreground)]">رفع ملف من الجهاز (PDF)</p>
                <p className="text-[10px] font-bold text-slate-400">الحد الأقصى للملف 50 ميجابايت</p>
              </div>
            </>
          )}
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept="application/pdf"
            onChange={handleFileUpload}
            disabled={uploading}
          />
        </label>

        {value && value.startsWith("http") && (
          <Button
            type="button"
            variant="outline"
            asChild
            className="h-14 px-6 rounded-2xl border-slate-200 dark:bg-slate-900 dark:border-slate-800 font-bold shrink-0 gap-2 w-full sm:w-auto"
          >
            <a href={value} target="_blank" rel="noopener noreferrer">
              <FileText className="w-4 h-4 text-primary" />
              معاينة الملف المرفق
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
