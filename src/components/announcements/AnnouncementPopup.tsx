"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Bell, X, ExternalLink, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import Link from "next/link";

type PopupAnnouncement = {
  id: string;
  title_ar: string;
  body_ar: string | null;
  action_url: string | null;
  metadata: {
    audience?: "all" | "grade" | "student";
    grade_level?: string | null;
    is_popup?: boolean;
  } | null;
};

// ── Storage keys ────────────────────────────────────────────────────────────
// Permanently dismissed (localStorage): never show again
const PERM_SEEN_KEY = "dismissed_popup_announcements_v1";
// Snoozed for this session (sessionStorage): show again next session
const SNOOZE_KEY = "snoozed_popup_announcements_v1";

function getPermanentlySeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(PERM_SEEN_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

function getSnoozedIds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(SNOOZE_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

/** Permanently dismiss – never shows again */
function dismissPermanently(id: string) {
  try {
    const seen = getPermanentlySeenIds();
    seen.add(id);
    localStorage.setItem(PERM_SEEN_KEY, JSON.stringify([...seen]));
  } catch {}
}

/** Snooze for this session – will re-appear next time the browser is opened */
function snoozeForSession(id: string) {
  try {
    const snoozed = getSnoozedIds();
    snoozed.add(id);
    sessionStorage.setItem(SNOOZE_KEY, JSON.stringify([...snoozed]));
  } catch {}
}

function isHidden(id: string): boolean {
  return getPermanentlySeenIds().has(id) || getSnoozedIds().has(id);
}

interface AnnouncementPopupProps {
  userId: string | undefined;
  gradeLevel: string | null | undefined;
}

export function AnnouncementPopup({ userId, gradeLevel }: AnnouncementPopupProps) {
  const [queue, setQueue] = useState<PopupAnnouncement[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const supabase = createClient();

  const fetchPopups = useCallback(async () => {
    if (!userId) return;

    let query = supabase
      .from("notifications")
      .select("id, title_ar, body_ar, action_url, metadata")
      .eq("type", "announcement")
      .order("created_at", { ascending: false })
      .limit(20);

    const { data, error } = await query;
    if (error || !data) return;

    const popups = (data as PopupAnnouncement[]).filter((n) => {
      if (!n.metadata?.is_popup) return false;
      if (isHidden(n.id)) return false;

      const audience = n.metadata?.audience;
      if (audience === "all") return true;
      if (audience === "grade" && n.metadata?.grade_level === gradeLevel) return true;
      return false;
    });

    // Also fetch announcements targeted at this specific student
    const { data: personalData } = await supabase
      .from("notifications")
      .select("id, title_ar, body_ar, action_url, metadata")
      .eq("type", "announcement")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(10);

    const personalPopups = ((personalData || []) as PopupAnnouncement[]).filter(
      (n) => n.metadata?.is_popup && !isHidden(n.id)
    );

    const allPopups = [...popups, ...personalPopups];
    const unique = allPopups.filter(
      (n, idx, arr) => arr.findIndex((x) => x.id === n.id) === idx
    );

    if (unique.length > 0) {
      setQueue(unique);
      setCurrentIndex(0);
      setVisible(true);
    }
  }, [userId, gradeLevel, supabase]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPopups();
    }, 1200);
    return () => clearTimeout(timer);
  }, [fetchPopups]);

  const current = queue[currentIndex];

  /** "حسنا" – permanent dismiss */
  const handleConfirm = () => {
    if (current) dismissPermanently(current.id);
    if (currentIndex < queue.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      setVisible(false);
    }
  };

  /** "ذكرني لاحقاً" – snooze for this session */
  const handleRemindLater = () => {
    if (current) snoozeForSession(current.id);
    if (currentIndex < queue.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      setVisible(false);
    }
  };

  /** X button → snooze all remaining */
  const handleCloseAll = () => {
    queue.forEach((n) => snoozeForSession(n.id));
    setVisible(false);
  };

  /** "تخطي الكل" → permanently dismiss all */
  const handleDismissAll = () => {
    queue.forEach((n) => dismissPermanently(n.id));
    setVisible(false);
  };

  const handlePrev = () => {
    if (currentIndex > 0) setCurrentIndex((i) => i - 1);
  };

  const handleNext = () => {
    if (currentIndex < queue.length - 1) setCurrentIndex((i) => i + 1);
  };

  return (
    <AnimatePresence>
      {visible && current && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9998] bg-black/50 backdrop-blur-sm"
            onClick={handleCloseAll}
          />

          {/* Modal */}
          <motion.div
            key={`popup-${current.id}`}
            initial={{ opacity: 0, scale: 0.88, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pointer-events-none"
          >
            <div
              className="pointer-events-auto relative w-full max-w-md bg-white dark:bg-slate-950 rounded-[2.5rem] shadow-2xl overflow-hidden border border-[var(--border)]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top accent bar */}
              <div className="h-1.5 w-full bg-gradient-to-r from-amber-400 via-orange-500 to-amber-400" />

              {/* Content */}
              <div className="p-7 rtl" dir="rtl">
                {/* Header */}
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                      <Bell className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest">
                        إعلان مهم
                      </p>
                      {queue.length > 1 && (
                        <p className="text-[9px] font-bold text-slate-400 mt-0.5">
                          {currentIndex + 1} / {queue.length}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={handleCloseAll}
                    className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center justify-center transition-all hover:scale-105 active:scale-95 shrink-0"
                    aria-label="إغلاق"
                    title="ذكرني لاحقاً"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Title */}
                <h2 className="text-xl font-black text-[var(--foreground)] leading-snug mb-3">
                  {current.title_ar}
                </h2>

                {/* Body */}
                {current.body_ar && (
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400 leading-relaxed mb-6">
                    {current.body_ar}
                  </p>
                )}

                {/* Action URL */}
                {current.action_url && (
                  <Link
                    href={current.action_url}
                    onClick={handleConfirm}
                    className="flex items-center gap-2 mb-6 text-sm font-black text-amber-500 hover:text-amber-600 transition-colors hover:underline"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" />
                    <span>{current.action_url}</span>
                  </Link>
                )}

                {/* Footer actions */}
                <div className="flex items-center justify-between gap-3">
                  {/* Prev / Next navigation when multiple */}
                  <div className="flex items-center gap-2">
                    {queue.length > 1 && (
                      <>
                        <button
                          onClick={handlePrev}
                          disabled={currentIndex === 0}
                          className={cn(
                            "w-9 h-9 rounded-xl flex items-center justify-center transition-all",
                            currentIndex === 0
                              ? "text-slate-300 dark:text-slate-700 cursor-not-allowed"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                          )}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={handleNext}
                          disabled={currentIndex === queue.length - 1}
                          className={cn(
                            "w-9 h-9 rounded-xl flex items-center justify-center transition-all",
                            currentIndex === queue.length - 1
                              ? "text-slate-300 dark:text-slate-700 cursor-not-allowed"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                          )}
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* "تخطي الكل" for multiple announcements */}
                    {queue.length > 1 && currentIndex < queue.length - 1 && (
                      <button
                        onClick={handleDismissAll}
                        className="h-10 px-4 rounded-xl text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                      >
                        تخطي الكل
                      </button>
                    )}

                    {/* "ذكرني لاحقاً" — snooze, re-appears next session */}
                    {currentIndex === queue.length - 1 && (
                      <button
                        onClick={handleRemindLater}
                        className="h-10 px-4 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-all"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        ذكرني لاحقاً
                      </button>
                    )}

                    {/* "حسنا" — permanently dismiss */}
                    <button
                      onClick={handleConfirm}
                      className="h-10 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-white font-black text-sm transition-all active:scale-95 shadow-lg shadow-amber-500/20"
                    >
                      {currentIndex < queue.length - 1 ? "التالي ←" : "حسنا"}
                    </button>
                  </div>
                </div>

                {/* Dots indicator for multiple */}
                {queue.length > 1 && (
                  <div className="flex items-center justify-center gap-1.5 mt-5">
                    {queue.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentIndex(i)}
                        className={cn(
                          "rounded-full transition-all",
                          i === currentIndex
                            ? "w-5 h-2 bg-amber-500"
                            : "w-2 h-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300"
                        )}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
