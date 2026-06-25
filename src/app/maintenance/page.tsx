"use client";

import React from "react";
import { motion } from "framer-motion";
import { HardHat, Construction, Wrench, AlertTriangle, RefreshCcw, Truck } from "lucide-react";

export default function MaintenancePage() {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-6 overflow-hidden relative selection:bg-yellow-500/30">
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 z-0 opacity-20" 
        style={{ 
          backgroundImage: `radial-gradient(#334155 1px, transparent 1px)`,
          backgroundSize: '30px 30px'
        }} 
      />

      {/* Decorative Warning Lines */}
      <div className="absolute top-0 left-0 w-full h-4 bg-gradient-to-r from-yellow-500 via-black to-yellow-500 bg-[length:100px_100%] animate-[slide_2s_linear_infinite]" />
      <div className="absolute bottom-0 left-0 w-full h-4 bg-gradient-to-r from-yellow-500 via-black to-yellow-500 bg-[length:100px_100%] animate-[slide_2s_linear_infinite]" />

      <style jsx>{`
        @keyframes slide {
          from { background-position: 0 0; }
          to { background-position: 100px 0; }
        }
      `}</style>

      <div className="max-w-4xl w-full relative z-10 flex flex-col items-center">
        
        {/* Animated Bulldozer / Construction Animation Area */}
        <div className="relative w-full h-48 md:h-64 flex items-center justify-center mb-8">
           {/* Ground Line */}
           <div className="absolute bottom-10 left-0 w-full h-1 bg-slate-700" />
           
           {/* Moving Bulldozer (Custom Construction Machine) */}
           <motion.div
             animate={{ 
               x: [-150, 150, -150],
               rotateY: [0, 0, 180, 180, 0] 
             }}
             transition={{ 
               duration: 10, 
               repeat: Infinity, 
               ease: "linear" 
             }}
             className="absolute bottom-10 flex items-end"
           >
              {/* Machine Body */}
              <div className="relative">
                 <div className="w-24 h-16 bg-yellow-500 rounded-t-xl relative border-b-4 border-yellow-600 shadow-xl">
                    <div className="absolute top-2 left-2 w-10 h-8 bg-slate-900/80 rounded-sm border border-slate-700" /> {/* Cabin */}
                 </div>
                 <div className="w-28 h-6 bg-slate-900 rounded-full mt-[-2px] flex justify-around items-center px-2"> {/* Tracks */}
                    <div className="w-4 h-4 bg-slate-700 rounded-full animate-spin" />
                    <div className="w-4 h-4 bg-slate-700 rounded-full animate-spin" />
                    <div className="w-4 h-4 bg-slate-700 rounded-full animate-spin" />
                 </div>
                 
                 {/* The Shovel / Arm */}
                 <motion.div 
                    animate={{ rotate: [-10, 20, -10] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute -right-8 bottom-4 w-12 h-2 bg-yellow-600 origin-left"
                 >
                    <div className="absolute -right-4 -bottom-4 w-10 h-10 bg-yellow-500 rounded-bl-3xl border-r-4 border-yellow-700 shadow-lg" />
                 </motion.div>
              </div>
           </motion.div>

           {/* Floating Floating Tools */}
           <motion.div
             animate={{ y: [0, -20, 0] }}
             transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
             className="absolute top-0 right-1/4 p-4 bg-yellow-500 rounded-2xl shadow-2xl rotate-12"
           >
              <HardHat className="w-10 h-10 text-slate-900" />
           </motion.div>
           
           <motion.div
             animate={{ y: [0, 20, 0] }}
             transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
             className="absolute top-10 left-1/4 p-4 bg-slate-800 rounded-2xl shadow-2xl -rotate-12 border border-slate-700"
           >
              <Construction className="w-10 h-10 text-yellow-500" />
           </motion.div>
        </div>

        {/* Text Content */}
        <div className="text-center space-y-8">
           <motion.div
             initial={{ scale: 0.9, opacity: 0 }}
             animate={{ scale: 1, opacity: 1 }}
             className="inline-flex items-center gap-3 px-6 py-2 bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 rounded-full"
           >
              <AlertTriangle className="w-5 h-5 animate-pulse" />
              <span className="font-black text-sm uppercase tracking-tighter ArabicFont">منطقة عمل برمجية</span>
           </motion.div>

           <div className="space-y-4">
              <h1 className="text-6xl md:text-8xl font-black text-white ArabicFont leading-none italic uppercase">
                تطوير <span className="text-yellow-500 underline decoration-yellow-500/50 underline-offset-8">وإصلاح</span>
              </h1>
              <p className="text-xl md:text-2xl text-slate-400 font-bold max-w-2xl mx-auto ArabicFont leading-relaxed">
                نعتذر عن الإزعاج، المنصة تخضع لعمليات صيانة وتطوير شاملة لنقدم لكم أفضل تجربة تعليمية ممكنة.
              </p>
           </div>

           {/* Status Cards */}
           <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-3xl mx-auto pt-6">
              <div className="bg-slate-900/50 backdrop-blur-xl p-6 rounded-3xl border border-slate-800 shadow-xl group hover:border-yellow-500/50 transition-colors">
                 <div className="w-12 h-12 bg-yellow-500/10 rounded-2xl flex items-center justify-center mb-4 mx-auto text-yellow-500 group-hover:scale-110 transition-transform">
                    <Wrench className="w-6 h-6" />
                 </div>
                 <h3 className="text-white font-black ArabicFont mb-1">تحديث الأدوات</h3>
                 <p className="text-slate-500 text-sm font-bold ArabicFont">جاري تحسين الكود المصدري</p>
              </div>
              
              <div className="bg-slate-900/50 backdrop-blur-xl p-6 rounded-3xl border border-slate-800 shadow-xl group hover:border-yellow-500/50 transition-colors">
                 <div className="w-12 h-12 bg-yellow-500/10 rounded-2xl flex items-center justify-center mb-4 mx-auto text-yellow-500 group-hover:scale-110 transition-transform">
                    <Truck className="w-6 h-6" />
                 </div>
                 <h3 className="text-white font-black ArabicFont mb-1">نقل البيانات</h3>
                 <p className="text-slate-500 text-sm font-bold ArabicFont">تحسين سرعة السيرفرات</p>
              </div>

              <div className="bg-slate-900/50 backdrop-blur-xl p-6 rounded-3xl border border-slate-800 shadow-xl group hover:border-yellow-500/50 transition-colors">
                 <div className="w-12 h-12 bg-yellow-500/10 rounded-2xl flex items-center justify-center mb-4 mx-auto text-yellow-500 group-hover:scale-110 transition-transform">
                    <RefreshCcw className="w-6 h-6 animate-spin-slow" />
                 </div>
                 <h3 className="text-white font-black ArabicFont mb-1">اللمسات الأخيرة</h3>
                 <p className="text-slate-500 text-sm font-bold ArabicFont">اختبار النظام قبل الإطلاق</p>
              </div>
           </div>

           {/* Button Area */}
           <div className="pt-10 flex flex-col items-center gap-6">
              <button 
                onClick={() => window.location.reload()}
                className="group relative h-16 px-12 bg-yellow-500 hover:bg-yellow-400 text-slate-950 rounded-2xl font-black text-xl shadow-[0_10px_40px_-10px_rgba(234,179,8,0.5)] transition-all hover:scale-105 active:scale-95 flex items-center gap-4 ArabicFont"
              >
                تحديث الصفحة
                <RefreshCcw className="w-6 h-6 group-hover:rotate-180 transition-transform duration-500" />
              </button>
              <div className="flex items-center gap-2 text-slate-500 font-bold ArabicFont text-sm">
                 <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
                 الموقع سيعود للعمل قريباً جداً
              </div>
           </div>
        </div>
      </div>

      {/* Decorative Overlay Particles */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
         {mounted && [...Array(5)].map((_, i) => (
           <motion.div
             key={i}
             animate={{ 
               y: [0, -20, 0],
               opacity: [0.1, 0.5, 0.1]
             }}
             transition={{ duration: 3 + i, repeat: Infinity }}
             className="absolute text-yellow-500 text-xl font-black"
             style={{ top: `${(i * 20 + 10)}%`, left: `${(i * 15 + 5)}%` }}
           >
              🚧
           </motion.div>
         ))}
      </div>
    </div>
  );
}
