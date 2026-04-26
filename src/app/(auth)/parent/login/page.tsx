import { ParentLoginForm } from "@/components/auth/ParentLoginForm";
import { Sparkles, Star, GraduationCap } from "lucide-react";
import Link from "next/link";

export default function ParentLoginPage() {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans rtl">
      
      {/* Visual / Brand Side */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-slate-950 overflow-hidden text-white flex-col justify-between p-16">
          {/* Background Decor */}
          <div className="absolute inset-0 z-0">
             <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] rounded-full bg-amber-600/20 blur-[120px] mix-blend-screen animate-pulse duration-1000"></div>
             <div className="absolute bottom-[-10%] left-[-10%] w-[700px] h-[700px] rounded-full bg-amber-600/10 blur-[150px] mix-blend-screen animate-pulse duration-1000" style={{ animationDelay: '2s' }}></div>
             <div className="absolute inset-0 bg-[url('https://api.abdelrahman.website/cdn/grid.svg')] opacity-10"></div>
          </div>

          <div className="relative z-10 flex items-center gap-4 group">
             <div className="w-14 h-14 bg-amber-600 rounded-2xl flex items-center justify-center shadow-2xl group-hover:rotate-12 transition-transform duration-500">
                <Sparkles className="w-7 h-7 text-white" />
             </div>
             <div className="flex flex-col">
                <span className="text-2xl font-black tracking-tighter leading-none"><Link href="/">مانسا للتعليم</Link></span>
                <span className="text-[10px] font-black text-amber-500 opacity-80 uppercase tracking-[0.2em] mt-1">بوابة أولياء الأمور</span>
             </div>
          </div>

          <div className="relative z-10 max-w-xl text-right">
             <h1 className="text-6xl font-black leading-tight mb-8 tracking-tighter">
                بوابة ولي الأمر <br/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-500 to-amber-300 opacity-90">شريك النجاح!</span>
             </h1>
             <p className="text-xl text-slate-400 font-medium leading-relaxed">
                أنتم شركاء النجاح. سجلوا دخولكم الآن لمتابعة مستوى تطور أبنائكم، حضورهم، والعمليات المالية بكل سهولة وشفافية.
             </p>
             
             <div className="mt-16 space-y-6">
                <div className="flex items-center gap-5 bg-white/5 backdrop-blur-3xl border border-white/10 p-6 rounded-3xl w-max hover:bg-white/10 transition-all group mr-auto">
                   <div className="bg-amber-100 text-amber-600 p-3 rounded-2xl group-hover:scale-110 transition-transform"><Star className="w-7 h-7 fill-amber-600"/></div>
                   <div className="text-right">
                      <p className="font-black text-xl">متابعة دقيقة</p>
                      <p className="text-slate-500 text-sm font-bold uppercase tracking-wider">نشاط الطالب اليومي</p>
                   </div>
                </div>
                <div className="flex items-center gap-5 bg-white/5 backdrop-blur-3xl border border-white/10 p-6 rounded-3xl w-max hover:bg-white/10 transition-all group mr-auto">
                   <div className="bg-amber-100 text-amber-600 p-3 rounded-2xl group-hover:scale-110 transition-transform"><GraduationCap className="w-7 h-7"/></div>
                   <div className="text-right">
                      <p className="font-black text-xl">تطور مستمر</p>
                      <p className="text-slate-500 text-sm font-bold uppercase tracking-wider">تقارير التقدم الدراسي</p>
                   </div>
                </div>
             </div>
          </div>

          <div className="relative z-10 text-slate-500 text-xs font-black uppercase tracking-[0.3em] text-right">
             © {new Date().getFullYear()} Manasa Educational Platform
          </div>
      </div>

      {/* Form Side */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 sm:p-16 relative overflow-hidden bg-white dark:bg-slate-900 border-r border-slate-100 dark:border-slate-800">
         {/* Mobile Header Background */}
         <div className="absolute top-0 inset-x-0 h-80 bg-slate-950 lg:hidden -z-10">
            <div className="absolute inset-0 bg-[url('https://api.abdelrahman.website/cdn/grid.svg')] opacity-10"></div>
         </div>

         {/* Form Container */}
         <div className="w-full max-w-lg bg-white dark:bg-slate-900 p-10 sm:p-14 rounded-[3rem] shadow-2xl dark:shadow-none border border-slate-100 dark:border-slate-800 z-10">
            {/* Mobile Logo */}
            <div className="flex lg:hidden flex-col items-center justify-center gap-4 mb-12">
               <div className="w-16 h-16 bg-amber-600 rounded-3xl flex items-center justify-center shadow-2xl">
                  <Sparkles className="w-8 h-8 text-white" />
               </div>
               <div className="text-center">
                  <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter uppercase"><Link href="/">مانسا</Link></h2>
                  <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mt-1">Parent Portal</p>
               </div>
            </div>

            <ParentLoginForm />
         </div>
      </div>

    </div>
  );
}
