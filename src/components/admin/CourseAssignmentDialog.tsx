"use client";

import * as React from "react";
import { BookOpen, Check, Loader2, Sparkles, Users, UsersRound } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { assignCoursesAdmin } from "@/app/actions/admin";

type CourseOption = {
  id: string;
  title: string;
  subject: string | null;
  grade_level: string | null;
};

type TargetMode = "selected_students" | "all_students" | "students_in_course";

type StudentOption = {
  id: string;
  full_name: string;
  phone: string | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: CourseOption[];
  students: StudentOption[];
  defaultStudentIds?: string[];
  defaultMode?: TargetMode;
  onAssigned?: () => void;
};

export default function CourseAssignmentDialog({
  open,
  onOpenChange,
  courses,
  students,
  defaultStudentIds = [],
  defaultMode = "selected_students",
  onAssigned,
}: Props) {
  const [targetMode, setTargetMode] = React.useState<TargetMode>(defaultMode);
  const [search, setSearch] = React.useState("");
  const [selectedCourseIds, setSelectedCourseIds] = React.useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = React.useState<string[]>(defaultStudentIds);
  const [sourceCourseId, setSourceCourseId] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setTargetMode(defaultMode);
      setSelectedStudentIds(defaultStudentIds);
      setSelectedCourseIds([]);
      setSourceCourseId("");
      setSearch("");
    }
  }, [defaultMode, defaultStudentIds, open]);

  const filteredCourses = React.useMemo(() => {
    const normalized = search.toLowerCase();
    return courses.filter((course) => {
      if (!normalized) return true;
      return (
        course.title.toLowerCase().includes(normalized) ||
        (course.subject || "").toLowerCase().includes(normalized) ||
        (course.grade_level || "").toLowerCase().includes(normalized)
      );
    });
  }, [courses, search]);

  const toggleCourse = (courseId: string) => {
    setSelectedCourseIds((current) =>
      current.includes(courseId) ? current.filter((id) => id !== courseId) : [...current, courseId]
    );
  };

  const handleSubmit = async () => {
    if (selectedCourseIds.length === 0) {
      toast.error("اختر كورسًا واحدًا على الأقل");
      return;
    }

    if (targetMode === "selected_students" && selectedStudentIds.length === 0) {
      toast.error("اختر طالبًا واحدًا على الأقل");
      return;
    }

    if (targetMode === "students_in_course" && !sourceCourseId) {
      toast.error("اختر الكورس المصدر أولًا");
      return;
    }

    setSubmitting(true);
    const result = await assignCoursesAdmin({
      mode: targetMode,
      courseIds: selectedCourseIds,
      studentIds: targetMode === "selected_students" ? selectedStudentIds : undefined,
      sourceCourseId: targetMode === "students_in_course" ? sourceCourseId : undefined,
    });
    setSubmitting(false);

    if (!result.success) {
      toast.error(result.error || "فشل في إضافة الكورسات");
      return;
    }

    toast.success(`تمت إضافة ${result.assignedCount} اشتراك جديد بنجاح`);
    onAssigned?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden rounded-[2rem] rtl">
        <div className="p-8 space-y-6">
          <DialogHeader className="text-right">
            <DialogTitle className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-3 justify-end">
              إضافة كورسات من لوحة الأدمن
              <Sparkles className="w-5 h-5 text-[var(--primary)]" />
            </DialogTitle>
          </DialogHeader>

          <div className="grid md:grid-cols-3 gap-3">
            {[
              { id: "selected_students" as TargetMode, label: "طلاب محددون", icon: UsersRound },
              { id: "all_students" as TargetMode, label: "كل الطلاب", icon: Users },
              { id: "students_in_course" as TargetMode, label: "طلاب كورس معين", icon: BookOpen },
            ].map((mode) => (
              <button
                key={mode.id}
                onClick={() => setTargetMode(mode.id)}
                className={cn(
                  "h-14 rounded-2xl border text-sm font-black flex items-center justify-center gap-2 transition-all",
                  targetMode === mode.id
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]"
                    : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
                )}
              >
                <mode.icon className="w-4 h-4" />
                {mode.label}
              </button>
            ))}
          </div>

          {targetMode === "selected_students" && (
            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-4 border border-slate-100 dark:border-slate-800 text-right">
              <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">الطلاب المستهدفون</p>
              <div className="flex flex-wrap gap-2">
                {students
                  .filter((student) => selectedStudentIds.includes(student.id))
                  .map((student) => (
                    <span key={student.id} className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black">
                      {student.full_name}
                    </span>
                  ))}
              </div>
            </div>
          )}

          {targetMode === "students_in_course" && (
            <div className="space-y-2 text-right">
              <p className="text-xs font-black text-slate-400 uppercase tracking-widest">اختر الكورس المصدر</p>
              <select
                value={sourceCourseId}
                onChange={(event) => setSourceCourseId(event.target.value)}
                className="w-full h-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 font-bold"
              >
                <option value="">اختر كورسًا...</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-black text-slate-400 uppercase tracking-widest">الكورسات التي ستتم إضافتها</p>
              <span className="text-xs font-black text-[var(--primary)]">{selectedCourseIds.length} مختار</span>
            </div>
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="ابحث عن كورس..."
              className="h-12 rounded-2xl text-right"
            />
            <div className="grid md:grid-cols-2 gap-3 max-h-[320px] overflow-y-auto pr-1">
              {filteredCourses.map((course) => {
                const selected = selectedCourseIds.includes(course.id);
                return (
                  <button
                    key={course.id}
                    onClick={() => toggleCourse(course.id)}
                    className={cn(
                      "rounded-2xl border p-4 text-right transition-all",
                      selected
                        ? "border-[var(--primary)] bg-[var(--primary-soft)]/30"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center", selected ? "bg-[var(--primary)] text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-400")}>
                        {selected ? <Check className="w-4 h-4" /> : <BookOpen className="w-4 h-4" />}
                      </div>
                      <div className="flex-1">
                        <p className="font-black text-sm text-slate-900 dark:text-white leading-tight">{course.title}</p>
                        <p className="text-[11px] text-slate-400 font-bold mt-1">
                          {course.subject || "بدون مادة"} {course.grade_level ? `• ${course.grade_level}` : ""}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <Button variant="outline" className="rounded-2xl px-6" onClick={() => onOpenChange(false)}>
              إغلاق
            </Button>
            <Button onClick={handleSubmit} disabled={submitting} className="rounded-2xl px-8 font-black">
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              تنفيذ الإضافة
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
