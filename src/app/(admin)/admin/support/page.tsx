"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { 
  MessageSquare, 
  Search, 
  Send, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  Inbox,
  XCircle,
  Phone,
  Mail,
  Wallet,
  Calendar,
  Info,
  Headphones,
  Users,
  Trash2,
  Plus,
  HelpCircle,
  FileText,
  Sparkles,
  Mic,
  Square,
  Play,
  Pause,
  Reply
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

interface Ticket {
  id: string;
  student_id: string;
  subject: string | null;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: string;
  assigned_to: string | null;
  last_message_at: string;
  resolved_at: string | null;
  created_at: string;
  student?: { 
    id: string;
    full_name: string; 
    grade_level: string; 
    email: string;
    phone?: string;
    parent_phone?: string;
    wallet_balance?: number;
    created_at?: string;
  } | null;
}

interface Message {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_role: string;
  message: string;
  is_read: boolean;
  message_type?: 'text' | 'voice';
  sent_at: string;
}

interface FAQ {
  id: string;
  question: string;
  answer: string;
  is_active: boolean;
  display_order: number;
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string; icon: any }> = {
  open: { label: "جديدة", color: "text-blue-600 dark:text-blue-400", bgColor: "bg-blue-500/10", icon: AlertCircle },
  in_progress: { label: "قيد المتابعة", color: "text-amber-600 dark:text-amber-400", bgColor: "bg-amber-500/10", icon: Clock },
  resolved: { label: "تم الحل", color: "text-emerald-600 dark:text-emerald-400", bgColor: "bg-emerald-500/10", icon: CheckCircle2 },
  closed: { label: "مغلقة", color: "text-slate-500 dark:text-slate-400", bgColor: "bg-slate-500/10", icon: XCircle },
};

