"use client";

import * as React from "react";
import { 
  Search, 
  Eye, 
  UserX, 
  UserCheck, 
  Clock, 
  MoreHorizontal, 
  Phone, 
  Mail, 
  Calendar, 
  User as UserIcon,
  FileText,
  Image as ImageIcon,
  ShieldAlert,
  ShieldCheck,
  AlertCircle,
  GraduationCap,
  BookOpen,
  History,
  Info,
  IdCard,
  X,
  Wallet,
  MapPin,
  Plus,
  Minus,
  Trash2,
  Users as UsersIcon,
  Smartphone,
  Monitor,
  ExternalLink
} from "lucide-react";
import Image from "next/image";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createClient } from "@/lib/supabase/client";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import CourseAssignmentDialog from "@/components/admin/CourseAssignmentDialog";
import { revokeCourseEnrollmentAdmin, deleteUserAdmin } from "@/app/actions/admin";

type UserProfileRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  parent_phone: string | null;
  grade_level: string | null;
  approval_status: string;
  created_at: string;
  wallet_balance: number;
  id_document_url: string | null;
  avatar_url: string | null;
  governorate: string | null;
  city: string | null;
};

type UserEnrollmentRow = {
  id: string;
  enrolled_at: string;
  progress_percent: number | null;
  courses: {
    title: string | null;
    thumbnail_url: string | null;
  } | null;
};

type CourseOption = {
  id: string;
  title: string;
  subject: string | null;
  grade_level: string | null;
};

type UserDeviceRow = {
  id: string;
  device_id: string;
  device_name: string;
  last_seen: string;
};

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.05 }
  }
};

const item = {
  hidden: { y: 10, opacity: 0 },
  show: { y: 0, opacity: 1 }
};

