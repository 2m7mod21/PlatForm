"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "sonner";
import { 
  ShieldCheck, 
  Users, 
  Plus, 
  MoreHorizontal, 
  ShieldAlert, 
  Mail, 
  Phone, 
  Trash2, 
  Edit
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { Label } from "@/components/ui/label";
import { createAdminAccount, updateAdminAccount } from "@/app/actions/admin";

type AdminProfile = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: string;
  permissions: string[] | null;
  created_at: string;
};

const PERMISSIONS = [
  { id: "manage_students", label: "إدارة المستخدمين" },
  { id: "manage_payments", label: "المدفوعات والاشتراكات" },
  { id: "manage_courses", label: "الكورسات والاختبارات" },
  { id: "manage_library", label: "المكتبة والكتب" },
  { id: "view_reports", label: "التقارير والإحصائيات" },
  { id: "manage_notifications", label: "الإعلانات والإشعارات" },
  { id: "manage_settings", label: "إعدادات المنصة" },
  { id: "manage_support", label: "مركز الدعم الفني" },
  { id: "manage_admins", label: "إدارة المسؤولين (سوبر أدمن)" },
];

const PREDEFINED_ROLES = [
  { id: "support", label: "دعم فني", permissions: ["manage_support"] },
  { id: "finance", label: "مدير مالي", permissions: ["manage_payments", "view_reports"] },
  { id: "content", label: "إدارة محتوى", permissions: ["manage_courses", "manage_library"] },
  { id: "super_admin", label: "مدير عام", permissions: PERMISSIONS.map(p => p.id) },
];

