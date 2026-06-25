import { AdminLoginForm } from "@/components/auth/AdminLoginForm";
import { ShieldCheck, Lock } from "lucide-react";
import Link from "next/link";

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans rtl items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 p-8 sm:p-10 rounded-[2.5rem] shadow-2xl dark:shadow-none border border-slate-100 dark:border-slate-800 relative overflow-hidden">
         {/* Background Decor */}
         <div className="absolute top-0 right-0 w-full h-1/2 bg-gradient-to-br from-rose-500/10 to-transparent -z-10" />
         
         <div className="flex flex-col items-center justify-center gap-4 mb-8">
            <div className="w-16 h-16 bg-rose-500 rounded-2xl flex items-center justify-center shadow-lg shadow-rose-500/30">
               <ShieldCheck className="w-8 h-8 text-white" />
            </div>
            <div className="text-center">
               <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter">بوابة الإدارة</h1>
               <p className="text-xs font-bold text-slate-500 mt-1">يقتصر الدخول على الإدارة فقط</p>
            </div>
         </div>

         <AdminLoginForm />
      </div>
    </div>
  );
}