export default function UsersManagementPage() {
  const supabase = createClient();
  const [users, setUsers] = React.useState<UserProfileRow[]>([]);
  const [selectedUser, setSelectedUser] = React.useState<UserProfileRow | null>(null);
  const [userEnrollments, setUserEnrollments] = React.useState<UserEnrollmentRow[]>([]);
  const [userDevices, setUserDevices] = React.useState<UserDeviceRow[]>([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = React.useState(false);
  const [devicesLoading, setDevicesLoading] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [walletAmount, setWalletAmount] = React.useState<string>("");
  const [isUpdatingWallet, setIsUpdatingWallet] = React.useState(false);
  const [courses, setCourses] = React.useState<CourseOption[]>([]);
  const [assignmentDialogOpen, setAssignmentDialogOpen] = React.useState(false);
  const [assignmentMode, setAssignmentMode] = React.useState<"selected_students" | "all_students" | "students_in_course">("all_students");
  const [removingEnrollmentId, setRemovingEnrollmentId] = React.useState<string | null>(null);
  const [removingDeviceId, setRemovingDeviceId] = React.useState<string | null>(null);

  const [page, setPage] = React.useState(0);
  const pageSize = 20;

  const fetchUsers = React.useCallback(async () => {
    let query = supabase
      .from('profiles')
      .select('id, full_name, email, phone, parent_phone, grade_level, approval_status, created_at, wallet_balance, id_document_url, avatar_url, governorate, city')
      .order('created_at', { ascending: false })
      .range(page * pageSize, (page + 1) * pageSize - 1);
    
    if (statusFilter !== "all") {
      query = query.eq('approval_status', statusFilter);
    }
    
    const { data } = await query;
    if (page === 0) {
      setUsers((data as UserProfileRow[] | null) || []);
    } else {
      setUsers(prev => [...prev, ...((data as UserProfileRow[] | null) || [])]);
    }
  }, [supabase, statusFilter, page]);

  const fetchCourses = React.useCallback(async () => {
    const { data, error } = await supabase
      .from("courses")
      .select("id, title, subject, grade_level")
      .eq("status", "published")
      .order("created_at", { ascending: false });

    if (!error) {
      setCourses((data as CourseOption[] | null) || []);
    }
  }, [supabase]);

  const fetchUserEnrollments = React.useCallback(async (userId: string) => {
    setEnrollmentsLoading(true);
    const { data, error } = await supabase
      .from('enrollments')
      .select('*, courses(title, thumbnail_url)')
      .eq('student_id', userId);
    
    if (error) {
      console.error("Enrollment fetch error:", error);
      setUserEnrollments([]);
    } else {
      setUserEnrollments((data as UserEnrollmentRow[] | null) || []);
    }
    setEnrollmentsLoading(false);
  }, [supabase]);

  const fetchUserDevices = React.useCallback(async (userId: string) => {
    setDevicesLoading(true);
    const { data, error } = await supabase
      .from('user_devices')
      .select('*')
      .eq('user_id', userId)
      .order('last_seen', { ascending: false });
    
    if (error) {
      console.error("Device fetch error:", error);
      setUserDevices([]);
    } else {
      setUserDevices((data as UserDeviceRow[] | null) || []);
    }
    setDevicesLoading(false);
  }, [supabase]);

  React.useEffect(() => {
    setPage(0);
  }, [statusFilter]);

  React.useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  React.useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  React.useEffect(() => {
    if (selectedUser) {
      fetchUserEnrollments(selectedUser.id);
      fetchUserDevices(selectedUser.id);
    }
  }, [fetchUserEnrollments, fetchUserDevices, selectedUser]);

  const handleRemoveDevice = async (deviceId: string) => {
    if (!selectedUser) return;
    
    setRemovingDeviceId(deviceId);
    try {
      const { error } = await supabase
        .from('user_devices')
        .delete()
        .eq('id', deviceId);

      if (error) {
        toast.error(`فشل الحذف: ${error.message}`);
      } else {
        toast.success("تم إزالة الجهاز بنجاح");
        await fetchUserDevices(selectedUser.id);
      }
    } catch (err) {
      toast.error("حدث خطأ غير متوقع أثناء الحذف");
    } finally {
      setRemovingDeviceId(null);
    }
  };

  const handleApprove = async (id: string) => {
     const { error } = await supabase.from('profiles').update({ approval_status: 'approved' }).eq('id', id);
     if (error) {
        toast.error("حدث خطأ أثناء التفعيل");
        return;
     }
     toast.success("تم تفعيل حساب الطالب بنجاح");
     fetchUsers();
     if (selectedUser?.id === id) {
        setSelectedUser((prev) => prev ? { ...prev, approval_status: 'approved' } : null);
     }
  };

  const handleReject = async (id: string) => {
     const { error } = await supabase.from('profiles').update({ approval_status: 'suspended' }).eq('id', id);
     if (error) {
        toast.error("حدث خطأ أثناء التجميد");
        return;
     }
     toast.error("تم رفض وتجميد حساب الطالب");
     fetchUsers();
     if (selectedUser?.id === id) {
        setSelectedUser((prev) => prev ? { ...prev, approval_status: 'suspended' } : null);
     }
  };

  const handleUpdateWallet = async (id: string, currentBalance: number, amount: number) => {
     if (!amount || isNaN(amount)) return toast.error("يرجى إدخال مبلغ صحيح");
     setIsUpdatingWallet(true);
     
     const type = amount > 0 ? 'deposit' : 'withdrawal';
     const description = amount > 0 ? `إضافة رصيد بواسطة الإدارة` : `خصم رصيد بواسطة الإدارة`;

     const { error: rpcError } = await supabase.rpc('add_money_to_wallet', {
        p_user_id: id,
        p_amount: amount,
        p_type: type,
        p_description: description
     });

     if (rpcError) {
        toast.error("فشل تحديث المحفظة: " + rpcError.message);
     } else {
        const newBalance = (currentBalance || 0) + amount;
        toast.success(`تم ${amount > 0 ? 'إضافة' : 'خصم'} المبلغ بنجاح! الرصيد الجديد: ${newBalance} ج.م`);
        setUsers((prev) => prev.map((user) => user.id === id ? { ...user, wallet_balance: newBalance } : user));
        setSelectedUser((prev) => prev ? { ...prev, wallet_balance: newBalance } : null);
        setWalletAmount("");
     }
     setIsUpdatingWallet(false);
  };

  const handleRemoveEnrollment = async (enrollmentId: string) => {
     if (!selectedUser) return;

     setRemovingEnrollmentId(enrollmentId);
     const result = await revokeCourseEnrollmentAdmin(enrollmentId);

     if (!result.success) {
        toast.error(result.error || "فشل في إزالة الكورس");
        setRemovingEnrollmentId(null);
        return;
     }

     toast.success("تم إزالة الكورس من الطالب");
     setUserEnrollments((prev) => prev.filter((enrollment) => enrollment.id !== enrollmentId));
     setRemovingEnrollmentId(null);
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا الحساب نهائياً؟ لا يمكن التراجع عن هذا الإجراء.")) return;
    
    const toastId = toast.loading("جاري حذف الحساب...");
    const result = await deleteUserAdmin(userId);

    if (result.success) {
       toast.success("تم حذف الحساب بنجاح", { id: toastId });
       setUsers(prev => prev.filter(u => u.id !== userId));
       setSelectedUser(null);
    } else {
       toast.error(result.error || "فشل حذف الحساب", { id: toastId });
    }
  };

  const filteredUsers = users.filter(user => 
    (user.full_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
    (user.phone || "").includes(searchQuery) ||
    (user.parent_phone || "").includes(searchQuery) ||
    (user.email || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-in fade-in duration-500 rtl">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 mb-2">
             <span className="bg-[var(--primary)] w-2 h-8 rounded-full" />
             <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">إدارة المستخدمين</h1>
           </div>
           <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">تحكم كامل في وصول الطلاب، مراجعة الهويات وإدارة الصلاحيات.</p>
         </div>
         
         <div className="flex items-center gap-3">
            <Button
              onClick={() => {
                setAssignmentMode("all_students");
                setAssignmentDialogOpen(true);
              }}
              className="h-14 rounded-2xl px-6 font-black gap-2 shadow-lg"
            >
              <BookOpen className="w-4 h-4" />
              إضافة كورسات جماعية
            </Button>
            <div className="bg-white dark:bg-slate-900 px-6 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-4">
               <div className="text-left">
                 <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">إجمالي الحسابات</p>
                 <p className="text-xl font-black text-slate-900 dark:text-white">{users.length}</p>
               </div>
               <div className="w-px h-8 bg-slate-200 dark:bg-slate-800" />
               <div className="text-left">
                 <p className="text-[10px] font-black uppercase tracking-widest text-amber-500">بانتظار المراجعة</p>
                 <p className="text-xl font-black text-amber-600">{users.filter(u => u.approval_status === 'pending').length}</p>
               </div>
            </div>
         </div>
       </div>
 
       {/* Filters Bar */}
       <div className="bg-white dark:bg-slate-900 p-3 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/40 dark:shadow-none flex flex-col lg:flex-row gap-3">
         <div className="relative flex-1 group">
           <Search className="absolute right-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-[var(--primary)] transition-colors" />
           <Input 
             placeholder="ابحث بالاسم، رقم الطالب، رقم ولي الأمر، أو الإيميل..." 
             value={searchQuery}
             onChange={(e) => setSearchQuery(e.target.value)}
             className="h-14 pl-6 pr-14 rounded-2xl border-transparent bg-slate-50 dark:bg-slate-800 focus:bg-white dark:focus:bg-slate-900 focus:border-[var(--primary)] shadow-none transition-all text-right font-medium"
           />
         </div>
         
         <div className="flex items-center gap-2 p-1 overflow-x-auto no-scrollbar">
            {["all", "pending", "approved", "suspended"].map((filter) => (
              <button
                key={filter}
                onClick={() => setStatusFilter(filter)}
                className={cn(
                  "px-6 h-12 rounded-xl text-sm font-black whitespace-nowrap transition-all uppercase tracking-wider",
                  statusFilter === filter 
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-lg shadow-[var(--primary-glow)]" 
                    : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                )}
              >
               {filter === "all" ? "الكل" : 
                filter === "pending" ? "بانتظار المراجعة" :
                filter === "approved" ? "نشط" : "مجمد"}
             </button>
            ))}
         </div>
       </div>

       {/* Users Table */}
       <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl shadow-slate-200/50 dark:shadow-none overflow-hidden relative">
          <div className="overflow-x-auto no-scrollbar">
             <table className="w-full text-sm text-right">
                <thead className="bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800">
                   <tr>
                      <th className="px-8 py-6 font-black uppercase tracking-[0.15em] text-[10px]">بيانات الطالب</th>
                      <th className="px-6 py-6 font-black uppercase tracking-[0.15em] text-[10px]">معلومات الاتصال</th>
                      <th className="px-6 py-6 font-black uppercase tracking-[0.15em] text-[10px]">المستوى الدراسي</th>
                      <th className="px-6 py-6 font-black uppercase tracking-[0.15em] text-[10px]">الحالة</th>
                      <th className="px-8 py-6 font-black uppercase tracking-[0.15em] text-[10px] text-left">أدوات التحكم</th>
                   </tr>
                </thead>
                <motion.tbody 
                   variants={container}
                   initial="hidden"
                   animate="show"
                   className="divide-y divide-slate-100 dark:divide-slate-800/50"
                >
                   {filteredUsers.map((user) => (
                      <motion.tr 
                         key={user.id} 
                         variants={item}
                         className="hover:bg-[var(--primary-soft)]/20 dark:hover:bg-[var(--primary)]/5 transition-colors group"
                      >
                         <td className="px-8 py-5">
                            <div className="flex items-center gap-4">
                              <div className="relative">
                                 <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 flex items-center justify-center font-black text-slate-500 shadow-inner group-hover:scale-110 transition-transform duration-300 overflow-hidden">
                                    {user.avatar_url ? (
                                      <Image src={user.avatar_url} alt={user.full_name} width={48} height={48} className="w-full h-full object-cover" />
                                    ) : (
                                      user.full_name?.[0] || <UserIcon className="w-5 h-5" />
                                    )}
                                 </div>
                                 {user.approval_status === 'approved' && <div className="absolute -bottom-1 -left-1 w-4 h-4 bg-emerald-500 rounded-full border-4 border-white dark:border-slate-900" />}
                              </div>
                              <div>
                                 <div className="font-black text-slate-900 dark:text-white text-base leading-tight mb-1 group-hover:text-[var(--primary)] transition-colors">
                                    {user.full_name}
                                 </div>
                                <div className="flex items-center gap-2 font-bold text-slate-400 text-[11px] uppercase tracking-wider">
                                   <Mail className="w-3 h-3" />
                                   {user.email || 'بدون إيميل'}
                                </div>
                              </div>
                            </div>
                         </td>
                         <td className="px-6 py-5">
                             <div className="space-y-1.5">
                                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-bold">
                                   <Phone className="w-3.5 h-3.5 text-[var(--primary)]" />
                                   <span dir="ltr">{user.phone}</span>
                                   <span className="text-[10px] bg-[var(--primary-soft)] px-1.5 py-0.5 rounded text-[var(--primary)] uppercase">الطالب</span>
                                </div>
                                <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 font-bold">
                                   <UsersIcon className="w-3.5 h-3.5 text-amber-500" />
                                   <span dir="ltr">{user.parent_phone || 'غير مسجل'}</span>
                                   <span className="text-[10px] bg-amber-50 dark:bg-amber-900/30 px-1.5 py-0.5 rounded text-amber-600 uppercase">ولي الأمر</span>
                                </div>
                             </div>
                         </td>
                         <td className="px-6 py-5">
                            <div className="flex flex-col gap-1">
                               <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 px-4 py-1.5 rounded-xl font-black text-xs border border-slate-200 dark:border-slate-700 tracking-wider w-fit">
                                  {user.grade_level || 'غير محدد'}
                               </span>
                               <div className="flex items-center gap-2 text-slate-400 text-[10px] font-bold">
                                  <Calendar className="w-3 h-3" />
                                  انضم {new Date(user.created_at).toLocaleDateString('ar-EG')}
                               </div>
                            </div>
                         </td>
                         <td className="px-6 py-5">
                            {user.approval_status === "pending" && (
                               <span className="inline-flex items-center gap-2 bg-amber-500/10 text-amber-600 text-[10px] font-black px-4 py-2 rounded-full border border-amber-500/20 uppercase tracking-widest animate-pulse">
                                  <Clock className="w-3.5 h-3.5" /> مراجعة عاجلة
                               </span>
                            )}
                            {user.approval_status === "approved" && (
                               <span className="inline-flex items-center gap-2 bg-emerald-500/10 text-emerald-600 text-[10px] font-black px-4 py-2 rounded-full border border-emerald-500/20 uppercase tracking-widest">
                                  <ShieldCheck className="w-3.5 h-3.5" /> حساب نشط
                               </span>
                            )}
                            {user.approval_status === "suspended" && (
                               <span className="inline-flex items-center gap-2 bg-rose-500/10 text-rose-600 text-[10px] font-black px-4 py-2 rounded-full border border-rose-500/20 uppercase tracking-widest">
                                  <ShieldAlert className="w-3.5 h-3.5" /> حساب مجمد
                               </span>
                            )}
                         </td>
                         <td className="px-8 py-5 text-left">
                            <DropdownMenu>
                               <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" className="h-10 w-10 p-0 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                                     <MoreHorizontal className="h-5 w-5 text-slate-500" />
                                  </Button>
                               </DropdownMenuTrigger>
                               <DropdownMenuContent align="start" className="w-56 p-2 rounded-2xl shadow-xl rtl border-slate-200 dark:border-slate-800">
                                  <DropdownMenuLabel className="font-black text-xs uppercase tracking-widest text-slate-400">إجراءات الطالب</DropdownMenuLabel>
                                  <DropdownMenuSeparator />
                                   <DropdownMenuItem onClick={() => setSelectedUser(user)} className="px-4 py-3 rounded-xl gap-3 font-bold cursor-pointer transition-colors hover:bg-slate-100 dark:hover:bg-slate-800">
                                      <Eye className="w-4 h-4 text-[var(--primary)]" /> الكورسات والبيانات
                                   </DropdownMenuItem>
                                   <DropdownMenuItem
                                     onClick={() => {
                                       setSelectedUser(user);
                                       setAssignmentMode("selected_students");
                                       setAssignmentDialogOpen(true);
                                     }}
                                     className="px-4 py-3 rounded-xl gap-3 font-bold cursor-pointer transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                                   >
                                      <BookOpen className="w-4 h-4 text-emerald-600" /> إضافة كورس أو أكثر
                                   </DropdownMenuItem>
                                  {user.approval_status !== 'approved' && (
                                     <DropdownMenuItem onClick={() => handleApprove(user.id)} className="px-4 py-3 rounded-xl gap-3 font-bold text-emerald-600 cursor-pointer hover:bg-emerald-50 dark:hover:bg-emerald-950/30">
                                        <UserCheck className="w-4 h-4" /> تفعيل الحساب
                                     </DropdownMenuItem>
                                  )}
                                  {user.approval_status !== 'suspended' && (
                                     <DropdownMenuItem onClick={() => handleReject(user.id)} className="px-4 py-3 rounded-xl gap-3 font-bold text-rose-600 cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/30">
                                        <UserX className="w-4 h-4" /> تجميد الحساب
                                     </DropdownMenuItem>
                                  )}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => handleDeleteUser(user.id)} className="px-4 py-3 rounded-xl gap-3 font-bold text-rose-700 cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-950/50">
                                     <Trash2 className="w-4 h-4" /> حذف الحساب نهائياً
                                  </DropdownMenuItem>
                               </DropdownMenuContent>
                            </DropdownMenu>
                         </td>
                      </motion.tr>
                   ))}
                </motion.tbody>
             </table>
          </div>
          {users.length >= pageSize && (
             <div className="p-8 flex justify-center border-t border-slate-100 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/30">
               <Button 
                 variant="outline" 
                 onClick={() => setPage(p => p + 1)}
                 className="rounded-2xl px-12 h-14 font-black shadow-lg hover:bg-[var(--primary)] hover:text-white transition-all"
               >
                 عرض المزيد من الطلاب
               </Button>
             </div>
           )}
       </div>

       {/* Identity & Courses Review Dialog */}
       <Dialog open={!!selectedUser} onOpenChange={(open) => !open && setSelectedUser(null)}>
          <DialogContent className="max-w-5xl p-0 overflow-hidden border-none shadow-2xl rounded-[2.5rem] bg-white dark:bg-slate-950 rtl">
             {selectedUser && (
                <div className="flex flex-col max-h-[90vh]">
                    <div className="relative h-2 bg-[var(--primary)]" />
                    
                    <div className="px-8 pt-8 pb-4 flex flex-col md:flex-row md:items-center justify-between gap-6">
                       <div className="space-y-1">
                          <DialogTitle className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">{selectedUser.full_name}</DialogTitle>
                          <div className="flex items-center gap-3">
                             <span className="bg-[var(--primary-soft)] text-[var(--primary)] px-3 py-1 rounded-lg text-xs font-black uppercase tracking-widest">{selectedUser.grade_level}</span>
                             <span className="text-slate-400 font-bold text-xs flex items-center gap-1"><IdCard className="w-3.5 h-3.5" /> مراجعة شاملة</span>
                          </div>
                       </div>
                      <div className="flex items-center gap-2">
                         <Button
                           variant="outline"
                           onClick={() => {
                             setAssignmentMode("selected_students");
                             setAssignmentDialogOpen(true);
                           }}
                           className="rounded-2xl h-12 px-5 font-black"
                         >
                           إضافة كورس
                         </Button>
                         {selectedUser.approval_status === 'pending' && (
                            <div className="flex items-center gap-2">
                               <Button onClick={() => handleApprove(selectedUser.id)} className="bg-emerald-600 hover:bg-emerald-700 font-black px-6 rounded-2xl h-12 shadow-lg shadow-emerald-500/20">تفعيل فوري</Button>
                               <Button onClick={() => handleReject(selectedUser.id)} variant="outline" className="border-rose-200 text-rose-600 hover:bg-rose-50 font-black px-6 rounded-2xl h-12">رفض</Button>
                            </div>
                         )}
                         <Button 
                           variant="outline" 
                           onClick={() => handleDeleteUser(selectedUser.id)} 
                            className="border-rose-100 text-rose-700 hover:bg-rose-50 font-black px-6 rounded-2xl h-12"
                          >
                            <Trash2 className="w-4 h-4 ml-2" />
                            حذف نهائي
                          </Button>
                          <Button variant="ghost" onClick={() => setSelectedUser(null)} className="rounded-2xl h-12 w-12 p-0"><X className="w-6 h-6" /></Button>
                       </div>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar p-8 pt-4 text-right">
                       <div className="grid lg:grid-cols-3 gap-8">
                          {/* Info Sidebar */}
                          <div className="space-y-6">
                             <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 space-y-5">
                               <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                  <Info className="w-3.5 h-3.5" /> بيانات التواصل
                               </h4>
                               <div className="space-y-4">
                                   <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-[var(--primary)] border border-slate-100 dark:border-slate-800 shadow-sm">
                                         <Phone className="w-5 h-5" />
                                      </div>
                                      <div className="text-right">
                                         <p className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">هاتف الطالب</p>
                                         <p className="font-black text-slate-900 dark:text-white" dir="ltr">{selectedUser.phone}</p>
                                      </div>
                                   </div>
                                   <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-amber-500 border border-slate-100 dark:border-slate-800 shadow-sm">
                                         <UsersIcon className="w-5 h-5" />
                                      </div>
                                      <div className="text-right">
                                         <p className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">هاتف ولي الأمر</p>
                                         <p className="font-black text-slate-900 dark:text-white" dir="ltr">{selectedUser.parent_phone || 'غير مسجل'}</p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                       <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-indigo-500 border border-slate-100 dark:border-slate-800 shadow-sm">
                                          <Mail className="w-5 h-5" />
                                       </div>
                                       <div className="overflow-hidden text-right">
                                          <p className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">البريد الإلكتروني</p>
                                          <p className="font-black text-slate-900 dark:text-white truncate">{selectedUser.email || 'بدون إيميل'}</p>
                                       </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                       <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 flex items-center justify-center text-rose-500 border border-slate-100 dark:border-slate-800 shadow-sm">
                                          <MapPin className="w-5 h-5" />
                                       </div>
                                       <div className="overflow-hidden text-right">
                                          <p className="text-[10px] font-black text-slate-400 uppercase leading-none mb-1">الموقع الجغرافي</p>
                                          <p className="font-black text-slate-900 dark:text-white truncate">
                                             {selectedUser.governorate || 'غير محدد'} - {selectedUser.city || 'غير محدد'}
                                          </p>
                                       </div>
                                    </div>
                                 </div>
                              </div>

                             <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 space-y-4 shadow-sm group mb-6">
                               <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                  <Wallet className="w-3.5 h-3.5" /> محفظة الطالب
                               </h4>
                               <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 text-center">
                                  <p className="text-[9px] font-black text-slate-400 uppercase mb-1">الرصيد الحالي</p>
                                  <div className="flex items-center justify-center gap-2">
                                     <span className="text-2xl font-black text-emerald-600 tabular-nums">{selectedUser.wallet_balance?.toFixed(2) || "0.00"}</span>
                                     <span className="text-xs font-bold text-slate-400">ج.م</span>
                                  </div>
                               </div>
                               
                               <div className="space-y-3">
                                  <Input 
                                    type="number" 
                                    placeholder="أدخل المبلغ (مثلاً 500)" 
                                    value={walletAmount}
                                    onChange={(e) => setWalletAmount(e.target.value)}
                                    className="h-12 rounded-xl bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-center font-bold"
                                  />
                                  <div className="grid grid-cols-2 gap-2">
                                     <Button 
                                       onClick={() => handleUpdateWallet(selectedUser.id, selectedUser.wallet_balance, parseFloat(walletAmount))}
                                       disabled={isUpdatingWallet}
                                       className="bg-emerald-600 hover:bg-emerald-700 h-10 rounded-xl font-black text-[11px] gap-2"
                                     >
                                        <Plus className="w-3.5 h-3.5" /> إضافة رصيد
                                     </Button>
                                     <Button 
                                       onClick={() => handleUpdateWallet(selectedUser.id, selectedUser.wallet_balance, -parseFloat(walletAmount))}
                                       disabled={isUpdatingWallet}
                                       variant="outline"
                                       className="border-rose-100 dark:border-rose-900/30 text-rose-600 h-10 rounded-xl font-black text-[11px] gap-2"
                                     >
                                        <Minus className="w-3.5 h-3.5" /> خصم رصيد
                                     </Button>
                                  </div>
                               </div>
                            </div>

                            <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 space-y-4">
                               <div className="flex items-center justify-between">
                                 <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                    <BookOpen className="w-3.5 h-3.5" /> وثيقة الهوية
                                 </h4>
                                 {selectedUser.id_document_url && (
                                   <a 
                                     href={selectedUser.id_document_url} 
                                     target="_blank" 
                                     rel="noopener noreferrer"
                                     className="text-[10px] font-black text-[var(--primary)] hover:underline flex items-center gap-1"
                                   >
                                     <ExternalLink className="w-3 h-3" /> فتح الوثيقة
                                   </a>
                                 )}
                               </div>
                               <div className="relative group rounded-2xl overflow-hidden border-2 border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 aspect-[4/3] flex items-center justify-center shadow-inner">
                                  {selectedUser.id_document_url ? (
                                     selectedUser.id_document_url.toLowerCase().endsWith('.pdf') ? (
                                       <div className="flex flex-col items-center gap-4 text-slate-400">
                                         <FileText className="w-16 h-16 text-rose-500" />
                                         <span className="text-xs font-black">ملف PDF - اضغط للفتح</span>
                                         <Button asChild variant="outline" size="sm" className="rounded-xl font-black">
                                           <a href={selectedUser.id_document_url} target="_blank" rel="noopener noreferrer">عرض الملف</a>
                                         </Button>
                                       </div>
                                     ) : (
                                       /* eslint-disable-next-line @next/next/no-img-element */
                                       <Image 
                                         src={selectedUser.id_document_url} 
                                         alt="وثيقة الهوية" 
                                         width={800}
                                         height={600}
                                         className="max-w-full max-h-full object-contain group-hover:scale-110 transition-transform duration-500" 
                                         onError={(e) => {
                                           // Fallback for next/image if needed, or handle via state
                                         }}
                                       />
                                     )
                                  ) : (
                                     <div className="text-slate-300 flex flex-col items-center gap-2">
                                        <AlertCircle className="w-8 h-8" />
                                        <span className="text-[10px] font-black uppercase">لا توجد وثيقة</span>
                                     </div>
                                  )}
                               </div>
                            </div>
                         </div>

                         {/* Courses Section */}
                         <div className="lg:col-span-2 space-y-8">
                            <div className="space-y-6">
                               <div className="flex items-center justify-between">
                                  <h4 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-3">
                                     <GraduationCap className="w-6 h-6 text-[var(--primary)]" />
                                     الكورسات المشترك بها
                                     <span className="bg-[var(--primary)] text-[var(--primary-foreground)] text-[10px] px-2 py-0.5 rounded-full font-black">{userEnrollments.length}</span>
                                  </h4>
                                  <div className="flex items-center gap-2">
                                    <Button variant="ghost" size="sm" className="text-slate-400 gap-2 font-bold" onClick={() => fetchUserEnrollments(selectedUser.id)}>
                                       <History className={cn("w-4 h-4", enrollmentsLoading && "animate-spin")} />
                                       تحديث
                                    </Button>
                                  </div>
                               </div>

                               <div className="grid sm:grid-cols-2 gap-4">
                                  {enrollmentsLoading ? (
                                     [1, 2].map(i => (
                                        <div key={i} className="h-28 bg-slate-100 dark:bg-slate-800 rounded-3xl animate-pulse" />
                                     ))
                                  ) : userEnrollments.length > 0 ? (
                                     userEnrollments.map((enr) => (
                                        <motion.div 
                                           key={enr.id}
                                           initial={{ opacity: 0, scale: 0.95 }}
                                           animate={{ opacity: 1, scale: 1 }}
                                           className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4 group"
                                        >
                                           <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-50 dark:border-slate-800">
                                              {enr.courses?.thumbnail_url ? (
                                                 /* eslint-disable-next-line @next/next/no-img-element */
                                                 <Image src={enr.courses.thumbnail_url} alt="Course" width={64} height={64} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                                              ) : (
                                                 <div className="w-full h-full flex items-center justify-center text-slate-300"><BookOpen className="w-6 h-6" /></div>
                                              )}
                                           </div>
                                           <div className="flex-1 min-w-0 text-right">
                                              <h5 className="font-black text-slate-900 dark:text-white text-sm truncate uppercase tracking-tight leading-tight">
                                                 {enr.courses?.title || 'كورس غير معروف'}
                                              </h5>
                                              <div className="flex items-center gap-2 mt-1">
                                                 <span className="text-[10px] font-black text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-lg uppercase">نشط</span>
                                                 <span className="text-[10px] font-bold text-slate-400 capitalize">{new Date(enr.enrolled_at).toLocaleDateString('ar-EG')}</span>
                                              </div>
                                           </div>
                                           <Button
                                              type="button"
                                              variant="outline"
                                              size="icon"
                                              onClick={() => handleRemoveEnrollment(enr.id)}
                                              disabled={removingEnrollmentId === enr.id}
                                              className="rounded-2xl border-rose-100 text-rose-600 hover:bg-rose-50 dark:border-rose-900/30 dark:text-rose-400 dark:hover:bg-rose-950/20 shrink-0"
                                           >
                                              <Trash2 className={cn("w-4 h-4", removingEnrollmentId === enr.id && "animate-pulse")} />
                                           </Button>
                                        </motion.div>
                                     ))
                                  ) : (
                                     <div className="col-span-2 py-12 flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-900/30 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800">
                                        <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-300">
                                           <BookOpen className="w-6 h-6" />
                                        </div>
                                        <div className="text-center">
                                           <p className="font-black text-slate-500 uppercase tracking-widest text-xs">لا يوجد اشتراكات نشطة</p>
                                           <p className="text-[10px] text-slate-400 font-bold mt-1">هذا الطالب لم يقم بالتسجيل في أي كورس بعد.</p>
                                        </div>
                                     </div>
                                  )}
                               </div>
                            </div>

                            {/* Devices Section */}
                            <div className="pt-8 border-t border-slate-100 dark:border-slate-800 space-y-6">
                               <div className="flex items-center justify-between">
                                  <h4 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-3">
                                     <Smartphone className="w-6 h-6 text-emerald-600" />
                                     الأجهزة المتصلة
                                     <span className="bg-emerald-600 text-white text-[10px] px-2 py-0.5 rounded-full font-black">{userDevices.length}</span>
                                  </h4>
                                  <Button variant="ghost" size="sm" className="text-slate-400 gap-2 font-bold" onClick={() => fetchUserDevices(selectedUser.id)}>
                                     <History className={cn("w-4 h-4", devicesLoading && "animate-spin")} />
                                     تحديث الأجهزة
                                  </Button>
                               </div>

                               <div className="grid sm:grid-cols-2 gap-4">
                                  {devicesLoading ? (
                                     [1, 2].map(i => (
                                        <div key={i} className="h-24 bg-slate-100 dark:bg-slate-800 rounded-3xl animate-pulse" />
                                     ))
                                  ) : userDevices.length > 0 ? (
                                     userDevices.map((device) => (
                                        <motion.div 
                                           key={device.id}
                                           initial={{ opacity: 0, scale: 0.95 }}
                                           animate={{ opacity: 1, scale: 1 }}
                                           className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center gap-4 group"
                                        >
                                           <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0 border border-slate-100 dark:border-slate-800">
                                              {device.device_name?.toLowerCase().includes('windows') || device.device_name?.toLowerCase().includes('mac') ? (
                                                 <Monitor className="w-6 h-6" />
                                              ) : (
                                                 <Smartphone className="w-6 h-6" />
                                              )}
                                           </div>
                                           <div className="flex-1 min-w-0 text-right">
                                              <h5 className="font-black text-slate-900 dark:text-white text-sm truncate uppercase tracking-tight leading-tight">
                                                 {device.device_name}
                                              </h5>
                                              <div className="flex items-center gap-2 mt-1">
                                                 <span className="text-[10px] font-bold text-slate-400">آخر ظهور: {new Date(device.last_seen).toLocaleString('ar-EG', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}</span>
                                              </div>
                                           </div>
                                           <Button
                                              type="button"
                                              variant="outline"
                                              size="icon"
                                              onClick={() => handleRemoveDevice(device.id)}
                                              disabled={removingDeviceId === device.id}
                                              className="rounded-2xl border-rose-100 text-rose-600 hover:bg-rose-50 dark:border-rose-900/30 dark:text-rose-400 dark:hover:bg-rose-950/20 shrink-0"
                                           >
                                              <Trash2 className={cn("w-4 h-4", removingDeviceId === device.id && "animate-pulse")} />
                                           </Button>
                                        </motion.div>
                                     ))
                                  ) : (
                                     <div className="col-span-2 py-8 flex flex-col items-center justify-center gap-3 bg-slate-50 dark:bg-slate-900/30 rounded-[2.5rem] border-2 border-dashed border-slate-200 dark:border-slate-800">
                                        <Smartphone className="w-6 h-6 text-slate-300" />
                                        <p className="font-black text-slate-400 uppercase tracking-widest text-[10px]">لا توجد أجهزة مسجلة</p>
                                     </div>
                                  )}
                               </div>
                            </div>
                         </div>
                      </div>
                   </div>
                </div>
             )}
          </DialogContent>
       </Dialog>
       <CourseAssignmentDialog
         open={assignmentDialogOpen}
         onOpenChange={setAssignmentDialogOpen}
         courses={courses}
         students={users.map((user) => ({ id: user.id, full_name: user.full_name, phone: user.phone }))}
         defaultStudentIds={selectedUser ? [selectedUser.id] : []}
         defaultMode={assignmentMode}
         onAssigned={() => {
           fetchUsers();
           if (selectedUser) {
             fetchUserEnrollments(selectedUser.id);
           }
         }}
       />
    </div>
  );
}
