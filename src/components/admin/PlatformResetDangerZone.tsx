"use client";

import * as React from "react";
import { AlertOctagon, Loader2, ShieldAlert } from "lucide-react";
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

interface PlatformResetDangerZoneProps {
  onConfirm: (confirmation: string) => Promise<{ success: boolean; error?: string }>;
}

export function PlatformResetDangerZone({ onConfirm }: PlatformResetDangerZoneProps) {
  const [open, setOpen] = React.useState(false);
  const [confirmation, setConfirmation] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  const handleSubmit = async () => {
    if (confirmation.trim() !== "RESET PLATFORM") {
      toast.error("اكتب RESET PLATFORM للتأكيد");
      return;
    }

    setSubmitting(true);
    try {
      const result = await onConfirm(confirmation);
      if (!result.success) {
        throw new Error(result.error || "تعذر فرمتة المنصة");
      }

      toast.success("تمت فرمتة المنصة وحذف البيانات بالكامل");
      setOpen(false);
      setConfirmation("");
    } catch (error: any) {
      toast.error(error.message || "تعذر فرمتة المنصة");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="rounded-[2rem] border border-rose-500/25 bg-rose-500/8 p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="text-right">
            <div className="mb-2 flex flex-row-reverse items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-rose-300" />
              <h3 className="text-lg font-black text-rose-200">فرمتة المنصة بالكامل</h3>
            </div>
            <p className="text-sm font-bold leading-7 text-rose-100/80">
              هذا الزر يحذف الحسابات والكورسات والدروس والكتب والطلبات والمنتدى والإعدادات وكل بيانات المنصة. لا يمكن التراجع بعد التنفيذ.
            </p>
          </div>

          <Button
            type="button"
            onClick={() => setOpen(true)}
            className="h-12 rounded-2xl bg-rose-700 px-6 font-black text-white hover:bg-rose-600"
          >
            <AlertOctagon className="ml-2 h-5 w-5" />
            فرمتة المنصة
          </Button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl rtl">
          <DialogHeader>
            <DialogTitle className="text-right text-2xl font-black text-rose-500">تأكيد فرمتة المنصة</DialogTitle>
            <DialogDescription className="text-right text-sm font-bold leading-7">
              سيتم حذف كل الحسابات والبيانات نهائيًا. اكتب <span className="font-black text-rose-600">RESET PLATFORM</span> للمتابعة.
            </DialogDescription>
          </DialogHeader>

          <Input
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            placeholder="RESET PLATFORM"
            className="h-12 rounded-2xl border-slate-200 bg-slate-50 text-right font-black text-slate-900 dark:border-white/10 dark:bg-[#121A2D] dark:text-white"
          />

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
              className="h-11 rounded-2xl bg-rose-700 font-black text-white hover:bg-rose-600"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <AlertOctagon className="h-4 w-4" />}
              <span className="mr-2">تنفيذ الفرمتة</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
