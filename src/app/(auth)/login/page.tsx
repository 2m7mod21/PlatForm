import { LoginForm } from "@/components/auth/LoginForm";
import { BookOpen, GraduationCap, Sparkles, Star } from "lucide-react";
import Link from "next/link";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950 font-sans rtl">
      
      {/* Visual / Brand Side */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-slate-950 overflow-hidden text-white flex-col justify-between p-16">
         {/* Background Decor */}
         <div className="absolute inset-0 z-0">
            <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] rounded-full bg-[var(--primary)]/20 blur-[120px] mix-blend-screen animate-pulse duration-1000"></div>
            <div className="absolute bottom-[-10%] left-[-10%] w-[700px] h-[700px] rounded-full bg-[var(--primary)]/10 blur-[150px] mix-blend-screen animate-pulse duration-1000" style={{ animationDelay: '2s' }}></div>
            <div className="absolute inset-0 bg-[url('https://api.abdelrahman.website/cdn/grid.svg')] opacity-10"></div>
         </div>

         <div className="relative z-10 flex items-center gap-4 group">
            <div className="w-14 h-14 bg-[var(--primary)] rounded-2xl flex items-center justify-center shadow-2xl shadow-[var(--primary-glow)] group-hover:rotate-12 transition-transform duration-500">
               <Sparkles className="w-7 h-7 text-[var(--primary-foreground)]" />
            </div>
            <div className="flex flex-col">
               <span className="text-2xl font-black tracking-tighter leading-none"><Link href="/">مستر أحمد سماره</Link></span>
               <span className="text-[10px] font-black text-[var(--primary)] opacity-80 uppercase tracking-[0.2em] mt-1">English Academy</span>
            </div>
         </div>

         <div className="relative z-10 max-w-xl">
            <h1 className="text-6xl font-black leading-tight mb-8 tracking-tighter">
               أهلاً بك في <br/>
               <span className="text-transparent bg-clip-text bg-gradient-to-r from-[var(--primary)] to-[var(--primary-soft)] opacity-90">عالم التميز!</span>
            </h1>
            <p className="text-xl text-slate-400 font-medium leading-relaxed">
               سجل دخولك الآن لمتابعة محاضراتك مع مستر أحمد سماره والوصول لأقوى المحتويات التعليمية في اللغة الإنجليزية.
            </p>
            
            <div className="mt-16 space-y-6">
               <div className="flex items-center gap-5 bg-white/5 backdrop-blur-3xl border border-white/10 p-6 rounded-3xl w-max hover:bg-white/10 transition-all group">
                  <div className="bg-[var(--primary-soft)] text-[var(--primary)] p-3 rounded-2xl group-hover:scale-110 transition-transform"><Star className="w-7 h-7 fill-[var(--primary)]"/></div>
                  <div>
                     <p className="font-black text-xl">نظام تعليمي متكامل</p>
                     <p className="text-slate-500 text-sm font-bold uppercase tracking-wider">شرح، متابعة، تقييم</p>
                  </div>
               </div>
               <div className="flex items-center gap-5 bg-white/5 backdrop-blur-3xl border border-white/10 p-6 rounded-3xl w-max hover:bg-white/10 transition-all group">
                  <div className="bg-[var(--primary-soft)] text-[var(--primary)] p-3 rounded-2xl group-hover:scale-110 transition-transform"><GraduationCap className="w-7 h-7"/></div>
                  <div>
                     <p className="font-black text-xl">طريقك للدرجة النهائية</p>
                     <p className="text-slate-500 text-sm font-bold uppercase tracking-wider">بأحدث طرق التعلم العالمية</p>
                  </div>
               </div>
            </div>
         </div>

         <div className="relative z-10 text-slate-500 text-xs font-black uppercase tracking-[0.3em]">
            © {new Date().getFullYear()} Ahmed Samara Academy
         </div>
      </div>

      {/* Form Side */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 sm:p-16 relative overflow-hidden bg-white dark:bg-slate-900">
         {/* Mobile Header Background */}
         <div className="absolute top-0 inset-x-0 h-80 bg-slate-950 lg:hidden -z-10">
            <div className="absolute inset-0 bg-[url('https://api.abdelrahman.website/cdn/grid.svg')] opacity-10"></div>
         </div>

         {/* Form Container */}
         <div className="w-full max-w-lg bg-white dark:bg-slate-900 p-10 sm:p-14 rounded-[3rem] shadow-2xl dark:shadow-none border border-slate-100 dark:border-slate-800 z-10">
            {/* Mobile Logo */}
            <div className="flex lg:hidden flex-col items-center justify-center gap-4 mb-12">
               <div className="w-16 h-16 bg-[var(--primary)] rounded-3xl flex items-center justify-center shadow-2xl shadow-[var(--primary-glow)]">
                  <Sparkles className="w-8 h-8 text-[var(--primary-foreground)]" />
               </div>
               <div className="text-center">
                  <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter uppercase"><Link href="/">أحمد سماره</Link></h2>
                  <p className="text-[10px] font-black text-[var(--primary)] uppercase tracking-widest mt-1">English Academy</p>
               </div>
            </div>

            <LoginForm />
         </div>
      </div>

    </div>
  );
}
