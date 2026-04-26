"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { X, Zap, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const BETA_POPUP_SESSION_KEY = "manasa-beta-popup-seen";

export function BetaPopup() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMaintenance, setIsMaintenance] = useState(false);
  const supabase = createClient();

  useEffect(() => {
    if (typeof window !== "undefined" && sessionStorage.getItem(BETA_POPUP_SESSION_KEY) === "1") {
      return;
    }

    const checkStatus = async () => {
      // 1. Check Maintenance Mode
      const { data: maintenance } = await supabase
        .from('platform_settings')
        .select('value')
        .eq('key', 'maintenance_mode')
        .single();
      
      const inMaintenance = maintenance?.value === true;
      setIsMaintenance(inMaintenance);

      if (!inMaintenance) {
        const timer = setTimeout(() => setIsOpen(true), 4000);
        return () => clearTimeout(timer);
      }
    };

    void checkStatus();
  }, [supabase]);

  const handleDismiss = () => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem(BETA_POPUP_SESSION_KEY, "1");
    }
    setIsOpen(false);
  };

  // If in maintenance mode, we don't render anything to avoid confusing the user
  if (isMaintenance) return null;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="max-w-md p-0 overflow-hidden border-0 bg-transparent shadow-none [&>button]:hidden">
        <motion.div
           initial={{ scale: 0.9, opacity: 0, y: 20 }}
           animate={{ scale: 1, opacity: 1, y: 0 }}
           transition={{ type: "spring", damping: 25, stiffness: 300 }}
           className="relative overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-emerald-500/20 shadow-2xl shadow-emerald-500/10"
        >
          {/* Decorative Top Accent */}
          <div className="h-2 w-full bg-gradient-to-r from-emerald-400 via-emerald-600 to-emerald-400 animate-gradient" />
          
          <div className="p-8">
            <div className="flex flex-col items-center text-center space-y-6">
              
              {/* Icon / Badge */}
              <div className="relative">
                <div className="w-20 h-20 rounded-full bg-emerald-500/10 flex items-center justify-center">
                  <Zap className="w-10 h-10 text-emerald-600 dark:text-emerald-400 animate-pulse" />
                </div>
                <div className="absolute -top-1 -right-1 px-3 py-1 bg-emerald-600 text-white text-[10px] font-black rounded-full shadow-lg">
                  BETA
                </div>
              </div>

              {/* Title & Description */}
              <div className="space-y-3">
                <DialogTitle className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
                  أهلاً بك في النسخة التجريبية!
                </DialogTitle>
                <DialogDescription className="text-slate-600 dark:text-slate-400 font-medium leading-relaxed">
                  هذه نسخة تجريبية حالياً من المنصة، ونعمل بجهد لتقديم أفضل تجربة تعليمية لك. 
                  لذا نرجو منك مساعدتنا بتبليغ فريق الدعم عن أي مشكلة تواجهك أو تزويدنا باقتراحاتك لتطويرها.
                </DialogDescription>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col w-full gap-3">
                <Button 
                  onClick={handleDismiss}
                  className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-base shadow-xl shadow-emerald-500/20 transition-all hover:scale-[1.02] active:scale-95"
                >
                  فهمت ذلك، شكراً لك!
                </Button>
                
                <div className="flex items-center gap-2 text-slate-400 text-xs font-bold pt-2 justify-center">
                   <ShieldAlert className="w-4 h-4" />
                   <span>سيتم عرض هذه الرسالة في كل مرة عند دخولك</span>
                </div>
              </div>
            </div>
          </div>

          {/* Close Icon (Optional override) */}
          <button 
            onClick={handleDismiss}
            className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Decorative shine effect */}
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-transparent via-emerald-500/5 to-transparent animate-shimmer" />
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
