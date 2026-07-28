"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { 
  Plus, 
  Search, 
  Filter, 
  Edit, 
  Trash2, 
  BookOpen, 
  Video, 
  FileText, 
  CheckCircle, 
  MoreHorizontal, 
  Eye, 
  PlusCircle, 
  GraduationCap, 
  Users, 
  Clock,
  FilePenLine,
  Save,
  Trash,
  AlertTriangle,
  RefreshCw,
  Image as ImageIcon,
  UploadCloud

} from "lucide-react";
import { ImageUpload } from "@/components/shared/ImageUpload";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { BulkDeleteDangerZone } from "@/components/admin/BulkDeleteDangerZone";
import { bulkDeleteCoursesAdmin, revokeCourseEnrollmentAdmin } from "@/app/actions/admin";
import { revalidateCoursesAction } from "@/app/actions/cache";


const PAGE_SIZE = 12;

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const item = {
  hidden: { y: 20, opacity: 0 },
  show: { y: 0, opacity: 1 }
};

export default function CourseManagementPage() {
  const [supabase] = React.useState(() => createClient());
  const [courses, setCourses] = React.useState<any[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [editingCourse, setEditingCourse] = React.useState<any>(null);
  const [deletingCourse, setDeletingCourse] = React.useState<any>(null);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [gradeFilter, setGradeFilter] = React.useState("all");
  const [currentPage, setCurrentPage] = React.useState(1);

  const [selectedCourseForStudents, setSelectedCourseForStudents] = React.useState<any | null>(null);
  const [enrolledStudents, setEnrolledStudents] = React.useState<any[]>([]);
  const [studentsLoading, setStudentsLoading] = React.useState(false);
  const [studentSearchQuery, setStudentSearchQuery] = React.useState("");
  const [revokingId, setRevokingId] = React.useState<string | null>(null);

  const [formData, setFormData] = React.useState({
    title: "",
    subject: "",
    grade_level: "",
    price: 0,
    description: "",
    thumbnail_url: "",
    status: "draft"
  });

  const [isRevalidating, setIsRevalidating] = React.useState(false);
  const handleGlobalRevalidate = async () => {
    setIsRevalidating(true);
    try {
      const result = await revalidateCoursesAction();
      if (result.success) {
        toast.success("تم تحديث صفحة الكورسات عند جميع الطلاب بنجاح! 🚀");
      } else {
        throw new Error();
      }
    } catch (error) {
      toast.error("فشل في تحديث الكاش العالمي، حاول مرة أخرى.");
    } finally {
      setIsRevalidating(false);
    }
  };

  const fetchCourses = React.useCallback(async () => {

    setLoading(true);
    let query = supabase
      .from('courses')
      .select('id, title, subject, grade_level, price, description, thumbnail_url, status, created_at, enrollments:enrollments(count)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE - 1);
    
    if (gradeFilter !== "all") {
      query = query.eq('grade_level', gradeFilter);
    }

    if (searchQuery.trim()) {
      const term = searchQuery.trim();
      query = query.or(`title.ilike.%${term}%,subject.ilike.%${term}%`);
    }
    
    const { data, error, count } = await query;
    if (error) {
      toast.error("خطأ في جلب الكورسات");
    } else {
      setCourses(data || []);
      setTotalCount(count || 0);
    }
    setLoading(false);
  }, [supabase, gradeFilter, searchQuery, currentPage]);

  const fetchEnrolledStudents = React.useCallback(async (courseId: string) => {
    setStudentsLoading(true);
    const { data, error } = await supabase
      .from('enrollments')
      .select('id, enrolled_at, student_id, profiles(full_name, phone, email, grade_level)')
      .eq('course_id', courseId)
      .order('enrolled_at', { ascending: false });
    
    if (error) {
      toast.error("خطأ في جلب بيانات الطلاب المشتركين");
      setEnrolledStudents([]);
    } else {
      const studentsList = (data || []).map((enrollment: any) => ({
        id: enrollment.id,
        enrolled_at: enrollment.enrolled_at,
        student_id: enrollment.student_id,
        full_name: enrollment.profiles?.full_name || "طالب غير معروف",
        phone: enrollment.profiles?.phone || "لا يوجد رقم",
        email: enrollment.profiles?.email || "لا يوجد بريد",
        grade_level: enrollment.profiles?.grade_level || "غير محدد"
      }));
      setEnrolledStudents(studentsList);
    }
    setStudentsLoading(false);
  }, [supabase]);

  const handleShowEnrolledStudents = React.useCallback((course: any) => {
    setSelectedCourseForStudents(course);
    setStudentSearchQuery("");
    fetchEnrolledStudents(course.id);
  }, [fetchEnrolledStudents]);

  const handleRevokeEnrollment = async (enrollmentId: string) => {
    if (!window.confirm("هل أنت متأكد من إلغاء اشتراك هذا الطالب في هذا الكورس؟")) return;
    
    setRevokingId(enrollmentId);
    try {
      const result = await revokeCourseEnrollmentAdmin(enrollmentId);
      if (result.success) {
        toast.success("تم إلغاء الاشتراك بنجاح");
        setEnrolledStudents(prev => prev.filter(s => s.id !== enrollmentId));
        fetchCourses();
      } else {
        toast.error(result.error || "فشل إلغاء الاشتراك");
      }
    } catch (error) {
      toast.error("حدث خطأ أثناء إلغاء الاشتراك");
    } finally {
      setRevokingId(null);
    }
  };

  React.useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [gradeFilter, searchQuery]);

  const handleOpenAdd = () => {
    setEditingCourse(null);
    setFormData({
      title: "",
      subject: "لغة عربية", // Default or empty
      grade_level: "الثالث الثانوي",
      price: 0,
      description: "",
      thumbnail_url: "",
      status: "draft"
    });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (course: any) => {
    setEditingCourse(course);
    setFormData({
      title: course.title || "",
      subject: course.subject || "",
      grade_level: course.grade_level || "",
      price: course.price || 0,
      description: course.description || "",
      thumbnail_url: course.thumbnail_url || "",
      status: course.status || "draft"
    });
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    try {
      if (!formData.title || !formData.grade_level || !formData.subject) {
        toast.error("يرجى ملء الحقول الأساسية (العنوان، المادة، المرحلة)");
        return;
      }

      const payload = {
        title: formData.title,
        subject: formData.subject,
        grade_level: formData.grade_level,
        price: Number(formData.price),
        description: formData.description,
        thumbnail_url: formData.thumbnail_url,
        status: formData.status
      };

      if (editingCourse) {
        const { error } = await supabase.from('courses').update(payload).eq('id', editingCourse.id);
        if (error) throw error;
        toast.success("تم تحديث الكورس بنجاح");
      } else {
        const { error } = await supabase.from('courses').insert([payload]);
        if (error) throw error;
        toast.success("تم إضافة الكورس بنجاح");
      }

      // Keep ISR pages fresh: when a course is published (or a published course changes),
      // immediately revalidate `/courses` and `/` so students see updates on refresh.
      const shouldRevalidate =
        payload.status === "published" ||
        (editingCourse && editingCourse.status === "published");

      if (shouldRevalidate) {
        try {
          await revalidateCoursesAction();
        } catch {
          // Non-blocking: content is saved; cache will still refresh on its schedule.
        }
      }

      setIsDialogOpen(false);
      fetchCourses();
    } catch (error: any) {
      toast.error(error.message || "حدث خطأ أثناء الحفظ");
    }
  };

  const handleDelete = async () => {
    try {
      if (!deletingCourse) return;
      const { error } = await supabase.from('courses').delete().eq('id', deletingCourse.id);
      if (error) throw error;
      toast.success("تم حذف الكورس بنجاح");
      setIsDeleteDialogOpen(false);
      setDeletingCourse(null);
      fetchCourses();
      revalidateCoursesAction(); // 🚀 Automatic Invalidation
    } catch (error: any) {
      toast.error(error.message || "فشل في حذف الكورس");
    }
  };

  const filteredCourses = courses;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-8 animate-in fade-in duration-500 rtl">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
         <div className="space-y-1">
           <div className="flex items-center gap-2 mb-2">
             <span className="bg-primary w-2 h-8 rounded-full" />
             <h1 className="text-4xl font-black text-[var(--foreground)] tracking-tight">إدارة الكورسات</h1>
           </div>
           <p className="text-[var(--muted-foreground)] font-medium text-lg">تحكم في محتوى المنصة، الدروس، والأسعار بكل كفاءة.</p>
         </div>
         
         <div className="flex flex-col sm:flex-row gap-3">
             <Button 
                variant="outline"
                onClick={handleGlobalRevalidate} 
                disabled={isRevalidating}
                className="h-14 px-6 rounded-2xl border-[var(--border)] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 gap-3 font-bold text-base transition-all"
             >
                <RefreshCw className={cn("w-5 h-5", isRevalidating && "animate-spin")} />
                {isRevalidating ? "جاري التحديث..." : "تحديث صفحة الطلاب"}
             </Button>
             <Button onClick={handleOpenAdd} className="h-14 px-8 rounded-2xl bg-primary hover:opacity-90 text-white shadow-sm gap-3 font-black text-lg transition-all hover:scale-[1.02] active:scale-[0.98]">
                <PlusCircle className="w-6 h-6" /> بناء كورس جديد
             </Button>
          </div>
       </div>

      {/* Stats Quick View */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[var(--card)] p-6 rounded-[2rem] border border-[var(--border)] shadow-sm flex items-center gap-4">
             <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center"><BookOpen className="w-6 h-6" /></div>
             <div>
                <p className="text-[10px] font-black uppercase text-slate-400">إجمالي الكورسات</p>
                <p className="text-xl font-black text-[var(--foreground)]">{totalCount}</p>
             </div>
          </div>
         <div className="bg-[var(--card)] p-6 rounded-[2rem] border border-[var(--border)] shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center"><CheckCircle className="w-6 h-6" /></div>
            <div>
               <p className="text-[10px] font-black uppercase text-slate-400">منشور حالياً</p>
               <p className="text-xl font-black text-emerald-600">{courses.filter(c => c.status === 'published').length}</p>
            </div>
         </div>
         <div className="bg-[var(--card)] p-6 rounded-[2rem] border border-[var(--border)] shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center"><FileText className="w-6 h-6" /></div>
            <div>
               <p className="text-[10px] font-black uppercase text-slate-400">قيد التحضير</p>
               <p className="text-xl font-black text-amber-600">{courses.filter(c => c.status === 'draft').length}</p>
            </div>
         </div>
         <div className="bg-[var(--card)] p-6 rounded-[2rem] border border-[var(--border)] shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center"><Users className="w-6 h-6" /></div>
            <div>
               <p className="text-[10px] font-black uppercase text-slate-400">حالة الربط</p>
               <p className="text-xl font-black text-indigo-600">نشط</p>
            </div>
         </div>
      </div>

      {/* Filters */}
      <div className="bg-[var(--card)] p-3 rounded-[2.5rem] border border-[var(--border)] shadow-xl shadow-slate-200/40 dark:shadow-none flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1 group">
           <Search className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-primary transition-colors" />
           <Input 
             placeholder="ابحث عن كورس بعينه..." 
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
             className="h-14 pl-6 pr-14 rounded-2xl border-transparent bg-[var(--muted)] focus:bg-[var(--card)] focus:border-primary shadow-none transition-all text-right font-medium"
           />
        </div>
        
        <Select value={gradeFilter} onValueChange={setGradeFilter}>
           <SelectTrigger className="lg:w-64 h-14 rounded-2xl border-transparent bg-[var(--muted)] font-bold focus:ring-0">
              <SelectValue placeholder="تصفية بالمرحلة" />
           </SelectTrigger>
           <SelectContent className="rounded-2xl border-[var(--border)] rtl">
              <SelectItem value="all">كل المراحل</SelectItem>
              <SelectItem value="الأول الثانوي">الأول الثانوي</SelectItem>
              <SelectItem value="الثاني الثانوي">الثاني الثانوي</SelectItem>
              <SelectItem value="الثالث الثانوي">الثالث الثانوي</SelectItem>
           </SelectContent>
        </Select>
      </div>

      <BulkDeleteDangerZone
        title="حذف جماعي للكورسات"
        description="يمكنك حذف كل الكورسات أو حذف كورسات صف دراسي محدد، وسيتم تنظيف الدروس والاختبارات والاشتراكات المرتبطة بها قدر الإمكان."
        entityLabel="كورس"
        buttonLabel="حذف الكورسات"
        onConfirm={bulkDeleteCoursesAdmin}
        onCompleted={fetchCourses}
      />

      {/* Courses List */}
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-[2.5rem] p-4 shadow-xl shadow-slate-200/20 dark:shadow-none">
        {loading ? (
          <div className="space-y-4 py-8 px-4">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-[120px] bg-[var(--muted)] rounded-3xl border border-[var(--border)] animate-pulse" />
              ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="py-24 text-center">
             <div className="w-24 h-24 bg-[var(--muted)] rounded-full flex items-center justify-center mx-auto mb-6 text-slate-400">
                <Search className="w-10 h-10" />
             </div>
             <h3 className="text-xl font-black text-[var(--foreground)] mb-2">لا توجد كورسات مطابقة</h3>
             <p className="text-slate-500">جرب البحث بكلمات أخرى أو تغيير تصنيف المرحلة.</p>
          </div>
        ) : (
          <motion.div 
            variants={container}
            initial="hidden"
            animate="show"
            className="flex flex-col gap-3"
          >
            {filteredCourses.map((course) => (
              <motion.div 
                 key={course.id} 
                 variants={item}
                 className="group hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-3xl border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-all p-3 flex flex-col md:flex-row items-start md:items-center gap-6"
              >
                 {/* Image Preview */}
                 <div className="relative w-full md:w-[200px] aspect-[4/3] md:aspect-[16/10] shrink-0 bg-slate-100 dark:bg-slate-800 overflow-hidden rounded-2xl">
                    {course.thumbnail_url ? (
                       <Image src={course.thumbnail_url} alt={course.title} width={300} height={200} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300"><ImageIcon className="w-10 h-10" /></div>
                    )}
                    <div className="absolute top-2 right-2 flex gap-2">
                       <span className={cn(
                         "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest backdrop-blur-md shadow-lg",
                         course.status === 'published' ? "bg-emerald-500/90 text-white" : "bg-slate-900/80 text-white border border-white/20"
                       )}>
                         {course.status === 'published' ? 'منشور' : course.status === 'archived' ? 'مؤرشف' : 'مسودة'}
                       </span>
                    </div>
                 </div>

                 {/* Content */}
                 <div className="flex-1 flex flex-col gap-2 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="bg-blue-600/10 text-blue-600 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest">{course.grade_level}</span>
                        <span className="bg-slate-100 dark:bg-slate-800 text-slate-500 px-2 py-1 rounded text-[10px] font-bold uppercase">{course.subject}</span>
                        <button
                           onClick={(e) => {
                              e.preventDefault();
                              handleShowEnrolledStudents(course);
                           }}
                           className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-all flex items-center gap-1.5 active:scale-95"
                        >
                           <Users className="w-3.5 h-3.5" />
                           <span>{course.enrollments?.[0]?.count ?? 0} طالب مشترك</span>
                        </button>
                     </div>
                    
                     <h3 className="text-lg font-black text-[var(--foreground)] leading-tight uppercase tracking-tight group-hover:text-primary transition-colors truncate">
                        {course.title}
                     </h3>
                    
                    <p className="text-[var(--muted-foreground)] text-sm font-medium line-clamp-1 truncate">
                       {course.description || "لا يوجد وصف لهذا الكورس حالياً."}
                    </p>
                 </div>

                 {/* Actions & Price */}
                 <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center gap-4 w-full md:w-auto shrink-0 md:pl-4 md:border-l border-[var(--border)] rtl:border-l-0 rtl:border-r rtl:pr-4 rtl:pl-0">
                    <div className="flex flex-col items-start md:items-end w-full md:w-auto">
                       <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">السعر</span>
                       <div className="flex items-baseline gap-1">
                          <span className="text-xl font-black text-[var(--foreground)] leading-none">{course.price || "مجاني"}</span>
                          {course.price > 0 && <span className="text-xs font-bold text-slate-500">ج.م</span>}
                       </div>
                    </div>
                    
                    <div className="flex items-center gap-2 shrink-0">
                       <Link href={`/admin/courses/${course.id}/curriculum`}>
                         <Button variant="secondary" size="sm" className="h-10 px-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100 font-bold tracking-wide gap-2">
                            <PlusCircle className="w-4 h-4" />
                            <span>المحتوى</span>
                         </Button>
                       </Link>
                       <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(course)} className="h-10 w-10 rounded-xl bg-[var(--muted)] text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30">
                          <FilePenLine className="w-4.5 h-4.5" />
                       </Button>
                       <Button variant="ghost" size="icon" onClick={() => { setDeletingCourse(course); setIsDeleteDialogOpen(true); }} className="h-10 w-10 rounded-xl bg-[var(--muted)] text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                          <Trash className="w-4.5 h-4.5" />
                       </Button>
                    </div>
                 </div>
              </motion.div>
            ))}
          </motion.div>
        )}

        {totalPages > 1 ? (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage === 1}
              className="rounded-xl text-xs font-black"
            >
              السابق
            </Button>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                onClick={() => setCurrentPage(pageNumber)}
                className={cn(
                  "h-10 min-w-10 rounded-xl px-3 text-xs font-black transition",
                  currentPage === pageNumber
                    ? "bg-primary text-white"
                    : "border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200",
                )}
              >
                {pageNumber}
              </button>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={currentPage === totalPages}
              className="rounded-xl text-xs font-black"
            >
              التالي
            </Button>
          </div>
        ) : null}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-4xl p-0 overflow-hidden border-none shadow-2xl rounded-[2.5rem] bg-white dark:bg-slate-950 rtl">
             <div className="relative h-2 bg-primary" />
            <div className="p-8">
               <DialogHeader className="mb-8 items-start">
                  <DialogTitle className="text-3xl font-black text-[var(--foreground)] tracking-tight">
                     {editingCourse ? "تعديل الكورس" : "إنشاء كورس جديد"}
                  </DialogTitle>
                  <DialogDescription className="text-[var(--muted-foreground)] font-bold">
                     أدخل بيانات الكورس بعناية، سيظهر هذا المحتوى لآلاف الطلاب.
                  </DialogDescription>
               </DialogHeader>

               <div className="grid md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                     <div className="space-y-2">
                        <Label className="font-black text-xs uppercase tracking-widest text-slate-500">اسم الكورس</Label>
                        <Input 
                           value={formData.title}
                           onChange={(e) => setFormData({...formData, title: e.target.value})}
                           className="h-12 rounded-xl focus:ring-2 focus:ring-blue-500/20" 
                           placeholder="مثال: لغة عربية الباب الأول - الوراثة"
                        />
                     </div>
                     <div className="space-y-2">
                        <Label className="font-black text-xs uppercase tracking-widest text-slate-500">المادة الدراسية</Label>
                        <Input 
                           value={formData.subject}
                           onChange={(e) => setFormData({...formData, subject: e.target.value})}
                           className="h-12 rounded-xl" 
                           placeholder="مثال: لغة عربية، جيولوجيا، علوم"
                        />
                     </div>
                     <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                           <Label className="font-black text-xs uppercase tracking-widest text-slate-500">المرحلة الدراسية</Label>
                           <Select value={formData.grade_level} onValueChange={(val) => setFormData({...formData, grade_level: val})}>
                              <SelectTrigger className="h-12 rounded-xl font-bold">
                                 <SelectValue placeholder="اختر الصف" />
                              </SelectTrigger>
                              <SelectContent className="rtl">
                                 <SelectItem value="الأول الثانوي">الأول الثانوي</SelectItem>
                                 <SelectItem value="الثاني الثانوي">الثاني الثانوي</SelectItem>
                                 <SelectItem value="الثالث الثانوي">الثالث الثانوي</SelectItem>
                                 <SelectItem value="عام">عام</SelectItem>
                              </SelectContent>
                           </Select>
                        </div>
                        <div className="space-y-2">
                           <Label className="font-black text-xs uppercase tracking-widest text-slate-500">سعر الكورس (ج.م)</Label>
                           <Input 
                              type="number"
                              value={formData.price}
                              onChange={(e) => setFormData({...formData, price: Number(e.target.value)})}
                              className="h-12 rounded-xl" 
                           />
                        </div>
                     </div>
                  </div>

                  <div className="space-y-6">
                     <div className="space-y-2">
                        <Label className="font-black text-xs uppercase tracking-widest text-slate-500">وصف الكورس</Label>
                        <Textarea 
                           value={formData.description}
                           onChange={(e) => setFormData({...formData, description: e.target.value})}
                           className="h-[105px] rounded-xl resize-none" 
                           placeholder="أدخل وصفاً مشوقاً للكورس..."
                        />
                     </div>
                     <div className="space-y-2">
                        <Label className="font-black text-xs uppercase tracking-widest text-slate-500">صورة غلاف الكورس</Label>
                        <ImageUpload 
                           bucket="courses"
                           defaultValue={formData.thumbnail_url}
                           onUploadComplete={(url) => setFormData({...formData, thumbnail_url: url})}
                        />
                        <div className="flex items-center gap-2 mt-2">
                           <Input 
                              value={formData.thumbnail_url}
                              onChange={(e) => setFormData({...formData, thumbnail_url: e.target.value})}
                              className="h-9 text-[10px] rounded-lg" 
                              placeholder="أو أدخل رابطاً يدوياً..."
                              dir="ltr"
                           />
                        </div>
                     </div>
                     <div className="space-y-2">
                        <Label className="font-black text-xs uppercase tracking-widest text-slate-500">حالة النشر</Label>
                        <Select value={formData.status} onValueChange={(val) => setFormData({...formData, status: val})}>
                           <SelectTrigger className="h-12 rounded-xl font-bold">
                              <SelectValue placeholder="اختر الحالة" />
                           </SelectTrigger>
                           <SelectContent className="rtl">
                              <SelectItem value="draft">مسودة (غير مرئي)</SelectItem>
                              <SelectItem value="published">منشور للمشتركين</SelectItem>
                              <SelectItem value="archived">مؤرشف</SelectItem>
                           </SelectContent>
                        </Select>
                     </div>
                  </div>
               </div>

               <div className="mt-10 flex items-center justify-end gap-3">
                   <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="h-12 px-6 rounded-xl font-bold">إلغاء</Button>
                   <Button onClick={handleSave} className="h-12 px-10 rounded-xl bg-primary hover:opacity-90 text-white font-black gap-2">
                      <Save className="w-4 h-4" /> حفظ التغييرات
                   </Button>
               </div>
            </div>
         </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
         <DialogContent className="max-w-md p-8 rounded-[2rem] bg-white dark:bg-slate-950 rtl border-none shadow-2xl">
            <div className="flex flex-col items-center gap-6 text-center">
               <div className="w-20 h-20 rounded-full bg-rose-500/10 text-rose-600 flex items-center justify-center">
                  <AlertTriangle className="w-10 h-10" />
               </div>
               <div className="space-y-2">
                  <DialogTitle className="text-2xl font-black text-[var(--foreground)]">هل أنت متأكد من الحذف؟</DialogTitle>
                  <DialogDescription className="font-medium text-slate-500">سيتم حذف الكورس وكل ما يتعلق به نهائياً. لا يمكن التراجع عن هذا الإجراء.</DialogDescription>
               </div>
               <div className="flex w-full gap-3 mt-4">
                  <Button variant="ghost" className="flex-1 h-14 rounded-2xl font-bold" onClick={() => setIsDeleteDialogOpen(false)}>تراجع</Button>
                  <Button variant="destructive" className="flex-1 h-14 rounded-2xl font-black gap-2 bg-rose-600 hover:bg-rose-700 shadow-xl shadow-rose-600/20" onClick={handleDelete}>
                     <Trash2 className="w-5 h-5" /> تأكيد الحذف
                  </Button>
               </div>
            </div>
         </DialogContent>
      </Dialog>

      {/* Enrolled Students Dialog */}
      <Dialog open={!!selectedCourseForStudents} onOpenChange={(open) => !open && setSelectedCourseForStudents(null)}>
         <DialogContent className="max-w-2xl p-0 overflow-hidden border-none shadow-2xl rounded-[2.5rem] bg-white dark:bg-slate-950 rtl">
            <div className="relative h-2 bg-indigo-600" />
            <div className="p-8">
               <DialogHeader className="mb-6 items-start">
                  <DialogTitle className="text-2xl font-black text-[var(--foreground)] tracking-tight">
                     الطلاب المشتركون في الكورس
                  </DialogTitle>
                  <DialogDescription className="text-[var(--muted-foreground)] font-bold text-sm">
                     {selectedCourseForStudents?.title}
                  </DialogDescription>
               </DialogHeader>

               {/* Search Input */}
               <div className="relative group mb-6">
                  <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
                  <Input 
                     placeholder="ابحث عن طالب بالاسم أو رقم الهاتف..." 
                     value={studentSearchQuery}
                     onChange={(e) => setStudentSearchQuery(e.target.value)}
                     className="h-12 pl-4 pr-12 rounded-xl border-[var(--border)] focus:border-indigo-600 focus:ring-0 transition-all font-medium text-right"
                  />
               </div>

               {/* Students List */}
               {studentsLoading ? (
                  <div className="space-y-3 py-12 text-center">
                     <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
                     <p className="text-slate-500 font-bold text-sm">جاري تحميل بيانات الطلاب...</p>
                  </div>
               ) : enrolledStudents.length === 0 ? (
                  <div className="py-16 text-center bg-slate-50 dark:bg-slate-900/30 rounded-2xl border border-dashed border-[var(--border)]">
                     <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                     <h4 className="text-base font-black text-slate-600">لا يوجد طلاب مشتركين بعد</h4>
                     <p className="text-xs text-slate-400 mt-1">لم يتم تسجيل أي طالب في هذا الكورس بعد.</p>
                  </div>
               ) : (
                  <>
                     {/* List layout */}
                     <div className="space-y-3 max-h-[45vh] overflow-y-auto pr-1 no-scrollbar">
                        {enrolledStudents
                           .filter(student => 
                              student.full_name.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
                              student.phone.includes(studentSearchQuery) ||
                              student.email.toLowerCase().includes(studentSearchQuery.toLowerCase())
                           )
                           .map((student) => (
                              <div 
                                 key={student.student_id} 
                                 className="p-4 rounded-2xl border border-[var(--border)] bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-all"
                              >
                                 <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center font-black text-sm uppercase shrink-0">
                                       {student.full_name[0]}
                                    </div>
                                    <div className="text-right min-w-0">
                                       <h4 className="font-black text-sm text-[var(--foreground)] leading-tight truncate">{student.full_name}</h4>
                                       <p className="text-slate-400 font-bold text-[11px] mt-1" dir="ltr">{student.phone}</p>
                                       <p className="text-[9px] text-slate-400 font-medium mt-0.5">
                                          تاريخ الاشتراك: {new Date(student.enrolled_at).toLocaleDateString('ar-EG')}
                                       </p>
                                    </div>
                                 </div>
                                 
                                 <div className="flex items-center gap-2 shrink-0">
                                    <span className="bg-blue-600/10 text-blue-600 px-2 py-0.5 rounded text-[10px] font-black uppercase">
                                       {student.grade_level}
                                    </span>
                                    <Button
                                       variant="ghost"
                                       size="icon"
                                       disabled={revokingId === student.id}
                                       onClick={() => handleRevokeEnrollment(student.id)}
                                       className="h-9 w-9 rounded-xl bg-rose-50 dark:bg-rose-950/20 text-rose-600 hover:text-rose-700 hover:bg-rose-100 dark:hover:bg-rose-950/40 transition-all active:scale-90"
                                    >
                                       {revokingId === student.id ? (
                                          <RefreshCw className="w-4 h-4 animate-spin text-rose-600" />
                                       ) : (
                                          <Trash2 className="w-4 h-4" />
                                       )}
                                    </Button>
                                 </div>
                              </div>
                           ))}
                        {enrolledStudents.filter(student => 
                           student.full_name.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
                           student.phone.includes(studentSearchQuery) ||
                           student.email.toLowerCase().includes(studentSearchQuery.toLowerCase())
                        ).length === 0 && (
                           <div className="py-12 text-center">
                              <Search className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                              <h4 className="text-sm font-black text-slate-500">لا توجد نتائج مطابقة لبحثك</h4>
                           </div>
                        )}
                     </div>
                  </>
               )}

               <div className="mt-8 flex items-center justify-end">
                  <Button variant="ghost" onClick={() => setSelectedCourseForStudents(null)} className="h-12 px-6 rounded-xl font-bold">
                     إغلاق
                  </Button>
               </div>
            </div>
         </DialogContent>
      </Dialog>
    </div>
  );
}
