import { RegisterForm } from "@/components/auth/RegisterForm";
import { Sparkles, Map, PhoneCall, Star, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen bg-white dark:bg-slate-950 font-sans rtl">
      
      {/* Form Side */}
      <div className="w-full lg:w-1/2 flex flex-col p-4 sm:p-8 lg:p-16 relative overflow-y-auto z-10 bg-white dark:bg-slate-900 shadow-2xl lg:shadow-none">
         {/* Mobile Logo */}
         <div className="flex lg:hidden flex-col items-center justify-center gap-4 mb-8 sm:mb-12 shrink-0">
            <Image src="/logo.png" alt="منصة عيون الصقر" width={80} height={80} className="object-contain" />
            <div className="text-center">
               <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter"><Link href="/">منصة عيون الصقر</Link></h2>
               <p className="text-sm font-bold text-primary mt-1">مسعود شوقي</p>
            </div>
         </div>
         
         <div className="flex-1 flex items-center justify-center py-6 sm:py-10">
            <div className="w-full max-w-lg">
               <RegisterForm />
            </div>
         </div>
      </div>

      {/* Visual / Brand Side */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-slate-950 overflow-hidden text-white flex-col justify-between p-16 sticky top-0 h-screen">
         {/* Background Decor */}
         <div className="absolute inset-0 z-0">
            <div className="absolute top-[-10%] left-[-10%] w-[600px] h-[600px] rounded-full bg-primary/20 blur-[120px] mix-blend-screen animate-pulse duration-1000"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[700px] h-[700px] rounded-full bg-primary/10 blur-[150px] mix-blend-screen animate-pulse duration-1000" style={{ animationDelay: '2s' }}></div>
            <div className="absolute inset-0 bg-[url('https://api.abdelrahman.website/cdn/grid.svg')] opacity-10"></div>
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent"></div>
         </div>

         <div className="relative z-10 flex flex-col items-center gap-4 group mt-8">
            <Image src="/logo.png" alt="منصة عيون الصقر" width={100} height={100} className="object-contain drop-shadow-xl" />
            <div className="text-center mt-2">
               <h1 className="text-4xl md:text-5xl font-black tracking-tighter leading-tight mb-2">منصة عيون الصقر</h1>
               <h2 className="text-2xl md:text-3xl text-primary font-bold mb-4">للأستاذ مسعود شوقي</h2>
               <h3 className="text-lg md:text-xl text-slate-300 font-medium">للتميز في اللغة العربية</h3>
            </div>
         </div>

         <div className="relative z-10 w-full max-w-[650px] mx-auto mt-auto flex justify-center">
            <Image 
               src="/mr.png" 
               alt="مستر مسعود شوقي" 
               width={650} 
               height={650} 
               className="w-full object-contain drop-shadow-2xl translate-y-8"
               priority
            />
         </div>

         <div className="relative z-10 text-slate-500 text-xs font-black uppercase tracking-[0.3em] text-center mt-8">
            © {new Date().getFullYear()} Mr Masood Shawky Arabic Academy
         </div>
      </div>

    </div>
  );
}
