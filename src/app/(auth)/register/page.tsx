import { RegisterForm } from "@/components/auth/RegisterForm";
import { Sparkles, Map, PhoneCall, Star, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen bg-white dark:bg-slate-950 font-sans rtl">
      
      {/* Form Side */}
      <div className="w-full lg:w-1/2 flex flex-col p-8 sm:p-16 relative overflow-y-auto z-10 bg-white dark:bg-slate-900 shadow-2xl lg:shadow-none">
         {/* Mobile Logo */}
         <div className="flex lg:hidden flex-col items-center justify-center gap-4 mb-12 shrink-0">
            <div className="w-16 h-16 bg-[var(--primary)] rounded-3xl flex items-center justify-center shadow-2xl shadow-[var(--primary-glow)]">
               <Sparkles className="w-8 h-8 text-[var(--primary-foreground)]" />
            </div>
            <div className="text-center">
               <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter uppercase"><Link href="/">أحمد سامي</Link></h2>
               <p className="text-[10px] font-black text-[var(--primary)] uppercase tracking-widest mt-1">English Academy</p>
            </div>
         </div>
         
         <div className="flex-1 flex items-center justify-center py-10">
            <div className="w-full max-w-lg">
               <div className="mb-10 text-center lg:text-right">
                  <h1 className="text-4xl font-black text-slate-900 dark:text-white tracking-tighter mb-3">ابدأ رحلتك اليوم 🚀</h1>
                  <p className="text-slate-500 font-bold">انضم لآلاف المتفوقين مع مستر أحمد سامي في دقائق معدودة.</p>
               </div>
               <RegisterForm />
            </div>
         </div>
      </div>

      {/* Visual / Brand Side */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-slate-950 overflow-hidden text-white flex-col justify-between p-16 sticky top-0 h-screen">
         {/* Background Decor */}
         <div className="absolute inset-0 z-0">
            <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] rounded-full bg-[var(--primary)]/20 blur-[120px] mix-blend-screen animate-pulse duration-1000"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[700px] h-[700px] rounded-full bg-[var(--primary)]/10 blur-[150px] mix-blend-screen animate-pulse duration-1000" style={{ animationDelay: '2s' }}></div>
            <div className="absolute inset-0 bg-[url('https://api.abdelrahman.website/cdn/grid.svg')] opacity-10"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent"></div>
         </div>

         <div className="relative z-10 flex items-center gap-4 self-end group">
            <div className="flex flex-col text-right">
               <span className="text-2xl font-black tracking-tighter leading-none"><Link href="/">مستر أحمد سامي</Link></span>
               <span className="text-[10px] font-black text-[var(--primary)] opacity-80 uppercase tracking-[0.2em] mt-1">English Academy</span>
            </div>
            <div className="w-14 h-14 bg-[var(--primary)] rounded-2xl flex items-center justify-center shadow-2xl shadow-[var(--primary-glow)] group-hover:rotate-12 transition-transform duration-500">
               <Sparkles className="w-7 h-7 text-[var(--primary-foreground)]" />
            </div>
         </div>

         <div className="relative z-10 max-w-xl self-end text-right">
            <h1 className="text-6xl font-black leading-tight mb-8 tracking-tighter">
               طريقك نحو <br/>
               <span className="text-transparent bg-clip-text bg-gradient-to-l from-[var(--primary)] to-[var(--primary-soft)] opacity-90">الدرجة النهائية</span>
            </h1>
            <p className="text-xl text-slate-400 font-medium leading-relaxed mb-16">
               في أكاديمية مستر أحمد سامي، نحن لا ندرس الإنجليزية فقط، نحن نصنع مستقبلاً يليق بطموحاتك.
            </p>
            
            <div className="grid gap-8">
               <div className="flex items-start justify-end gap-6 bg-white/5 backdrop-blur-3xl border border-white/10 p-6 rounded-[2rem] hover:bg-white/10 transition-all group">
                   <div className="text-right">
                      <p className="font-black text-xl text-white mb-1">متابعة شاملة ومكثفة</p>
                      <p className="text-slate-500 text-sm font-bold uppercase tracking-wider">تقارير دورية تضمن لك البقاء في القمة</p>
                   </div>
                   <div className="bg-[var(--primary-soft)] text-[var(--primary)] p-4 rounded-2xl shrink-0 group-hover:rotate-12 transition-transform shadow-lg shadow-[var(--primary-glow)]"><CheckCircle2 className="w-7 h-7"/></div>
                </div>

               <div className="flex items-start justify-end gap-6 bg-white/5 backdrop-blur-3xl border border-white/10 p-6 rounded-[2rem] hover:bg-white/10 transition-all group">
                   <div className="text-right">
                      <p className="font-black text-xl text-white mb-1">دعم فني على مدار الساعة</p>
                      <p className="text-slate-500 text-sm font-bold uppercase tracking-wider">فريق متخصص للإجابة على جميع تساؤلاتك</p>
                   </div>
                   <div className="bg-[var(--primary-soft)] text-[var(--primary)] p-4 rounded-2xl shrink-0 group-hover:rotate-12 transition-transform shadow-lg shadow-[var(--primary-glow)]"><PhoneCall className="w-7 h-7"/></div>
                </div>

            </div>

             <div className="mt-16 flex items-center justify-end gap-5 text-sm font-black text-slate-500 uppercase tracking-widest">
                <span>أكثر من +150,000 طالب تثق في رحلتنا</span>
                <div className="flex -space-x-3 space-x-reverse">
                   <Image className="w-10 h-10 rounded-full border-4 border-slate-950 shadow-2xl" src="https://i.pravatar.cc/100?img=11" alt="Student" width={40} height={40} unoptimized />
                   <Image className="w-10 h-10 rounded-full border-4 border-slate-950 shadow-2xl" src="https://i.pravatar.cc/100?img=22" alt="Student" width={40} height={40} unoptimized />
                   <Image className="w-10 h-10 rounded-full border-4 border-slate-950 shadow-2xl" src="https://i.pravatar.cc/100?img=33" alt="Student" width={40} height={40} unoptimized />
                </div>
             </div>
         </div>

         <div className="relative z-10 text-slate-500 text-xs font-black uppercase tracking-[0.3em]">
            Step into the future with Samara English Academy
         </div>
      </div>

    </div>
  );
}