export default function AdminsManagementPage() {
  const supabase = createClient();
  const [admins, setAdmins] = useState<AdminProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  
  // Dialog state
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    id: "",
    fullName: "",
    email: "",
    password: "",
    phone: "",
    permissions: [] as string[]
  });

  useEffect(() => {
    const checkAccessAndFetch = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
        
      if (profile?.role === 'super_admin') {
        setIsSuperAdmin(true);
        fetchAdmins();
      } else {
        setIsLoading(false);
      }
    };
    checkAccessAndFetch();
  }, [supabase]);

  const fetchAdmins = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, role, permissions, created_at')
      .in('role', ['admin', 'super_admin'])
      .order('created_at', { ascending: false });
      
    if (!error && data) {
      setAdmins(data);
    }
    setIsLoading(false);
  };

  const handleOpenCreate = () => {
    setIsEditing(false);
    setFormData({ id: "", fullName: "", email: "", password: "", phone: "", permissions: [] });
    setIsDialogOpen(true);
  };

  const handleOpenEdit = (admin: AdminProfile) => {
    setIsEditing(true);
    setFormData({
      id: admin.id,
      fullName: admin.full_name,
      email: admin.email || "",
      password: "", // Leave blank so it doesn't update unless typed
      phone: admin.phone?.replace("+2", "") || "",
      permissions: admin.role === 'super_admin' ? PERMISSIONS.map(p => p.id) : (admin.permissions || [])
    });
    setIsDialogOpen(true);
  };

  const handleSaveAdmin = async () => {
    if (!formData.email || !formData.fullName) {
      toast.error("يرجى تعبئة الحقول الأساسية");
      return;
    }
    
    if (!isEditing && !formData.password) {
      toast.error("يرجى إدخال كلمة المرور");
      return;
    }

    setIsSubmitting(true);
    try {
      const formattedPhone = formData.phone ? (formData.phone.startsWith("+") ? formData.phone : `+2${formData.phone}`) : "";
      
      const role = formData.permissions.includes("manage_admins") ? "super_admin" : "admin";
      
      let res;
      if (isEditing) {
        res = await updateAdminAccount({
          id: formData.id,
          email: formData.email,
          password: formData.password,
          fullName: formData.fullName,
          phone: formattedPhone,
          permissions: formData.permissions,
          role
        });
      } else {
        res = await createAdminAccount({
          email: formData.email,
          password: formData.password,
          fullName: formData.fullName,
          phone: formattedPhone,
          permissions: formData.permissions,
          role
        });
      }

      if (!res.success) {
        throw new Error(res.error);
      }

      toast.success(isEditing ? "تم تحديث بيانات المسؤول بنجاح" : "تم إنشاء حساب المسؤول بنجاح");
      setIsDialogOpen(false);
      setFormData({ id: "", fullName: "", email: "", password: "", phone: "", permissions: [] });
      fetchAdmins();
    } catch (err: any) {
      toast.error(err.message || "حدث خطأ أثناء حفظ البيانات");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAdmin = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا المسؤول؟")) return;
    
    // Deleting admin requires deleting from auth.users which needs service_role, 
    // or we can just suspend them by changing role to 'student' and suspended status
    const { error } = await supabase
      .from('profiles')
      .update({ role: 'student', approval_status: 'suspended' })
      .eq('id', id);
      
    if (error) {
      toast.error("حدث خطأ أثناء إزالة المسؤول");
    } else {
      toast.success("تم إزالة صلاحيات المسؤول بنجاح");
      fetchAdmins();
    }
  };

  if (!isLoading && !isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <ShieldAlert className="w-16 h-16 text-rose-500 mb-4" />
        <h1 className="text-2xl font-black text-slate-900 dark:text-white mb-2">غير مصرح لك بالوصول</h1>
        <p className="text-slate-500">هذه الصفحة مخصصة للمدير العام (Super Admin) فقط.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500 rtl">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-rose-500 w-2 h-8 rounded-full" />
            <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">إدارة المسؤولين</h1>
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">تحكم في صلاحيات فريق العمل وإضافة مسؤولين جدد.</p>
        </div>
        
        <Button
          onClick={handleOpenCreate}
          className="h-14 rounded-2xl px-6 font-black gap-2 shadow-lg bg-rose-600 hover:bg-rose-700 text-white"
        >
          <Plus className="w-4 h-4" />
          إضافة مسؤول جديد
        </Button>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden relative">
        <div className="overflow-x-auto no-scrollbar">
          <table className="w-full text-sm text-right">
            <thead className="bg-slate-50/50 dark:bg-slate-800/50 text-slate-400 border-b border-slate-100 dark:border-slate-800">
              <tr>
                <th className="px-8 py-6 font-black uppercase text-[10px]">المسؤول</th>
                <th className="px-6 py-6 font-black uppercase text-[10px]">الرتبة</th>
                <th className="px-6 py-6 font-black uppercase text-[10px]">الصلاحيات</th>
                <th className="px-8 py-6 font-black uppercase text-[10px] text-left">أدوات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {admins.map((admin) => (
                <tr key={admin.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center text-rose-600">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-black text-slate-900 dark:text-white mb-1">
                          {admin.full_name}
                        </div>
                        <div className="text-xs text-slate-500 flex flex-col gap-1">
                          <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {admin.email}</span>
                          {admin.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {admin.phone}</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    {admin.role === 'super_admin' ? (
                      <span className="bg-rose-100 text-rose-600 px-3 py-1 rounded-lg text-xs font-black uppercase">مدير عام</span>
                    ) : (
                      <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-lg text-xs font-black uppercase">مسؤول مساعد</span>
                    )}
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex flex-wrap gap-1 max-w-[250px]">
                      {admin.role === 'super_admin' ? (
                        <span className="text-xs text-slate-500 font-bold">صلاحيات كاملة</span>
                      ) : (
                        admin.permissions?.map(p => (
                          <span key={p} className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded text-[10px] font-bold">
                            {PERMISSIONS.find(perm => perm.id === p)?.label || p}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-8 py-5 text-left">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0 rounded-lg">
                          <MoreHorizontal className="h-4 w-4 text-slate-500" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="rtl">
                        <DropdownMenuItem onClick={() => handleOpenEdit(admin)} className="font-bold gap-2 cursor-pointer">
                          <Edit className="w-4 h-4 text-blue-500" /> تعديل البيانات
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => handleDeleteAdmin(admin.id)} className="text-rose-600 font-bold gap-2 cursor-pointer">
                          <Trash2 className="w-4 h-4" /> إزالة الصلاحيات
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden border-none shadow-2xl rounded-[2.5rem] bg-white dark:bg-slate-950 rtl">
          <div className="relative h-2 bg-rose-500" />
          <div className="p-8">
            <DialogTitle className="text-2xl font-black text-slate-900 dark:text-white mb-6">
              {isEditing ? "تعديل بيانات المسؤول" : "إضافة مسؤول جديد"}
            </DialogTitle>
            
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>الاسم الكامل</Label>
                  <Input 
                    value={formData.fullName} 
                    onChange={e => setFormData({...formData, fullName: e.target.value})} 
                    placeholder="مثال: مسعود محمود"
                    className="h-12 rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label>رقم الهاتف</Label>
                  <Input 
                    value={formData.phone} 
                    onChange={e => setFormData({...formData, phone: e.target.value})} 
                    placeholder="01XXXXXXXXX"
                    dir="ltr"
                    className="h-12 rounded-xl text-right"
                  />
                </div>
                <div className="space-y-2">
                  <Label>البريد الإلكتروني</Label>
                  <Input 
                    type="email"
                    value={formData.email} 
                    onChange={e => setFormData({...formData, email: e.target.value})} 
                    placeholder="admin@example.com"
                    dir="ltr"
                    className="h-12 rounded-xl text-right"
                  />
                </div>
                <div className="space-y-2">
                  <Label>{isEditing ? "كلمة المرور الجديدة (اختياري)" : "كلمة المرور المؤقتة"}</Label>
                  <Input 
                    type="password"
                    value={formData.password} 
                    onChange={e => setFormData({...formData, password: e.target.value})} 
                    placeholder="••••••••"
                    dir="ltr"
                    className="h-12 rounded-xl text-right"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <Label className="text-lg font-black text-slate-900 dark:text-white">قوالب الصلاحيات</Label>
                <div className="flex flex-wrap gap-2">
                  {PREDEFINED_ROLES.map(role => (
                    <Button 
                      key={role.id} 
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-xl border-slate-200"
                      onClick={() => setFormData({...formData, permissions: role.permissions})}
                    >
                      {role.label}
                    </Button>
                  ))}
                  <Button 
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-slate-200 text-slate-500"
                    onClick={() => setFormData({...formData, permissions: []})}
                  >
                    مسح الكل
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <Label className="text-lg font-black text-slate-900 dark:text-white">الصلاحيات المخصصة</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PERMISSIONS.map(perm => (
                    <div key={perm.id} className="flex items-center space-x-2 space-x-reverse">
                      <input
                        type="checkbox"
                        id={perm.id} 
                        checked={formData.permissions.includes(perm.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({...formData, permissions: [...formData.permissions, perm.id]});
                          } else {
                            setFormData({...formData, permissions: formData.permissions.filter(p => p !== perm.id)});
                          }
                        }}
                        className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                      />
                      <Label htmlFor={perm.id} className="text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer">{perm.label}</Label>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-4 pt-4 mt-6 border-t border-slate-100 dark:border-slate-800">
                <Button variant="outline" onClick={() => setIsDialogOpen(false)} className="w-1/3 h-12 rounded-xl">إلغاء</Button>
                <Button onClick={handleSaveAdmin} disabled={isSubmitting} className="flex-1 h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black">
                  {isSubmitting ? "جاري الحفظ..." : (isEditing ? "حفظ التعديلات" : "حفظ وإنشاء المسؤول")}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