export default function AdminSupportPage() {
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState<"tickets" | "faqs">("tickets");
  
  // Ticket States
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Recording State
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // FAQ States
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [isFaqModalOpen, setIsFaqModalOpen] = useState(false);
  const [editingFAQ, setEditingFAQ] = useState<FAQ | null>(null);
  const [faqForm, setFaqForm] = useState({ question: "", answer: "", is_active: true });
  const [isMaintenance, setIsMaintenance] = useState(false);
  const [isFaqFormSubmitting, setIsFaqFormSubmitting] = useState(false);

  const checkMaintenance = useCallback(async () => {
    const { data } = await supabase.from("support_settings").select("*").eq("key", "maintenance_mode").single();
    if (data) setIsMaintenance(data.value === true || data.value === "true");
  }, [supabase]);

  const toggleMaintenance = async () => {
    const newValue = !isMaintenance;
    const { error } = await supabase.from("support_settings").upsert({ key: "maintenance_mode", value: newValue }, { onConflict: "key" });
    if (error) {
      toast.error("فشل تحديث وضع الصيانة");
    } else {
      setIsMaintenance(newValue);
      toast.success(newValue ? "الدعم الفني الآن في وضع الصيانة" : "الدعم الفني متاح الآن");
    }
  };

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from("support_tickets")
      .select("id, student_id, subject, status, priority, assigned_to, last_message_at, resolved_at, created_at, student:profiles!student_id(id, full_name, grade_level, email, phone, parent_phone, wallet_balance, created_at)")
      .order("last_message_at", { ascending: false });

    if (filter !== "all") {
      query = query.eq("status", filter);
    }

    const { data, error } = await query;
    if (error) {
      toast.error("فشل تحميل التذاكر");
    } else if (data) {
      setTickets(data as unknown as Ticket[]);
    }
    setLoading(false);
  }, [supabase, filter]);

  const fetchFAQs = useCallback(async () => {
    const { data } = await supabase
      .from("support_faqs")
      .select("*")
      .order("display_order", { ascending: true });
    if (data) setFaqs(data as FAQ[]);
  }, [supabase]);

  const fetchMessages = async (ticketId: string) => {
    const { data, error } = await supabase
      .from("support_messages")
      .select("*")
      .eq("ticket_id", ticketId)
      .order("sent_at", { ascending: true });

    if (error) {
      console.error("Admin Support - FetchMessages Error:", error);
      return;
    }

    if (data) setMessages(data as Message[]);

    await supabase
      .from("support_messages")
      .update({ is_read: true })
      .eq("ticket_id", ticketId)
      .eq("sender_role", "student")
      .eq("is_read", false);
  };

  const handleSelectTicket = async (ticket: Ticket) => {
    setSelectedTicket(ticket);
    await fetchMessages(ticket.id);

    if (ticket.status === "open") {
      await supabase
        .from("support_tickets")
        .update({ status: "in_progress" })
        .eq("id", ticket.id);
      
      setTickets((prev) =>
        prev.map((t) => (t.id === ticket.id ? { ...t, status: "in_progress" as const } : t))
      );
      setSelectedTicket((prev) => prev ? { ...prev, status: "in_progress" as const } : prev);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !selectedTicket || sending) return;
    setSending(true);
    const msg = input.trim();
    setInput("");

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSending(false); return; }

    const tempMessage: Message = {
      id: `temp-${Date.now()}`,
      ticket_id: selectedTicket.id,
      sender_id: user.id,
      sender_role: "admin",
      message: msg,
      sent_at: new Date().toISOString(),
      is_read: true,
      message_type: 'text'
    };

    setMessages(prev => [...prev, tempMessage]);
    
    const payload = {
      ticket_id: selectedTicket.id,
      sender_id: user.id,
      sender_role: "admin",
      message: msg
    };

    supabase.from("support_messages").insert(payload).then(({ data, error }: any) => {
      if (error) {
        toast.error("فشل إرسال الرسالة");
        setMessages(prev => prev.filter(m => m.id !== tempMessage.id));
      } else {
        supabase.from("support_tickets").update({ 
          last_message_at: new Date().toISOString() 
        }).eq("id", selectedTicket.id);
      }
    });

    playSfx("send");
    setSending(false);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await uploadVoice(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordTime(0);
      timerRef.current = setInterval(() => {
        setRecordTime(prev => prev + 1);
      }, 1000);
    } catch (err) {
      toast.error("لا يمكن الوصول للميكروفون. يرجى تفعيل الصلاحية.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const uploadVoice = async (blob: Blob) => {
    if (!selectedTicket) return;
    setSending(true);
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const fileName = `voice_${Date.now()}.webm`;
      const filePath = `tickets/${selectedTicket.id}/${fileName}`;

      const { data, error: uploadError } = await supabase.storage
        .from('support_attachments')
        .upload(filePath, blob);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('support_attachments')
        .getPublicUrl(filePath);

      const payload: any = {
        ticket_id: selectedTicket.id,
        sender_id: user.id,
        sender_role: "admin",
        message: publicUrl,
        message_type: 'voice'
      };

      const { error: insertError } = await supabase.from("support_messages").insert(payload);
      if (insertError) throw insertError;

      await supabase.from("support_tickets").update({ 
        last_message_at: new Date().toISOString() 
      }).eq("id", selectedTicket.id);

      await fetchMessages(selectedTicket.id);
      playSfx("send");
    } catch (err) {
      toast.error("فشل إرسال المقطع الصوتي");
    } finally {
      setSending(false);
    }
  };

  const handleResolve = async () => {
    if (!selectedTicket) return;
    if (!confirm("هل تريد حذف هذه التذكرة نهائياً؟")) return;

    const deletedId = selectedTicket.id;
    const { error } = await supabase
      .from("support_tickets")
      .delete()
      .eq("id", deletedId);

    if (error) {
      toast.error("فشل حذف التذكرة");
    } else {
      toast.success("تم حذف التذكرة بنجاح");
      setSelectedTicket(null);
      setMessages([]);
      setTickets((prev) => prev.filter((t) => t.id !== deletedId));
    }
  };

  const handleSaveFAQ = async () => {
    if (!faqForm.question || !faqForm.answer) {
      toast.error("الرجاء تعبئة كافة الحقول");
      return;
    }

    try {
      if (editingFAQ) {
        const { error } = await supabase
          .from("support_faqs")
          .update(faqForm)
          .eq("id", editingFAQ.id);
        if (error) throw error;
        toast.success("تم تحديث السؤال بنجاح");
      } else {
        const { error } = await supabase
          .from("support_faqs")
          .insert({ ...faqForm, display_order: faqs.length });
        if (error) throw error;
        toast.success("تم إضافة السؤال بنجاح");
      }
      setIsFaqModalOpen(false);
      setEditingFAQ(null);
      setFaqForm({ question: "", answer: "", is_active: true });
      fetchFAQs();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleDeleteFAQ = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا السؤال؟")) return;
    const { error } = await supabase.from("support_faqs").delete().eq("id", id);
    if (error) toast.error("فشل الحذف");
    else fetchFAQs();
  };

  useEffect(() => {
    fetchTickets();
    fetchFAQs();
    checkMaintenance();
  }, [fetchTickets, fetchFAQs, checkMaintenance]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const playSfx = (type: "send" | "receive") => {
    try {
      const url = type === "send" 
        ? "https://assets.mixkit.co/active_storage/sfx/2354/2354-preview.mp3" 
        : "https://assets.mixkit.co/active_storage/sfx/2358/2358-preview.mp3";
      const audio = new Audio(url);
      audio.volume = 0.4;
      audio.play().catch(() => {});
    } catch (e) {}
  };

  useEffect(() => {
    const channel = supabase
      .channel('admin-tickets-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'support_tickets' },
        async (payload: any) => {
          const eventType = payload.eventType || payload.event;
          
          if (eventType === 'INSERT') {
            const { data } = await supabase
              .from("support_tickets")
              .select("id, student_id, subject, status, priority, assigned_to, last_message_at, resolved_at, created_at, student:profiles!student_id(id, full_name, grade_level, email, phone, parent_phone, wallet_balance, created_at)")
              .eq("id", payload.new.id)
              .single();
            if (data) {
              setTickets(prev => {
                if (prev.some(t => t.id === data.id)) return prev;
                return [data as unknown as Ticket, ...prev];
              });
              playSfx("receive");
              toast.info(`تذكرة جديدة: ${(data as any).student?.full_name}`);
            }
          } else if (eventType === 'UPDATE') {
            const updated = payload.new as Ticket;
            
            // Respect the active filter: Remove from list if no longer matches
            setTickets(prev => {
              const matchesFilter = filter === 'all' || updated.status === filter;
              if (!matchesFilter) {
                return prev.filter(t => t.id !== updated.id);
              }
              return prev.map(t => t.id === updated.id ? { ...t, ...updated } : t);
            });

            if (selectedTicket?.id === updated.id) {
               setSelectedTicket(prev => prev ? ({ ...prev, ...updated }) : null);
               if (updated.status === 'resolved') {
                 toast.success(`تم حل المحادثة: ${updated.id.slice(0, 8)}`);
                 // Move to next if not in 'all' or 'resolved' focus
                 if (filter !== 'all' && filter !== 'resolved') {
                    setSelectedTicket(null);
                    setMessages([]);
                 }
               }
            }
          } else if (eventType === 'DELETE') {
            const deletedId = payload.old.id;
            setTickets(prev => prev.filter(t => t.id !== deletedId));
            if (selectedTicket?.id === deletedId) {
              setSelectedTicket(null);
              setMessages([]);
              toast.success("تم إغلاق المحادثة من قبل الطالب");
            }
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [supabase, selectedTicket?.id, filter]);

  useEffect(() => {
    if (!selectedTicket) return;
    const ticketId = selectedTicket.id;
    const channelId = `admin-chat-realtime-${ticketId}`;
    
    const channel = supabase
      .channel(channelId)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "support_messages" },
        async (payload: any) => {
          const newMsg = payload.new as Message;
          if (newMsg.ticket_id === ticketId) {
             const { data: { session } } = await supabase.auth.getSession();
             await fetchMessages(ticketId);
             if (newMsg.sender_id !== session?.user?.id) {
               playSfx("receive");
               if (newMsg.sender_role === 'student') {
                 await supabase.from("support_messages").update({ is_read: true }).eq("id", newMsg.id);
               }
             } else {
               playSfx("send");
             }
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [supabase, selectedTicket?.id]);

  const formatRecordTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins}:${s.toString().padStart(2, '0')}`;
  };

  const filteredTickets = tickets.filter((t) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      (t.subject || "").toLowerCase().includes(s) ||
      (t.student?.full_name || "").toLowerCase().includes(s) ||
      t.id.toLowerCase().includes(s)
    );
  });

  const filterTabs = [
    { key: "all", label: "الكل", count: tickets.length },
    { key: "open", label: "جديدة", count: tickets.filter((t) => t.status === "open").length },
    { key: "in_progress", label: "متابعة", count: tickets.filter((t) => t.status === "in_progress").length },
  ];

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col gap-6 animate-in fade-in duration-700 rtl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 px-2">
        <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-white shadow-xl shadow-primary/20">
              <Headphones className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-900 dark:text-white">مركز الدعم</h1>
              <div className="flex gap-4 mt-1">
                 <button onClick={() => setActiveTab("tickets")} className={cn("text-xs font-black uppercase tracking-widest transition-all", activeTab === 'tickets' ? "text-primary" : "text-slate-400 hover:text-slate-600")}>إدارة التذاكر</button>
                 <span className="text-slate-200">|</span>
                 <button onClick={() => setActiveTab("faqs")} className={cn("text-xs font-black uppercase tracking-widest transition-all", activeTab === 'faqs' ? "text-primary" : "text-slate-400 hover:text-slate-600")}>الأسئلة الشائعة</button>
              </div>
            </div>
        </div>
        
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full md:w-auto">
          <button 
             onClick={toggleMaintenance}
             className={cn(
               "flex items-center justify-center gap-3 w-full sm:w-auto px-6 py-3 rounded-2xl font-black text-xs transition-all shadow-xl",
               isMaintenance 
                ? "bg-rose-500 text-white shadow-rose-500/20" 
                : "bg-emerald-500 text-white shadow-emerald-500/20"
             )}
          >
             <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
             {isMaintenance ? "وضع الصيانة مفعل" : "الدعم متاح الآن"}
          </button>

          {activeTab === "tickets" ? (
            <div className="flex flex-wrap items-center justify-between w-full sm:w-auto gap-2 sm:gap-4">
               {filterTabs.map((tab) => (
                 <button
                   key={tab.key}
                   onClick={() => setFilter(tab.key)}
                   className={cn(
                     "group relative px-4 sm:px-6 py-3 rounded-2xl text-xs font-black transition-all flex flex-1 sm:flex-none justify-center items-center gap-2 sm:gap-3 overflow-hidden",
                     filter === tab.key 
                      ? "bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-xl" 
                      : "bg-white dark:bg-slate-900 text-slate-500 border border-slate-200 dark:border-slate-800 hover:border-primary"
                   )}
                 >
                   {tab.label}
                   <span className={cn(
                     "px-2 py-0.5 rounded-lg text-[10px] transform group-hover:scale-110 transition-transform",
                     filter === tab.key ? "bg-white/20 dark:bg-slate-900/10" : "bg-slate-100 dark:bg-slate-800"
                   )}>{tab.count}</span>
                 </button>
               ))}
            </div>
          ) : (
            <Button onClick={() => { setIsFaqModalOpen(true); setEditingFAQ(null); setFaqForm({ question: "", answer: "", is_active: true }); }} className="w-full sm:w-auto bg-primary hover:opacity-90 text-white font-black rounded-2xl px-6 h-12 shadow-xl shadow-primary/20 gap-2">
              <Plus className="w-5 h-5" /> إضافة سؤال جديد
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        {activeTab === "tickets" ? (
          <div className="h-full grid lg:grid-cols-12 gap-6 overflow-hidden">
            <div className="lg:col-span-4 flex flex-col gap-4 overflow-hidden">
              <div className="bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden h-full">
                <div className="p-6 border-b border-slate-100 dark:border-slate-800">
                   <div className="relative group">
                      <Search className="absolute right-5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                      <input 
                        placeholder="ابحث بالاسم أو الموضوع..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full h-12 pr-12 pl-6 rounded-2xl bg-slate-50 dark:bg-slate-800 border-transparent focus:bg-white dark:focus:bg-slate-950 focus:border-primary/50 transition-all font-bold text-sm shadow-inner dark:text-white outline-none"
                      />
                   </div>
                </div>

                <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-2">
                  {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-4">
                      <Loader2 className="w-10 h-10 text-primary animate-spin" />
                      <p className="text-xs font-black text-slate-400 uppercase tracking-widest">تحميل المحادثات...</p>
                    </div>
                  ) : filteredTickets.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 px-6 opacity-40 text-center">
                      <Inbox className="w-16 h-16 mb-4 mx-auto" />
                      <p className="font-black text-sm uppercase tracking-widest">لا توجد محادثات</p>
                    </div>
                  ) : (
                    filteredTickets.map((ticket) => (
                      <motion.button
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        key={ticket.id}
                        onClick={() => handleSelectTicket(ticket)}
                        className={cn(
                          "w-full group p-4 rounded-3xl transition-all duration-300 text-right relative overflow-hidden flex flex-col gap-2",
                          selectedTicket?.id === ticket.id 
                            ? "bg-primary text-white shadow-xl shadow-primary/20" 
                            : "hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                        )}
                      >
                        <div className="flex items-center justify-between relative z-10">
                           <span className={cn("px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest", selectedTicket?.id === ticket.id ? "bg-white/20" : statusConfig[ticket.status].bgColor + " " + statusConfig[ticket.status].color)}>
                             {statusConfig[ticket.status].label}
                           </span>
                           <span className={cn("text-[9px] font-bold opacity-60", selectedTicket?.id === ticket.id ? "text-white" : "text-slate-400")}>
                             {new Date(ticket.last_message_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                           </span>
                        </div>
                        <h4 className={cn("font-black text-sm truncate tracking-tight transition-colors", selectedTicket?.id === ticket.id ? "text-white" : "text-slate-900 dark:text-white")}>{ticket.student?.full_name}</h4>
                        <p className={cn("text-[11px] font-bold mt-1 truncate transition-colors", selectedTicket?.id === ticket.id ? "text-white/80" : "text-slate-500 dark:text-slate-400")}>
                          {ticket.subject || "طلب دعم فني"} · {ticket.student?.grade_level}
                        </p>
                      </motion.button>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 flex gap-6 overflow-hidden max-h-full h-full relative">
              <div className={cn("flex flex-col bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl transition-all duration-500 w-full overflow-hidden absolute md:relative inset-0 z-0", selectedTicket ? "translate-x-0" : "translate-x-full md:translate-x-0", isSidebarOpen ? "hidden md:flex flex-[2.2]" : "flex flex-1")}>
                {!selectedTicket ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-12">
                     <div className="w-32 h-32 rounded-full bg-slate-50 dark:bg-slate-950/20 flex items-center justify-center mb-8 border-4 border-white dark:border-slate-800 shadow-xl"><MessageSquare className="w-16 h-16 text-slate-200" /></div>
                     <h2 className="text-3xl font-black text-slate-900 dark:text-white mb-4">بانتظار اختيار محادثة</h2>
                     <p className="text-slate-400 font-bold max-w-sm mx-auto">عند اختيار محادثة، ستتمكن من الرد على استفسار الطالب ورؤية تفاصيله.</p>
                  </div>
                ) : (
                  <>
                    <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md">
                      <div className="flex items-center gap-4 w-full sm:w-auto">
                         <Button onClick={() => setSelectedTicket(null)} variant="ghost" className="sm:hidden h-10 w-10 p-0 rounded-full shrink-0"><Reply className="w-4 h-4" /></Button>
                         <div className="w-12 h-12 rounded-2xl bg-primary flex items-center justify-center text-white font-black text-xl shadow-lg ring-4 ring-primary/10 shrink-0">
                            {selectedTicket.student?.full_name?.charAt(0)}
                         </div>
                         <div className="flex-1 min-w-0">
                            <h3 className="text-lg font-black text-slate-900 dark:text-white leading-tight truncate">{selectedTicket.student?.full_name}</h3>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">تذكرة #{selectedTicket.id.slice(0, 8)}</p>
                         </div>
                      </div>
                      <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
                        <Button onClick={handleResolve} className="bg-rose-600 hover:bg-rose-700 text-white h-11 px-6 rounded-2xl font-black shadow-lg shadow-rose-600/20 w-full sm:w-auto">إغلاق التذكرة</Button>
                        <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="w-11 h-11 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center shrink-0 transition-all hover:bg-slate-50 dark:hover:bg-slate-800"><Info className="w-5 h-5 text-slate-400" /></button>
                      </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar bg-slate-50/20 dark:bg-slate-950/20">
                      {messages.map((msg) => {
                        const isAdmin = msg.sender_role === 'admin' || msg.sender_role === 'teacher';
                        const isVoice = msg.message_type === 'voice';

                        return (
                          <div key={msg.id} className={cn("flex flex-col", isAdmin ? "items-end" : "items-start")}>
                            <div className={cn(
                              "max-w-[80%] px-5 py-4 rounded-[1.8rem] text-sm font-bold shadow-sm transition-all",
                              isAdmin 
                                ? "bg-primary text-white rounded-br-none shadow-primary/10" 
                                : "bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-100 dark:border-slate-800 rounded-bl-none shadow-slate-100/50"
                            )}>
                               {isVoice ? (
                                 <div className="flex items-center gap-4 min-w-[200px] py-1">
                                    <div className={cn("w-10 h-10 rounded-full flex items-center justify-center shrink-0", isAdmin ? "bg-white/20" : "bg-primary")}>
                                       <Headphones className={cn("w-5 h-5", isAdmin ? "text-white" : "text-primary")} />
                                    </div>
                                    <audio src={msg.message} controls className={cn("h-8 focus:outline-none", isAdmin ? "brightness-150" : "")} />
                                 </div>
                               ) : (
                                 <p className="whitespace-pre-wrap">{msg.message}</p>
                               )}
                            </div>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 px-2 uppercase tracking-widest font-mono shrink-0">
                                {new Date(msg.sent_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })} • {isAdmin ? "أنت" : "الطالب"}
                            </span>
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </div>

                    {(selectedTicket.status === 'open' || selectedTicket.status === 'in_progress') && (
                        <div className="p-6 border-t border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md">
                           <div className={cn("flex items-center gap-4 p-2 rounded-[2.5rem] border border-slate-100 dark:border-slate-800 shadow-inner group transition-all", isRecording ? "bg-rose-50 border-rose-200" : "bg-slate-50 dark:bg-slate-800/80")}>
                              
                              {isRecording ? (
                                 <div className="flex-1 flex items-center justify-between px-6 animate-pulse">
                                    <div className="flex items-center gap-3">
                                       <div className="w-3 h-3 rounded-full bg-rose-500" />
                                       <span className="text-sm font-black text-rose-600">جاري تسجيل الرد... {formatRecordTime(recordTime)}</span>
                                    </div>
                                    <button onClick={stopRecording} className="w-10 h-10 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all"><Square className="w-5 h-5" /></button>
                                 </div>
                              ) : (
                                <>
                                   <textarea 
                                     value={input}
                                     onChange={(e) => setInput(e.target.value)}
                                     onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                                     placeholder="اكتب ردك هنا..."
                                     className="flex-1 bg-transparent border-none focus:ring-0 focus:outline-none px-6 py-4 text-[13px] font-bold text-slate-900 dark:text-white resize-none min-h-[56px] max-h-[150px] custom-scrollbar"
                                     rows={1}
                                   />
                                   <div className="flex items-end gap-1.5 pb-2.5 px-2">
                                   <button 
                                        onClick={startRecording}
                                        className="w-11 h-11 rounded-full text-slate-400 hover:text-primary hover:bg-white dark:hover:bg-slate-700 transition-all flex items-center justify-center shrink-0"
                                      ><Mic className="w-5 h-5" /></button>
                                      <button 
                                        onClick={handleSend} 
                                        disabled={!input.trim() || sending} 
                                        className="w-11 h-11 rounded-full bg-primary hover:opacity-90 text-white shadow-xl flex items-center justify-center transition-all disabled:opacity-50 hover:scale-105 active:scale-95 shrink-0"
                                      >
                                         {sending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5 ltr:-rotate-45 rtl:rotate-45" />}
                                      </button>
                                   </div>
                                </>
                              )}
                           </div>
                        </div>
                      )
                    }
                  </>
                )}
              </div>

              <AnimatePresence>
                {isSidebarOpen && selectedTicket && (
                  <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: "100%", maxWidth: 340, opacity: 1 }} exit={{ width: 0, opacity: 0 }} className={cn("flex-none z-10 w-full md:w-auto h-full", "absolute md:relative right-0 inset-y-0")}>
                    <div className="h-full bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 p-8 overflow-y-auto no-scrollbar shadow-2xl">
                       <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-8 border-b border-slate-50 dark:border-slate-800 pb-4">معلومات الطالب</h3>
                       <div className="flex flex-col items-center text-center gap-4 mb-8">
                          <div className="w-24 h-24 rounded-3xl bg-primary flex items-center justify-center text-3xl font-black text-primary border-4 border-white dark:border-slate-800 shadow-2xl ring-8 ring-primary/5">
                             {selectedTicket.student?.full_name?.charAt(0)}
                          </div>
                          <div>
                             <h4 className="text-xl font-black text-slate-900 dark:text-white leading-tight">{selectedTicket.student?.full_name}</h4>
                             <div className="flex flex-col gap-1 mt-2">
                               <span className="text-[10px] font-black text-primary bg-primary px-3 py-1 rounded-full">{selectedTicket.student?.grade_level || "غير محدد"}</span>
                               <span className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">معرف الطالب: #{selectedTicket.student_id.slice(0, 8)}</span>
                             </div>
                          </div>
                       </div>
                       
                       <div className="space-y-6">
                          <IntelItem icon={Mail} label="البريد الإلكتروني" value={selectedTicket.student?.email} copyable />
                          <IntelItem icon={Phone} label="رقم الهاتف" value={selectedTicket.student?.phone} copyable dir="ltr" />
                          <IntelItem icon={Users} label="هاتف ولي الأمر" value={selectedTicket.student?.parent_phone} dir="ltr" />
                          <div className="grid grid-cols-2 gap-4 pt-6 border-t border-slate-100 dark:border-slate-800">
                             <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-700/50 hover:bg-white dark:hover:bg-slate-800 transition-colors group cursor-default">
                                <Wallet className="w-5 h-5 text-emerald-500 mb-3 group-hover:scale-110 transition-transform" />
                                <p className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">رصيد المحفظة</p>
                                <p className="font-black text-emerald-600 dark:text-emerald-500 tabular-nums text-sm mt-1">{selectedTicket.student?.wallet_balance || 0} ج.م</p>
                             </div>
                             <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-3xl border border-slate-100 dark:border-slate-700/50 hover:bg-white dark:hover:bg-slate-800 transition-colors group cursor-default">
                                <Calendar className="w-5 h-5 text-blue-500 mb-3 group-hover:scale-110 transition-transform" />
                                <p className="text-[8px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-1"><Sparkles className="w-2.5 h-2.5" /> تاريخ الانضمام</p>
                                <p className="font-black text-slate-600 dark:text-slate-400 text-[10px] mt-1.5 leading-none">{selectedTicket.student?.created_at ? new Date(selectedTicket.student.created_at).toLocaleDateString('ar-EG') : "-"}</p>
                             </div>
                          </div>
                          
                          <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                             <button className="w-full h-12 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-black text-[10px] uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-xl flex items-center justify-center gap-3">
                                <Reply className="w-4 h-4 rotate-180" /> مشاهدة ملف الطالب الكامل
                             </button>
                          </div>
                       </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="h-full bg-white dark:bg-slate-900 rounded-[2.5rem] border border-slate-200 dark:border-slate-800 shadow-2xl p-8 overflow-y-auto no-scrollbar">
             <div className="flex items-center justify-between mb-8 flex-row-reverse px-2">
                <div>
                   <h3 className="text-xl font-black text-slate-900 dark:text-white">إدارة الأسئلة الشائعة</h3>
                   <p className="text-xs text-slate-400 font-bold mt-1">قم بإضافة وتعديل الأسئلة التي تظهر للطلاب في واجهة الدعم.</p>
                </div>
             </div>
             <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                {faqs.map((faq) => (
                  <div key={faq.id} className="bg-slate-50 dark:bg-slate-800/50 rounded-3xl p-6 border border-slate-200 dark:border-slate-700/50 space-y-5 hover:bg-white dark:hover:bg-slate-800 transition-all hover:shadow-xl group">
                     <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                           <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform">
                              <HelpCircle className="w-5 h-5" />
                           </div>
                           <span className={cn("text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest", faq.is_active ? "bg-emerald-500/10 text-emerald-600" : "bg-slate-500/10 text-slate-500")}>
                             {faq.is_active ? "نشط" : "مخفي"}
                           </span>
                        </div>
                        <div className="flex gap-1.5">
                           <button onClick={() => { setEditingFAQ(faq); setFaqForm({ question: faq.question, answer: faq.answer, is_active: faq.is_active }); setIsFaqModalOpen(true); }} className="w-9 h-9 rounded-xl bg-white dark:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-indigo-600 transition-all border border-slate-100 dark:border-slate-600"><Info className="w-4 h-4" /></button>
                           <button onClick={() => handleDeleteFAQ(faq.id)} className="w-9 h-9 rounded-xl bg-white dark:bg-slate-700 flex items-center justify-center text-slate-400 hover:text-rose-500 transition-all border border-slate-100 dark:border-slate-600"><Trash2 className="w-4 h-4" /></button>
                        </div>
                     </div>
                     <div>
                        <h4 className="font-black text-slate-900 dark:text-white leading-tight mb-2 text-sm">{faq.question}</h4>
                        <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed">{faq.answer}</p>
                     </div>
                  </div>
                ))}
                {faqs.length === 0 && (
                  <div className="col-span-full py-20 text-center">
                    <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 border-2 border-dashed border-slate-200 dark:border-slate-700"><FileText className="w-8 h-8 text-slate-300" /></div>
                    <p className="font-black text-slate-400 uppercase tracking-widest">لا توجد أسئلة شائعة مضافة</p>
                  </div>
                )}
             </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {isFaqModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsFaqModalOpen(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="relative bg-white dark:bg-slate-900 w-full max-w-xl rounded-[3rem] shadow-2xl overflow-hidden border border-white/20">
               <div className="p-10 space-y-8">
                  <div className="text-right">
                    <h2 className="text-3xl font-black text-slate-900 dark:text-white">{editingFAQ ? "تعديل السؤال" : "إضافة سؤال جديد"}</h2>
                    <p className="text-xs text-slate-400 font-bold mt-1">أضف معلومات مفيدة ليراها الطلاب قبل التواصل معك.</p>
                  </div>
                  <div className="space-y-6">
                     <div className="space-y-2 text-right">
                        <label className="text-[10px] font-black text-slate-400 uppercase mr-4 tracking-widest">موضوع السؤال</label>
                        <Input value={faqForm.question} onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })} className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border-none font-bold text-slate-900 dark:text-white focus:ring-4 focus:ring-indigo-500/5" placeholder="اكتب السؤال هنا..." />
                     </div>
                     <div className="space-y-2 text-right">
                        <label className="text-[10px] font-black text-slate-400 uppercase mr-4 tracking-widest">الإجابة التفصيلية</label>
                        <textarea value={faqForm.answer} onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })} className="w-full min-h-[140px] p-6 bg-slate-50 dark:bg-slate-800/50 border-transparent rounded-3xl font-bold text-sm resize-none text-slate-900 dark:text-white focus:ring-4 focus:ring-indigo-500/5 outline-none" placeholder="اكتب الإجابة التي ستظهر للطالب..." />
                     </div>
                     <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 p-5 rounded-3xl flex-row-reverse border border-slate-100 dark:border-slate-800">
                        <label htmlFor="faq_active" className="text-sm font-black text-slate-700 dark:text-slate-300 cursor-pointer">تفعيل السؤال ليظهر للجميع</label>
                        <div className="relative inline-flex items-center cursor-pointer">
                          <input type="checkbox" checked={faqForm.is_active} onChange={(e) => setFaqForm({ ...faqForm, is_active: e.target.checked })} id="faq_active" className="sr-only peer" />
                          <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                        </div>
                     </div>
                  </div>
                  <div className="flex gap-4 pt-4">
                     <Button onClick={handleSaveFAQ} className="flex-[2] bg-indigo-600 hover:bg-indigo-700 text-white h-16 rounded-2xl font-black text-xl shadow-xl shadow-indigo-600/20">حفظ ونشر المراجعة</Button>
                     <Button onClick={() => setIsFaqModalOpen(false)} variant="outline" className="flex-1 h-16 px-8 rounded-2xl font-black text-slate-400 hover:text-rose-500 hover:border-rose-500 transition-all border-slate-200">إلغاء</Button>
                  </div>
               </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function IntelItem({ icon: Icon, label, value, copyable, dir }: any) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopied(true);
    toast.success("تم نسخ البيانات");
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="space-y-1.5 group cursor-pointer" onClick={copyable ? handleCopy : undefined}>
       <div className="flex items-center justify-between flex-row-reverse">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 flex-row-reverse"><Icon className="w-3.5 h-3.5" /> {label}</p>
          {copyable && value && <div className={cn("text-[9px] font-bold px-2 py-0.5 rounded transition-all", copied ? "bg-emerald-500 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-400 opacity-0 group-hover:opacity-100")}>{copied ? "تم النسخ" : "نسخ البيانات"}</div>}
       </div>
       <p className={cn("font-black text-slate-900 dark:text-white truncate text-right", dir === 'ltr' && "text-left tabular-nums")} dir="ltr">{value || "غير مسجل"}</p>
    </div>
  );
}
