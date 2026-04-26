"use client";

import { useState, useEffect, useRef } from "react";
import { 
  MessageCircle, 
  X, 
  Send, 
  Loader2, 
  Headphones, 
  ChevronDown, 
  ChevronUp, 
  FileText,
  XCircle,
  CheckCircle2,
  Mic,
  Square,
  ShieldAlert
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

interface SupportChatWidgetProps {
  isOpen: boolean;
  onClose: () => void;
  supportProps: {
    ticket: any;
    messages: any[];
    faqs: any[];
    loading: boolean;
    sending: boolean;
    unreadCount: number;
    showClosureStatus: boolean;
    isMaintenance: boolean;
    setShowClosureStatus: (val: boolean) => void;
    startChat: () => Promise<string | null>;
    sendMessage: (content: string, type?: "text" | "voice") => Promise<void>;
    sendVoice: (blob: Blob) => Promise<void>;
    closeTicket: () => Promise<void>;
    markAsRead: () => Promise<void>;
  };
}

export default function SupportChatWidget({ isOpen, onClose, supportProps }: SupportChatWidgetProps) {
  const { 
    ticket, 
    messages, 
    faqs, 
    loading, 
    sending, 
    showClosureStatus, 
    isMaintenance,
    setShowClosureStatus,
    startChat,
    sendMessage,
    sendVoice,
    closeTicket,
    markAsRead
  } = supportProps;

  const [input, setInput] = useState("");
  const [activeFAQId, setActiveFAQId] = useState<string | null>(null);
  const [showConfirmClose, setShowConfirmClose] = useState(false);
  const [isMessaging, setIsMessaging] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Recording Local State
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const welcomeMessage = "أهلاً بك في فؤاد سنتر! كيف يمكننا مساعدتك اليوم؟ يمكنك طرح سؤالك هنا وسيقوم أحد ممثلي الدعم الفني بالرد عليك في أقرب وقت.";

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      if (ticket) {
        setIsMessaging(true);
        markAsRead();
      } else {
        setIsMessaging(false);
      }
    } else {
      setIsMessaging(false);
    }
  }, [isOpen, ticket, messages.length, markAsRead]);

  // Voice recording logic
  const startRecording = async () => {
     try {
       const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
       const recorder = new MediaRecorder(stream);
       mediaRecorderRef.current = recorder;
       audioChunksRef.current = [];
       recorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
       recorder.onstop = async () => {
         const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
         await sendVoice(blob);
         stream.getTracks().forEach(t => t.stop());
       };
       recorder.start();
       setIsRecording(true);
       setRecordTime(0);
       timerRef.current = setInterval(() => setRecordTime(prev => prev + 1), 1000);
     } catch (e) {
       toast.error("لا يمكن الوصول للميكروفون.");
     }
  };

  const stopRecording = () => {
     if (mediaRecorderRef.current && isRecording) {
       mediaRecorderRef.current.stop();
       setIsRecording(false);
       if (timerRef.current) clearInterval(timerRef.current);
     }
  };

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    const msg = input.trim();
    setInput("");
    await sendMessage(msg, "text");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatRecordTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
           initial={{ opacity: 0, y: 20, scale: 0.9, transformOrigin: 'bottom left' }}
           animate={{ opacity: 1, y: 0, scale: 1 }}
           exit={{ opacity: 0, y: 20, scale: 0.9 }}
           className="fixed bottom-24 left-8 w-[400px] max-w-[calc(100vw-48px)] h-[600px] max-h-[calc(100vh-120px)] bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.3)] z-50 overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col rtl shadow-[var(--primary-glow)] group/widget"
        >
          <div className="bg-[var(--primary)] p-4 text-[var(--primary-foreground)] shrink-0 relative overflow-hidden">
             <div className="absolute top-0 left-0 w-full h-full opacity-10 pointer-events-none">
                <div className="absolute -top-20 -right-20 w-40 h-40 bg-white rounded-full blur-3xl" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-white/20 rounded-full blur-[80px]" />
             </div>
             <div className="relative z-10 flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-lg"><Headphones className="w-6 h-6" /></div>
                <div>
                   <h3 className="text-lg font-black leading-none">مركز الدعم الفني</h3>
                   <p className="text-[10px] font-bold opacity-80 mt-1 uppercase tracking-widest flex items-center gap-2">
                     <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> متواجدون دائماً لخدمتك
                   </p>
                </div>
                <button onClick={onClose} className="mr-auto w-10 h-10 rounded-2xl hover:bg-white/10 transition-colors flex items-center justify-center border border-transparent hover:border-white/10"><X className="w-5 h-5" /></button>
             </div>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden relative">
             <AnimatePresence>
               {showClosureStatus && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="p-4 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 flex items-center gap-3 border-b border-emerald-100 dark:border-emerald-800/50 shadow-sm">
                     <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center shrink-0"><CheckCircle2 className="w-6 h-6" /></div>
                     <div className="flex-1">
                        <p className="text-xs font-black">تم إغلاق المحادثة بنجاح ✅</p>
                        <p className="text-[10px] font-bold opacity-80 mt-0.5">يمكنك الآن بدء محادثة جديدة عند الحاجة.</p>
                     </div>
                     <button onClick={() => setShowClosureStatus(false)} className="hover:scale-110 active:scale-95 transition-transform"><X className="w-4 h-4" /></button>
                  </motion.div>
               )}
             </AnimatePresence>

             {!isMessaging ? (
               <div className="flex-1 overflow-y-auto no-scrollbar p-8 space-y-8">
                  <div className="text-center space-y-3">
                     <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-900/20 rounded-[2.5rem] flex items-center justify-center mx-auto border-2 border-indigo-100 dark:border-indigo-800 shadow-xl mb-6"><MessageCircle className="w-10 h-10 text-indigo-600 dark:text-indigo-400" /></div>
                     <h4 className="text-2xl font-black text-slate-900 dark:text-white tracking-tighter">كيف يمكننا مساعدتك؟</h4>
                     <p className="text-xs font-bold text-slate-400 px-6 leading-relaxed">تصفح الأسئلة الشائعة أو تواصل مع الدعم الفني مباشرة لبدء محادثة فورية.</p>
                  </div>
                  <div className="space-y-4">
                     <h5 className="text-[10px] font-black text-[var(--primary)] dark:text-[var(--primary-soft)] uppercase tracking-widest px-2 flex items-center gap-2 pt-4 border-t border-slate-50 dark:border-slate-800/50"><FileText className="w-4 h-4" /> الأسئلة الأكثر شيوعاً</h5>
                     <div className="space-y-3">
                       {faqs.map((faq: any) => (
                          <div key={faq.id} className={cn("group rounded-3xl border transition-all duration-300", activeFAQId === faq.id ? "bg-white dark:bg-slate-800 border-[var(--primary)] shadow-xl" : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-[var(--primary-glow)]")}>
                             <button onClick={() => setActiveFAQId(activeFAQId === faq.id ? null : faq.id)} className="w-full p-5 flex items-center justify-between text-right">
                                <span className="text-[13px] font-black text-slate-800 dark:text-white leading-tight">{faq.question}</span>
                                <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center transition-all", activeFAQId === faq.id ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "bg-slate-50 dark:bg-slate-800 text-slate-400 group-hover:bg-[var(--primary-soft)] group-hover:text-[var(--primary)]")}>
                                   {activeFAQId === faq.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                </div>
                             </button>
                             <AnimatePresence>
                               {activeFAQId === faq.id && (
                                 <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                                   <div className="px-5 pb-5 pt-0">
                                      <p className="text-xs font-bold text-slate-500 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-slate-950/20 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/50 shadow-inner">{faq.answer}</p>
                                   </div>
                                 </motion.div>
                               )}
                             </AnimatePresence>
                          </div>
                       ))}
                     </div>
                  </div>
                  <div className="pt-6 pb-2">
                     {isMaintenance ? (
                       <div className="w-full bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/30 rounded-3xl p-6 text-center space-y-3 animate-in fade-in zoom-in duration-500">
                          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-amber-500/20 animate-pulse">
                             <ShieldAlert className="w-6 h-6" />
                          </div>
                          <div className="space-y-1">
                             <h4 className="text-sm font-black text-amber-700 dark:text-amber-400">الدعم الفني غير متوفر حالياً</h4>
                             <p className="text-[11px] font-bold text-amber-600/70 dark:text-amber-500/50 leading-relaxed">نأسف، نحن في فترة صيانة دورية أو خارج أوقات العمل الرسمية. يرجى مراجعة الأسئلة الشائعة أو المحاولة لاحقاً.</p>
                          </div>
                       </div>
                     ) : (
                       <button 
                         onClick={async () => { 
                           const id = await startChat(); 
                           if (id) { setIsMessaging(true); setShowClosureStatus(false); } 
                         }} 
                         disabled={loading} 
                         className="w-full bg-[var(--primary)] text-[var(--primary-foreground)] font-black py-4 rounded-[2rem] transition-all shadow-2xl hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-4 border-4 border-white dark:border-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 disabled:opacity-50"
                       >
                          {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <MessageCircle className="w-6 h-6" />}
                          <span className="text-lg">تواصل معنا الآن</span>
                       </button>
                     )}
                  </div>
               </div>
             ) : (
               <>
                  <div className="px-4 py-1 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900 transition-all shrink-0">
                     <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse ring-4 ring-emerald-500/20" />
                        <span className="text-[11px] font-black text-slate-500 uppercase tracking-widest">{ticket?.status === 'open' ? 'بانتظار رد الدعم' : 'محادثة مباشرة'}</span>
                     </div>
                     <button onClick={() => setShowConfirmClose(true)} className="text-[10px] font-black text-rose-500 hover:text-white bg-rose-500/10 hover:bg-rose-600 px-4 py-2 rounded-2xl transition-all flex items-center gap-2 border border-rose-500/10 shadow-sm"><XCircle className="w-4 h-4" /> إنهاء المحادثة</button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar bg-slate-50/10">
                     <div className="flex items-start gap-4">
                        <div className="w-10 h-10 rounded-2xl bg-[var(--primary-soft)] flex items-center justify-center shrink-0 border border-[var(--primary)]/20 shadow-sm"><Headphones className="w-5 h-5 text-[var(--primary)]" /></div>
                        <div className="flex flex-col gap-2">
                           <div className="max-w-full px-6 py-4 rounded-[2rem] rounded-tl-none text-[13px] font-bold leading-relaxed shadow-sm bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary)]/20"><p className="whitespace-pre-wrap">{welcomeMessage}</p></div>
                           <span className="text-[9px] font-black text-[var(--primary)] px-3 uppercase tracking-widest pl-4">الدعم الفني</span>
                        </div>
                     </div>
                     {messages.map((msg: any) => {
                        const isSupport = msg.sender_role === 'admin' || msg.sender_role === 'teacher';
                        return (
                          <motion.div key={msg.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cn("flex gap-4", !isSupport ? "flex-row-reverse" : "flex-row")}>
                             {isSupport && (<div className="w-10 h-10 rounded-2xl bg-[var(--primary-soft)] flex items-center justify-center shrink-0 border border-[var(--primary)]/20 shadow-sm"><Headphones className="w-5 h-5 text-[var(--primary)]" /></div>)}
                             <div className={cn("flex flex-col gap-2 max-w-[80%]", !isSupport ? "items-end" : "items-start")}>
                                <div className={cn("px-6 py-4 rounded-[2rem] text-[13px] font-bold leading-relaxed shadow-sm transition-all", !isSupport ? "bg-[var(--primary)] text-[var(--primary-foreground)] rounded-tr-none shadow-[var(--primary-glow)]" : "bg-white dark:bg-slate-800 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-700 rounded-tl-none")}>
                                   {msg.message_type === 'voice' ? (
                                     <div className="flex items-center gap-4 min-w-[220px]">
                                        <div className={cn("w-10 h-10 rounded-full flex items-center justify-center shrink-0", !isSupport ? "bg-white/20" : "bg-[var(--primary-soft)]")}><Headphones className={cn("w-5 h-5", !isSupport ? "text-white" : "text-[var(--primary)]")} /></div>
                                        <audio src={msg.message} controls className={cn("h-8 focus:outline-none w-full", !isSupport ? "brightness-150 scale-95" : "scale-95")} />
                                     </div>
                                   ) : (
                                     <p className="whitespace-pre-wrap">{msg.message}</p>
                                   )}
                                </div>
                                <span className={cn("text-[10px] font-bold text-slate-400 px-4", !isSupport ? "text-right" : "text-left")}>
                                   {!isSupport ? "أنت" : "الدعم الفني"} • {new Date(msg.sent_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                             </div>
                          </motion.div>
                        )
                     })}
                     <div ref={messagesEndRef} />
                  </div>
                  <div style={{background: "#262e40",border: "0px"}} className="p-3  border-t border-slate-100 dark:border-slate-800 shrink-0">
                     <div className={cn("flex items-center gap-3 bg-slate-50 dark:bg-slate-900/50 p-1 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-inner group transition-all", isRecording && "bg-rose-50 dark:bg-rose-900/10 border-rose-200 dark:border-rose-900/50")}>
                        {isRecording ? (
                           <div className="flex-1 flex items-center justify-between px-6 animate-pulse">
                              <div className="flex items-center gap-3"><div className="w-3 h-3 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]" /><span className="text-sm font-black text-rose-600 dark:text-rose-400">جاري تسجيل الرد... {formatRecordTime(recordTime)}</span></div>
                              <button onClick={stopRecording} className="w-12 h-12 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all"><Square className="w-5 h-5" /></button>
                           </div>
                        ) : (
                          <>
                             <textarea 
                               ref={inputRef as any} 
                               value={input} 
                               onChange={(e) => setInput(e.target.value)} 
                               onKeyDown={handleKeyDown} 
                               placeholder="اكتب استفسارك هنا..." 
                               className="flex-1 bg-transparent border-none focus:ring-0 focus:outline-none px-6 py-4 text-[13px] font-bold text-slate-700 dark:text-white placeholder:text-slate-400/70 outline-none resize-none min-h-[56px] max-h-[120px] custom-scrollbar" 
                               dir="rtl" 
                               rows={1}
                             />
                             <div className="flex items-end gap-2 pb-2 pl-2">
                                <button onClick={startRecording} className="w-11 h-11 rounded-full text-slate-400 hover:text-[var(--primary)] hover:bg-white dark:hover:bg-slate-800 transition-all flex items-center justify-center shrink-0"><Mic className="w-5 h-5" /></button>
                                <button onClick={handleSend} disabled={!input.trim() || sending} className="w-11 h-11 rounded-full bg-[var(--primary)] hover:opacity-90 text-[var(--primary-foreground)] shadow-xl shadow-[var(--primary-glow)] flex items-center justify-center transition-all disabled:opacity-50 hover:scale-[1.05] active:scale-95 shrink-0">
                                  {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 rtl:rotate-180" />}
                                </button>
                             </div>
                          </>
                        )}
                     </div>
                  </div>
               </>
             )}
             <AnimatePresence>
               {showConfirmClose && (
                 <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-slate-900/90 backdrop-blur-md z-[100] flex items-center justify-center p-10 text-center">
                    <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} className="space-y-8 max-w-[320px]">
                       <div className="w-24 h-24 bg-rose-600/20 text-rose-500 rounded-[3rem] flex items-center justify-center mx-auto border-2 border-rose-500/20 shadow-2xl"><XCircle className="w-12 h-12" /></div>
                       <div className="space-y-3">
                          <h4 className="text-white font-black text-3xl leading-tight tracking-tighter">إنهاء المحادثة؟</h4>
                          <p className="text-slate-400 text-[13px] font-bold leading-relaxed px-4">سيتم حذف كافة سجلات المحادثة الحالية بشكل نهائي لتطبيق معايير الخصوصية، هل ترغب في الاستمرار؟</p>
                       </div>
                       <div className="grid grid-cols-1 gap-4 pt-4">
                          <button 
                            onClick={async () => {
                              await closeTicket();
                              setShowConfirmClose(false);
                            }} 
                            className="w-full bg-rose-600 hover:bg-rose-700 text-white font-black py-5 rounded-[2rem] transition-all shadow-2xl shadow-rose-900/40 text-lg"
                          >
                            نعم، تم حل المشكلة
                          </button>
                          <button onClick={() => setShowConfirmClose(false)} className="w-full bg-white/5 hover:bg-white/10 text-white font-black py-5 rounded-[2rem] transition-all border border-white/10">إلغاء والعودة</button>
                       </div>
                    </motion.div>
                 </motion.div>
               )}
             </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
