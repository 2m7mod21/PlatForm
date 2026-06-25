"use client";

import { useState, useEffect, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "./useAuth";
import { toast } from "sonner";

export interface SupportTicket {
  id: string;
  student_id: string;
  subject: string | null;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: string;
  assigned_to: string | null;
  last_message_at: string;
  resolved_at: string | null;
  created_at: string;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  sender_role: string;
  message: string;
  attachments: unknown[] | null;
  is_read: boolean;
  message_type?: string;
  sent_at: string;
}

export interface SupportFAQ {
  id: string;
  question: string;
  answer: string;
  is_active: boolean;
  display_order: number;
}

export function useSupport() {
  const { profile } = useAuth();
  const supabase = createClient();
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [faqs, setFaqs] = useState<SupportFAQ[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showClosureStatus, setShowClosureStatus] = useState(false);
  const [isMaintenance, setIsMaintenance] = useState(false);

  // Fetch Support Settings (Maintenance Mode)
  useEffect(() => {
    const checkStatus = async () => {
      const { data } = await supabase
        .from("support_settings")
        .select("value")
        .eq("key", "maintenance_mode")
        .single();
      if (data) {
        setIsMaintenance(data.value === true || data.value === "true");
      }
    };
    checkStatus();
  }, [supabase]);

  const fetchFaqs = useCallback(async () => {
    const { data } = await supabase
      .from("support_faqs")
      .select("*")
      .eq("is_active", true)
      .order("display_order", { ascending: true });
    if (data) setFaqs(data as SupportFAQ[]);
  }, [supabase]);

  const fetchMessages = useCallback(async (ticketId: string) => {
    try {
      const { data, error } = await supabase
        .from("support_messages")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("sent_at", { ascending: true });

      if (!error && data) {
        setMessages(data as SupportMessage[]);
        const unread = data.filter((m: any) => m.sender_role !== "student" && !m.is_read).length;
        setUnreadCount(unread);
      }
    } catch {}
  }, [supabase]);

  const fetchActiveTicket = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("student_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!error && data && (data.status === "open" || data.status === "in_progress")) {
      setTicket(data as SupportTicket);
      await fetchMessages(data.id);
    } else {
      setTicket(null);
      setMessages([]);
    }
    setLoading(false);
  }, [profile, supabase, fetchMessages]);

  const startChat = async () => {
    if (!profile) return null;
    setLoading(true);
    const { data, error } = await supabase
      .from('support_tickets')
      .insert({
        student_id: profile.id,
        subject: 'محادثة مباشرة',
        status: 'open',
        priority: 'medium'
      })
      .select()
      .single();
    
    setLoading(false);
    if (!error && data) {
      setTicket(data as SupportTicket);
      setMessages([]);
      return data.id;
    }
    return null;
  };

  const sendMessage = async (content: string, type: string = "text") => {
    if (!profile || !ticket) return;
    
    // Create optimistic message
    const tempId = `temp-${Date.now()}`;
    const optimisticMsg: SupportMessage = {
      id: tempId,
      ticket_id: ticket.id,
      sender_id: profile.id,
      sender_role: "student",
      message: content,
      is_read: false,
      message_type: type as any,
      sent_at: new Date().toISOString(),
      attachments: null
    };

    setMessages(prev => [...prev, optimisticMsg]);
    setSending(true);

    try {
      const payload: any = {
        ticket_id: ticket.id,
        sender_id: profile.id,
        sender_role: "student",
        message: content,
      };

      if (type !== "text") payload.message_type = type;

      supabase.from("support_messages").insert(payload).select().single().then(({ data, error }: any) => {
        if (error) {
           // If message_type failed, retry without it
           if (error.code === '42703') {
              delete payload.message_type;
              supabase.from("support_messages").insert(payload).select().single().then(({ data: retryData, error: retryError }: any) => {
                 if (retryError) {
                    toast.error("فشل إرسال الرسالة");
                    setMessages(p => p.filter(m => m.id !== tempId));
                 } else if (retryData) {
                    setMessages(p => p.map(m => m.id === tempId ? (retryData as SupportMessage) : m));
                 }
              });
           } else {
              toast.error("فشل إرسال الرسالة");
              setMessages(p => p.filter(m => m.id !== tempId));
           }
        } else if (data) {
           // Swap temp for real
           setMessages(p => p.map(m => m.id === tempId ? (data as SupportMessage) : m));
        }
      });

      // Background update
      supabase.from("support_tickets").update({ last_message_at: new Date().toISOString() }).eq("id", ticket.id);

    } catch {
      setMessages(p => p.filter(m => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  const sendVoice = async (blob: Blob) => {
    if (!profile || !ticket) return;
    setSending(true);
    try {
      const fileName = `voice_${Date.now()}.webm`;
      const filePath = `tickets/${ticket.id}/${fileName}`;
      await supabase.storage.from('support_attachments').upload(filePath, blob);
      const { data: { publicUrl } } = supabase.storage.from('support_attachments').getPublicUrl(filePath);
      await sendMessage(publicUrl, "voice");
    } catch (e) {
      console.error(e);
    } finally {
      setSending(false);
    }
  };

  const markAsRead = async () => {
    if (!profile || !ticket || unreadCount === 0) return;
    const { error } = await supabase.from("support_messages").update({ is_read: true }).eq("ticket_id", ticket.id).neq("sender_id", profile.id).eq("is_read", false);
    if (!error) {
      setUnreadCount(0);
      setMessages(m => m.map(msg => msg.sender_id !== profile.id ? { ...msg, is_read: true } : msg));
    }
  };

  const closeTicket = async () => {
    if (!ticket) return;
    const ticketId = ticket.id;
    
    const { error } = await supabase
      .from("support_tickets")
      .delete()
      .eq("id", ticketId)
      .eq("student_id", profile?.id ?? "");
    
    if (error) {
      console.error("closeTicket failed:", error);
      toast.error("فشل إغلاق المحادثة. حاول مرة أخرى.");
      return;
    }
    
    setTicket(null);
    setMessages([]);
    setUnreadCount(0);
    setShowClosureStatus(true);
  };

  useEffect(() => {
    if (!ticket || !profile) return;
    const tid = ticket.id;
    const channel = supabase.channel(`support-chat-${tid}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "support_messages", filter: `ticket_id=eq.${tid}` }, (payload: any) => {
        const nm = payload.new as SupportMessage;
        setMessages(prev => {
          if (prev.some(m => m.id === nm.id)) return prev;
          return [...prev, nm];
        });
        if (nm.sender_id !== profile.id) {
          setUnreadCount(c => c + 1);
        }
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "support_tickets", filter: `id=eq.${tid}` }, () => {
        setTicket(null); setMessages([]); setUnreadCount(0); setShowClosureStatus(true);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [ticket?.id, profile?.id, supabase]);

  useEffect(() => {
    fetchActiveTicket();
    fetchFaqs();
  }, [fetchActiveTicket, fetchFaqs]);

  return { 
    ticket, 
    messages, 
    faqs, 
    loading, 
    sending, 
    unreadCount, 
    showClosureStatus, 
    setShowClosureStatus, 
    isMaintenance,
    startChat, 
    sendMessage, 
    sendVoice, 
    markAsRead, 
    closeTicket, 
    fetchActiveTicket 
  };
}
