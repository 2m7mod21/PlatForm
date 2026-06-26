"use client";

import { useRef, useState } from "react";
import { Loader2, Mic, Send, Square } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { submitAnswer } from "@/app/actions/forum";

function randomName(prefix: string, extension: string) {
  return `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
}

async function uploadVoiceFile(blob: Blob) {
  const supabase = createClient();
  const path = randomName("forum-voices", "webm");
  const candidates = ["payment_proofs", "support_attachments", "quizzes"];

  for (const bucket of candidates) {
    const { error } = await supabase.storage.from(bucket).upload(path, blob, {
      contentType: "audio/webm",
      upsert: false,
    });

    if (!error) {
      const { data } = supabase.storage.from(bucket).getPublicUrl(path);
      return data.publicUrl;
    }
  }

  throw new Error("تعذر رفع التسجيل الصوتي");
}

export function ForumReplyBox({
  questionId,
  allowRecording = false,
  placeholder = "اكتب الرد...",
  onSubmitted,
}: {
  questionId: string;
  allowRecording?: boolean;
  placeholder?: string;
  onSubmitted?: () => Promise<void> | void;
}) {
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordTime, setRecordTime] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        setAudioBlob(new Blob(audioChunksRef.current, { type: "audio/webm" }));
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start();
      setIsRecording(true);
      setRecordTime(0);
      timerRef.current = setInterval(() => setRecordTime((current) => current + 1), 1000);
    } catch {
      toast.error("لا يمكن الوصول إلى الميكروفون");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
  };

  const handleSubmit = async () => {
    if (!content.trim() && !audioBlob) {
      toast.error("اكتب الرد أولًا أو أضف تسجيلًا");
      return;
    }

    setIsSubmitting(true);
    try {
      let audioUrl: string | null = null;
      if (audioBlob) {
        audioUrl = await uploadVoiceFile(audioBlob);
      }

      const result = await submitAnswer({
        question_id: questionId,
        content,
        audio_url: audioUrl,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      setContent("");
      setAudioBlob(null);
      toast.success("تم إرسال الرد بنجاح");
      await onSubmitted?.();
    } catch (error: any) {
      toast.error(error?.message || "فشل إرسال الرد");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-card-border bg-card p-5 shadow-card-shadow">
      <h4 className="text-sm font-black text-foreground">إضافة رد جديد</h4>

      {audioBlob ? (
        <audio controls src={URL.createObjectURL(audioBlob)} className="h-10 w-full" />
      ) : null}

      {isRecording ? (
        <div className="flex items-center justify-between rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-rose-200">
          <span className="text-sm font-black">جارٍ التسجيل... {Math.floor(recordTime / 60)}:{String(recordTime % 60).padStart(2, "0")}</span>
          <button type="button" onClick={stopRecording} className="rounded-full bg-rose-500 p-3 text-white">
            <Square className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <textarea
        value={content}
        onChange={(event) => setContent(event.target.value)}
        rows={4}
        placeholder={placeholder}
        className="w-full resize-none rounded-2xl border border-card-border bg-background px-4 py-3 text-sm font-medium text-foreground placeholder:text-muted-foreground focus:outline-none shadow-inner"
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {allowRecording ? (
            <button
              type="button"
              onClick={startRecording}
              disabled={isRecording || isSubmitting}
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--muted)] px-4 py-3 text-sm font-black text-[var(--foreground)] hover:bg-[var(--accent)] transition-all active:scale-95 disabled:opacity-50"
            >
              <Mic className="h-4 w-4" />
              تسجيل
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-black text-primary-foreground shadow-lg shadow-primary/20 transition hover:opacity-90 active:scale-95 disabled:opacity-60"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4 rtl:-scale-x-100" />}
          {isSubmitting ? "جارٍ إرسال الرد..." : "إرسال الرد"}
        </button>
      </div>
    </div>
  );
}
