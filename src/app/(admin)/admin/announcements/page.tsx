"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, Calendar, Send, Sparkles, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Announcement = {
  id: string;
  title_ar: string;
  body_ar: string | null;
  action_url: string | null;
  metadata: {
    audience?: "all" | "grade" | "student";
    grade_level?: string | null;
    student_id?: string | null;
    is_popup?: boolean;
  } | null;
  created_at: string;
};

const GRADE_OPTIONS = ["الأول الثانوي", "الثاني الثانوي", "الثالث الثانوي"];

export default function AnnouncementsPage() {
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [form, setForm] = useState({
    title: "",
    body: "",
    actionUrl: "",
    audience: "all",
    gradeLevel: "",
    studentId: "",
    isPopup: false,
  });

  const fetchAnnouncements = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("id, title_ar, body_ar, action_url, metadata, created_at")
        .eq("type", "announcement")
        .is("user_id", null)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAnnouncements((data as Announcement[]) || []);
    } catch (error: any) {
      toast.error(error.message || "تعذر تحميل الإعلانات");
      setAnnouncements([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchAnnouncements();
  }, []);

  const stats = useMemo(() => {
    const gradeScoped = announcements.filter((item) => item.metadata?.audience === "grade").length;
    return {
      total: announcements.length,
      gradeScoped,
      allAudience: announcements.length - gradeScoped,
    };
  }, [announcements]);

  const handleCreate = async () => {
    if (!form.title.trim() || !form.body.trim()) {
      toast.error("يرجى إدخال عنوان ومحتوى الإعلان");
      return;
    }

    if (form.audience === "grade" && !form.gradeLevel) {
      toast.error("يرجى اختيار الصف المستهدف");
      return;
    }

    if (form.audience === "student" && !form.studentId) {
      toast.error("يرجى إدخال معرف الطالب (ID)");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from("notifications").insert({
        user_id: form.audience === "student" ? form.studentId : null,
        type: "announcement",
        title_ar: form.title.trim(),
        body_ar: form.body.trim(),
        action_url: form.actionUrl.trim() || null,
        metadata: {
          audience: form.audience,
          grade_level: form.audience === "grade" ? form.gradeLevel : null,
          student_id: form.audience === "student" ? form.studentId : null,
          is_popup: form.isPopup,
        },
      });

      if (error) throw error;

      toast.success("تم نشر الإعلان بنجاح");
      setForm({
        title: "",
        body: "",
        actionUrl: "",
        audience: "all",
        gradeLevel: "",
        studentId: "",
        isPopup: false,
      });
      void fetchAnnouncements();
    } catch (error: any) {
      toast.error(error.message || "فشل نشر الإعلان");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase.from("notifications").delete().eq("id", id);
      if (error) throw error;
      toast.success("تم حذف الإعلان");
      setAnnouncements((current) => current.filter((item) => item.id !== id));
    } catch (error: any) {
      toast.error(error.message || "فشل حذف الإعلان");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-black text-white">الإعلانات والتنبيهات</h1>
          <p className="mt-1 text-sm font-bold text-[#8B97B8]">
            إدارة الإعلانات بنفس طابع لوحة التحكم الداكنة ووضوح أعلى للنصوص والمحتوى.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "الإجمالي", value: stats.total },
            { label: "لكل الطلاب", value: stats.allAudience },
            { label: "موجهة لصف", value: stats.gradeScoped },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-white/10 bg-[#0D1424] px-4 py-3 shadow-sm">
              <p className="text-[10px] font-black text-[#7E8AA8]">{item.label}</p>
              <p className="text-2xl font-black text-white">{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[420px,1fr]">
        <div className="rounded-[2rem] border border-white/10 bg-[#0B1220] p-6 shadow-2xl shadow-black/20">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-white">إرسال إعلان جديد</h2>
              <p className="text-sm font-bold text-[#7E8AA8]">واجهة متناسقة مع لوحة الإدارة الحالية.</p>
            </div>
            <div className="rounded-2xl bg-amber-500/10 p-3 text-amber-400">
              <Send className="h-5 w-5" />
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-black text-[#7E8AA8]">العنوان</label>
              <Input
                value={form.title}
                onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                placeholder="مثال: فتح مراجعة الباب الرابع"
                className="border-white/10 bg-[#121A2D] text-white placeholder:text-[#6D7894]"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black text-[#7E8AA8]">نص الإعلان</label>
              <Textarea
                value={form.body}
                onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
                placeholder="اكتب التفاصيل التي ستظهر للطالب."
                className="min-h-32 resize-none border-white/10 bg-[#121A2D] text-white placeholder:text-[#6D7894]"
              />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="text-xs font-black text-[#7E8AA8]">الفئة المستهدفة</label>
                <Select
                  value={form.audience}
                  onValueChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      audience: value,
                      gradeLevel: value === "all" ? "" : current.gradeLevel,
                    }))
                  }
                >
                  <SelectTrigger className="border-white/10 bg-[#121A2D] text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="border-white/10 bg-[#121A2D] text-white rtl">
                    <SelectItem value="all">كل الطلاب</SelectItem>
                    <SelectItem value="grade">صف دراسي محدد</SelectItem>
                    <SelectItem value="student">طالب محدد (بالهوية)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-[#7E8AA8]">الصف الدراسي</label>
                <Select
                  value={form.gradeLevel || undefined}
                  onValueChange={(value) => setForm((current) => ({ ...current, gradeLevel: value }))}
                  disabled={form.audience !== "grade"}
                >
                  <SelectTrigger className="border-white/10 bg-[#121A2D] text-white">
                    <SelectValue placeholder="اختر الصف" />
                  </SelectTrigger>
                  <SelectContent className="border-white/10 bg-[#121A2D] text-white rtl">
                    {GRADE_OPTIONS.map((grade) => (
                      <SelectItem key={grade} value={grade}>
                        {grade}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {form.audience === "student" && (
              <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
                <label className="text-xs font-black text-[#7E8AA8]">معرف الطالب (Student ID)</label>
                <Input
                  value={form.studentId}
                  onChange={(event) => setForm((current) => ({ ...current, studentId: event.target.value }))}
                  placeholder="انسخ الـ ID من صفحة الطلاب"
                  dir="ltr"
                  className="border-white/10 bg-[#121A2D] text-white placeholder:text-[#6D7894]"
                />
              </div>
            )}

            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-black text-[#7E8AA8]">رابط اختياري</label>
                <Input
                  value={form.actionUrl}
                  onChange={(event) => setForm((current) => ({ ...current, actionUrl: event.target.value }))}
                  placeholder="/courses أو /profile"
                  dir="ltr"
                  className="border-white/10 bg-[#121A2D] text-white placeholder:text-[#6D7894]"
                />
              </div>

              <button
                type="button"
                onClick={() => setForm((c) => ({ ...c, isPopup: !c.isPopup }))}
                className={cn(
                  "flex items-center justify-between w-full p-4 rounded-2xl border transition-all",
                  form.isPopup ? "bg-amber-500/10 border-amber-500/50" : "bg-[#121A2D] border-white/10"
                )}
              >
                <div className="text-right">
                  <p className="text-xs font-black text-white">إظهار كرسالة منبثقة (Pop-up)</p>
                  <p className="text-[10px] font-bold text-[#7E8AA8] mt-1">تظهر للطالب فور دخوله المنصة</p>
                </div>
                <div
                  className={cn(
                    "w-10 h-5 rounded-full relative transition-colors",
                    form.isPopup ? "bg-amber-500" : "bg-slate-700"
                  )}
                >
                  <div
                    className={cn(
                      "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                      form.isPopup ? "left-6" : "left-1"
                    )}
                  />
                </div>
              </button>
            </div>

            <Button onClick={handleCreate} disabled={saving} className="h-12 w-full gap-2 rounded-2xl bg-amber-500 text-black hover:bg-amber-400">
              <Send className="h-4 w-4 rtl:-scale-x-100" />
              {saving ? "جارٍ النشر..." : "نشر الإعلان"}
            </Button>
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/10 bg-[#0B1220] p-6 shadow-2xl shadow-black/20">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-white">سجل الإعلانات</h2>
              <p className="text-sm font-bold text-[#7E8AA8]">آخر ما تم إرساله داخل المنصة.</p>
            </div>
            <div className="rounded-2xl bg-white/5 p-3 text-[#A8B2CE]">
              <Bell className="h-5 w-5" />
            </div>
          </div>

          <div className="space-y-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-28 animate-pulse rounded-3xl border border-white/10 bg-[#121A2D]" />
              ))
            ) : announcements.length > 0 ? (
              announcements.map((item) => (
                <div key={item.id} className="rounded-3xl border border-white/10 bg-[#121A2D] p-5">
                  <div className="mb-3 flex items-start justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-[10px] font-black",
                            item.metadata?.audience === "grade"
                              ? "bg-blue-500/15 text-blue-300"
                              : item.metadata?.audience === "student"
                              ? "bg-violet-500/15 text-violet-300"
                              : "bg-emerald-500/15 text-emerald-300",
                          )}
                        >
                          {item.metadata?.audience === "grade" 
                            ? item.metadata?.grade_level || "صف محدد" 
                            : item.metadata?.audience === "student"
                            ? "طالب محدد"
                            : "كل الطلاب"}
                        </span>
                        {item.metadata?.is_popup && (
                          <span className="rounded-full bg-amber-500/20 px-3 py-1 text-[10px] font-black text-amber-300 flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            Pop-up
                          </span>
                        )}
                        <span className="rounded-full bg-white/5 px-3 py-1 text-[10px] font-black text-[#9AA6C6]">إعلان</span>
                      </div>
                      <h3 className="text-base font-black text-white">{item.title_ar}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      className="rounded-2xl border border-rose-500/20 bg-rose-500/10 p-2 text-rose-300 transition hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <p className="mb-4 text-sm font-medium leading-7 text-[#C8D2EA]">{item.body_ar || "بدون نص إضافي"}</p>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-[#7E8AA8]">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      {new Date(item.created_at).toLocaleString("ar-EG")}
                    </div>
                    {item.action_url ? (
                      <span className="rounded-full bg-black/20 px-3 py-1 text-[#C8D2EA]">{item.action_url}</span>
                    ) : (
                      <span className="flex items-center gap-2 text-amber-300">
                        <Sparkles className="h-4 w-4" />
                        بدون رابط مخصص
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="flex min-h-[360px] flex-col items-center justify-center rounded-[2rem] border border-dashed border-white/10 bg-[#121A2D] text-center">
                <div className="mb-4 rounded-full bg-amber-500/10 p-5 text-amber-400">
                  <Bell className="h-10 w-10" />
                </div>
                <h3 className="mb-2 text-xl font-black text-white">لا توجد إعلانات بعد</h3>
                <p className="max-w-md text-[#8B97B8]">أول إعلان سترسله من هنا سيظهر مباشرة داخل تنبيهات الطلاب.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
