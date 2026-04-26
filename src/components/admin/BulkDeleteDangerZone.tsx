"use client";

import * as React from "react";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ScopeValue = "all" | "first_secondary" | "second_secondary" | "third_secondary";

const scopeLabels: Record<ScopeValue, string> = {
  all: "كل الصفوف",
  first_secondary: "الأول الثانوي",
  second_secondary: "الثاني الثانوي",
  third_secondary: "الثالث الثانوي",
};

interface BulkDeleteDangerZoneProps {
  title: string;
  description: string;
  entityLabel: string;
  confirmPhrase?: string;
  buttonLabel: string;
  onConfirm: (scope: ScopeValue) => Promise<{ success: boolean; deletedCount?: number; error?: string }>;
  onCompleted?: () => void | Promise<void>;
}

export function BulkDeleteDangerZone({
  title,
  description,
  entityLabel,
  confirmPhrase = "DELETE",
  buttonLabel,
  onConfirm,
  onCompleted,
}: BulkDeleteDangerZoneProps) {
  const [open, setOpen] = React.useState(false);
  const [scope, setScope] = React.useState<ScopeValue>("all");
  const [confirmation, setConfirmation] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async () => {
    if (confirmation.trim() !== confirmPhrase) {
      toast.error(`اكتب ${confirmPhrase} للتأكيد`);
      return;
    }

    setSubmitting(true);
    try {
      const result = await onConfirm(scope);
      if (!result.success) {
        throw new Error(result.error || "تعذر تنفيذ الحذف");
      }

      toast.success(
        result.deletedCount && result.deletedCount > 0
          ? `تم حذف ${result.deletedCount} ${entityLabel}`
          : `لا توجد ${entityLabel} مطابقة للحذف`,
      );

      setOpen(false);
      setConfirmation("");
      if (onCompleted) {
        await onCompleted();
      }
    } catch (error: any) {
      toast.error(error.message || "تعذر تنفيذ الحذف");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="rounded-3xl border border-rose-500/20 bg-rose-500/5 p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="text-right">
            <div className="mb-2 flex flex-row-reverse items-center gap-2 text-rose-300">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="text-sm font-black text-rose-200">{title}</h3>
            </div>
            <p className="text-xs font-bold leading-6 text-rose-100/80">{description}</p>
          </div>

          <Button
            type="button"
            onClick={() => setOpen(true)}
            className="h-11 rounded-2xl bg-rose-600 px-5 font-black text-white hover:bg-rose-500"
          >
            <Trash2 className="ml-2 h-4 w-4" />
            {buttonLabel}
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg rtl">
          <DialogHeader>
            <DialogTitle className="text-right text-xl font-black text-rose-600">{buttonLabel}</DialogTitle>
            <DialogDescription className="text-right font-bold leading-6">
              اختر الصف المطلوب حذفه أو احذف الكل، ثم اكتب <span className="font-black text-rose-600">{confirmPhrase}</span> للتأكيد النهائي.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2 text-right">
              <label className="text-sm font-black text-slate-700 dark:text-slate-200">النطاق</label>
              <Select value={scope} onValueChange={(value) => setScope(value as ScopeValue)}>
                <SelectTrigger className="h-12 rounded-2xl border-slate-200 bg-slate-50 text-right font-bold text-slate-900 dark:border-white/10 dark:bg-[#121A2D] dark:text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rtl">
                  {Object.entries(scopeLabels).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 text-right">
              <label className="text-sm font-black text-slate-700 dark:text-slate-200">تأكيد كتابي</label>
              <Input
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                placeholder={confirmPhrase}
                className="h-12 rounded-2xl border-slate-200 bg-slate-50 text-right font-black text-slate-900 dark:border-white/10 dark:bg-[#121A2D] dark:text-white"
              />
            </div>
          </div>

          <DialogFooter className="flex-row-reverse gap-3 sm:justify-start">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              className="h-11 rounded-2xl border-slate-200 bg-white font-black text-slate-900 hover:bg-slate-50 dark:border-white/10 dark:bg-transparent dark:text-white"
            >
              إلغاء
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="h-11 rounded-2xl bg-rose-600 font-black text-white hover:bg-rose-500"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              <span className="mr-2">{buttonLabel}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
