"use client";

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  ChevronRight,
  ChevronLeft,
  PlayCircle,
  Video,
  FileText,
  BrainCircuit,
  CheckCircle2,
  Lock,
  Search,
  MessageSquare,
  Info,
  Download,
  Loader2,
  Layout,
  Eye,
  Clock,
  ExternalLink,
  ChevronDown,
  BarChart2,
  X,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useSidebar } from "@/components/providers/SidebarContext";
import { ExamPlayer } from "@/components/quiz/ExamPlayer";
import { markContentAsCompleted } from "@/app/actions/progress";
import { YouTubePlayer } from "@/components/video/YouTubePlayer";
import { saveProgress } from "@/components/video/VideoProgressStore";
import Link from "next/link";
import { buildScopedCacheKey, readClientCache, writeClientCache } from "@/lib/client-cache";

const LEARN_CACHE_TTL = 30_000; // 30 seconds for background refresh logic

// ─── View / Completion Tracking Constants ────────────────────────────────
// A "view" is counted when student watches ≥ 40% of the video duration.
const VIEW_THRESHOLD_PERCENT = 0.4;
// A video lesson is marked COMPLETED when student watches ≥ 50%.
const COMPLETION_THRESHOLD_PERCENT = 0.5;

export default function CourseLearnPage() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { profile } = useAuth();
  const supabase = createClient();
  const { isPlatformSidebarCollapsed, togglePlatformSidebar } = useSidebar();

  // ── Cache Key (scoped per course + user) ─────────────────────────────────
  const cacheKey = buildScopedCacheKey(`course-learn:${id}`, profile?.id);

  // ── Core State ────────────────────────────────────────────────────────────
  const [course, setCourse] = useState<any>(null);
  const [lessons, setLessons] = useState<any[]>([]);
  const [activeItem, setActiveItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});
  const [attemptedQuizIds, setAttemptedQuizIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"overview" | "resources" | "qa">("overview");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [quizAttemptsData, setQuizAttemptsData] = useState<Record<string, any>>({});
  const [completedContentIds, setCompletedContentIds] = useState<Set<string>>(new Set());
  const [isSidebarCompact, setIsSidebarCompact] = useState(false);
  const [isEnrolled, setIsEnrolled] = useState(false);

  // Auto-collapse sidebar on smaller screens initially
  useEffect(() => {
    if (typeof window !== "undefined") {
      const w = window.innerWidth;
      if (w < 768) {
        setIsSidebarCollapsed(true);
        setIsSidebarCompact(false);
      } else if (w <= 1280) { // ~1060px goes here
        setIsSidebarCollapsed(false);
        setIsSidebarCompact(true);
      }
    }
  }, []);

  // ── New: Expanded lesson details panel (per item id) ─────────────────────
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  // ── New: View tracking per content id  ───────────────────────────────────
  // Map: contentId → { views: number, maxViews: number|null, viewLimitEnabled: boolean }
  const [viewData, setViewData] = useState<Record<string, { views: number; max_views: number | null; view_limit_enabled: boolean }>>({});

  // Tracks if 40% view threshold was hit for current video playback session
  const viewCountedRef = useRef<Set<string>>(new Set());
  // Tracks if 50% completion threshold was hit (to avoid duplicate markAsDone calls)
  const completionTrackedRef = useRef<Set<string>>(new Set());

  // ── Auto-fetched video durations from YouTube API ─────────────────────────
  // Map: contentId → durationSeconds (received via onDurationReady callback)
  const [realDurationMap, setRealDurationMap] = useState<Record<string, number>>({});

  // ── Per-session watch time tracking ──────────────────────────────────────
  // Persisted in localStorage so it survives page refreshes.
  const WATCH_TIME_KEY = `watchTime_${id}`;
  const [watchTimeMap, setWatchTimeMap] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const stored = localStorage.getItem(WATCH_TIME_KEY);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  // Persist watchTimeMap to localStorage whenever it changes
  useEffect(() => {
    if (typeof window !== "undefined" && id) {
      try { localStorage.setItem(`watchTime_${id}`, JSON.stringify(watchTimeMap)); } catch { }
    }
  }, [watchTimeMap, id]);

  // Save active lesson ID to localStorage + URL param so refresh restores it
  useEffect(() => {
    if (!activeItem?.id || !id || typeof window === "undefined") return;
    try { localStorage.setItem(`lastLesson_${id}`, activeItem.id); } catch { }
    // Update URL silently (no page reload)
    const url = new URL(window.location.href);
    url.searchParams.set("lesson", activeItem.id);
    window.history.replaceState({}, "", url.toString());
  }, [activeItem?.id, id]);

  // ── Parent lesson of current item ─────────────────────────────────────────
  const activeParentLesson = useMemo(() => {
    if (!activeItem) return null;
    return lessons.find((l) => l.lesson_contents?.some((c: any) => c.id === activeItem.id));
  }, [activeItem, lessons]);


  // ── Mark content completed in DB ──────────────────────────────────────────
  const markAsDone = useCallback(
    async (contentId: string) => {
      if (!id || !profile || completedContentIds.has(contentId)) return;
      const parentLesson = lessons.find((l) =>
        l.lesson_contents?.some((c: any) => c.id === contentId)
      );
      if (parentLesson) {
        await markContentAsCompleted(id as string, parentLesson.id, contentId);
        setCompletedContentIds((prev) => new Set([...prev, contentId]));
      }
    },
    [id, profile, lessons, completedContentIds]
  );

  // PDF is marked done immediately on open.
  // Videos are marked done only when 50% watched (see handleVideoProgress).
  useEffect(() => {
    if (!activeItem || !id || !profile) return;
    if (activeItem.content_type === "pdf") {
      markAsDone(activeItem.id);
    }
    // Reset per-session completion tracker when switching videos
    if (activeItem.content_type === "video") {
      completionTrackedRef.current.delete(activeItem.id);
    }
  }, [activeItem, id, profile, markAsDone]);

  // ── Count a video view (called when 40% watched) ──────────────────────────
  const countVideoView = useCallback(
    async (contentId: string) => {
      // Robust check: profile must exist and have an ID to count a view
      if (!profile?.id || viewCountedRef.current.has(contentId)) return;
      viewCountedRef.current.add(contentId);

      // Check if view limit is enabled and not exceeded
      const vd = viewData[contentId];
      if (vd?.view_limit_enabled && vd.max_views !== null && vd.views >= vd.max_views) {
        // Do not count — already at limit
        return;
      }

      // Upsert into video_views table
      await supabase.from("video_views").upsert(
        {
          student_id: profile.id,
          content_id: contentId,
          viewed_at: new Date().toISOString(),
        },
        { onConflict: "student_id,content_id,view_date" }
      );

      // Update local state
      setViewData((prev) => ({
        ...prev,
        [contentId]: {
          ...prev[contentId],
          views: (prev[contentId]?.views ?? 0) + 1,
        },
      }));
    },
    [profile, viewData, supabase]
  );

  // ── Check if current video is view-limit blocked ───────────────────────────
  const isViewLimitBlocked = useMemo(() => {
    if (!activeItem || activeItem.content_type !== "video") return false;
    const vd = viewData[activeItem.id];
    if (!vd?.view_limit_enabled) return false;
    if (vd.max_views === null) return false;
    return vd.views >= vd.max_views;
  }, [activeItem, viewData]);

  // ── Apply cached/fetched payload to state ────────────────────────────────
  const applyPayload = useCallback((payload: {
    course: any;
    lessons: any[];
    completedContentIds: string[];
    attemptedQuizIds: string[];
    quizAttemptsData: Record<string, any>;
    viewData: Record<string, any>;
    isEnrolled: boolean;
  }) => {
    setCourse(payload.course);
    setLessons(payload.lessons);
    setCompletedContentIds(new Set(payload.completedContentIds));
    setAttemptedQuizIds(new Set(payload.attemptedQuizIds));
    setQuizAttemptsData(payload.quizAttemptsData);
    setViewData(payload.viewData);
    setIsEnrolled(payload.isEnrolled);

    // Restore last viewed lesson
    if (payload.lessons.length > 0) {
      const allItems = payload.lessons.flatMap((l: any) => l.lesson_contents || []);
      const lessonIdFromUrl = typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("lesson")
        : null;
      
      const lastLessonId = lessonIdFromUrl ||
        (typeof window !== "undefined" ? localStorage.getItem(`lastLesson_${payload.course?.id}`) : null);
      
      const restored = lastLessonId ? allItems.find((i: any) => i.id === lastLessonId) : null;
      const firstUnlocked = allItems.find((i: any) => !i.isLocked);
      const target = restored || firstUnlocked || allItems[0];
      
      if (target) {
        setActiveItem((prev: any) => {
          // If we already have an active item and it's the same as the target, 
          // don't update to avoid unnecessary re-renders (and video restarts)
          if (prev?.id === target.id) return prev;
          return target;
        });
      }

      // Auto-expand the chapter that contains the active item
      const parentChapterId = payload.lessons.find((l: any) =>
        l.lesson_contents?.some((c: any) => c.id === target?.id)
      )?.id;
      
      if (parentChapterId) {
        setExpandedChapters(prev => {
          if (prev[parentChapterId]) return prev;
          return { ...prev, [parentChapterId]: true };
        });
      }
    }
  }, []);

  // ── Fetch all data ─────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    if (!id) return;
    const currentProfileId = profile?.id;

    // Declare these here so they're in scope for the final payload
    let compSet = new Set<string>();
    let vdMap: Record<string, any> = {};

    try {
      const { data: courseData } = await supabase
        .from("courses")
        .select("*")
        .eq("id", id)
        .single();
      setCourse(courseData);

      const { data: lessonsData, error: lessonsError } = await supabase
        .from("lessons")
        .select(`*, lesson_contents (*)`)
        .eq("course_id", id)
        .order("order_index", { ascending: true });

      if (lessonsError) {
        console.error("Lessons fetch error:", lessonsError.message, lessonsError.details);
      }
      if (!lessonsData) {
        setLessons([]);
        return;
      }

      // Enrollment Check
      let enrolled = false;
      if (currentProfileId) {
        const { data: enrollment } = await supabase
          .from("enrollments")
          .select("id")
          .eq("student_id", currentProfileId)
          .eq("course_id", id)
          .maybeSingle();
        enrolled = !!enrollment;
      }
      setIsEnrolled(enrolled);

      // Progress
      if (currentProfileId) {
        const { data: progressData } = await supabase
          .from("lesson_progress")
          .select("content_id")
          .eq("student_id", currentProfileId);
        compSet = new Set<string>((progressData || []).map((p: any) => p.content_id));
        setCompletedContentIds(compSet);
      }

      // Quiz attempts
      const allContents = lessonsData.flatMap((l: any) => l.lesson_contents || []);
      const quizIds = allContents
        .filter((c: any) => c.content_type === "quiz" && c.quiz_id)
        .map((c: any) => c.quiz_id as string);
      const attemptedSet = new Set<string>();
      const attemptsMap: Record<string, any> = {};

      if (quizIds.length > 0 && currentProfileId) {
        const { data: attemptsData } = await supabase
          .from("quiz_attempts")
          .select("*")
          .eq("student_id", currentProfileId)
          .in("quiz_id", quizIds);
        (attemptsData || []).forEach((a: any) => {
          attemptedSet.add(a.quiz_id);
          attemptsMap[a.quiz_id] = a;
        });
      }

      setAttemptedQuizIds(attemptedSet);
      setQuizAttemptsData(attemptsMap);

      // Video view counts per content
      if (currentProfileId) {
        const videoContentIds = allContents
          .filter((c: any) => c.content_type === "video")
          .map((c: any) => c.id);
        if (videoContentIds.length > 0) {
          const { data: viewsData } = await supabase
            .from("video_views")
            .select("content_id")
            .eq("student_id", currentProfileId)
            .in("content_id", videoContentIds);

          const viewCounts: Record<string, number> = {};
          (viewsData || []).forEach((v: any) => {
            viewCounts[v.content_id] = (viewCounts[v.content_id] || 0) + 1;
          });

          // Build viewData map (max_views / view_limit_enabled come from lesson_contents columns)
          allContents
            .filter((c: any) => c.content_type === "video")
            .forEach((c: any) => {
              vdMap[c.id] = {
                views: viewCounts[c.id] || 0,
                max_views: c.max_views ?? null,
                view_limit_enabled: c.view_limit_enabled ?? false,
              };
            });
          setViewData(vdMap);
        }
      }

      // Lock logic
      let pendingMandatoryQuiz = false;
      const sorted = lessonsData.map((l: any) => ({
        ...l,
        lesson_contents: (l.lesson_contents || [])
          .sort((a: any, b: any) => a.order_index - b.order_index)
          .map((c: any) => {
            let isLocked = pendingMandatoryQuiz;

            // If not enrolled and not a preview, it's locked
            if (!enrolled && !c.is_free_preview) {
              isLocked = true;
            }

            if (c.is_mandatory && c.content_type === "quiz" && !attemptedSet.has(c.quiz_id)) {
              pendingMandatoryQuiz = true;
            }
            return { ...c, isLocked };
          }),
      }));

      const payload = {
        course: courseData,
        lessons: sorted,
        completedContentIds: Array.from(compSet),
        attemptedQuizIds: Array.from(attemptedSet),
        quizAttemptsData: attemptsMap,
        viewData: vdMap,
        isEnrolled: enrolled,
      };

      applyPayload(payload);
      writeClientCache(cacheKey, payload);
    } catch (err) {
      console.error("fetchData error:", err);
    } finally {
      setLoading(false);
    }
  }, [id, profile, supabase, cacheKey, applyPayload]);

  useEffect(() => {
    if (!id) return;

    // 1. Try to load from cache first (instant display)
    const cached = readClientCache<any>(cacheKey, LEARN_CACHE_TTL);
    if (cached.data) {
      applyPayload(cached.data);
      setLoading(false);
      // 2. Refresh in background while showing cached data
      void fetchData();
    } else {
      // 3. No cache — fetch from network
      void fetchData();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, profile?.id]); // cacheKey & fetchData intentionally omitted to avoid re-fetch loops

  // ── Sidebar / Chapter helpers ─────────────────────────────────────────────
  const toggleChapter = (chapterId: string) => {
    setExpandedChapters((prev) => ({ ...prev, [chapterId]: !prev[chapterId] }));
  };

  const filteredLessons = useMemo(() => {
    if (!searchQuery) return lessons;
    return lessons
      .map((lesson) => ({
        ...lesson,
        lesson_contents: lesson.lesson_contents.filter((content: any) =>
          content.title.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      }))
      .filter((lesson) => lesson.lesson_contents.length > 0);
  }, [lessons, searchQuery]);

  const allFlatItems = useMemo(() => lessons.flatMap((l) => l.lesson_contents), [lessons]);
  const currentIndex = useMemo(
    () => allFlatItems.findIndex((i) => i.id === activeItem?.id),
    [allFlatItems, activeItem]
  );
  const nextItem = allFlatItems[currentIndex + 1];
  const prevItem = allFlatItems[currentIndex - 1];

  const countItems = useMemo(
    () => allFlatItems.filter((i) => i.content_type !== "quiz"),
    [allFlatItems]
  );
  const totalLessons = countItems.length;
  const completedLessons = countItems.filter((item: any) =>
    completedContentIds.has(item.id)
  ).length;
  const progressPercent =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  // ── Open an item in the player and reset view counter ─────────────────────
  const openItem = (item: any) => {
    if (item.isLocked) return;
    setActiveItem(item);
    setExpandedItemId(null); // close details panel when opening
    // Reset view-counted flag for new video
    viewCountedRef.current.delete(item.id);
  };

  // ── Toggle lesson details panel ────────────────────────────────────────────
  const toggleItemDetails = (itemId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedItemId((prev) => (prev === itemId ? null : itemId));
  };

  // ── Progress handler from player ─────────────────────────────────────────
  // • At 40%: count a "view" in video_views table
  // • At 50%: mark lesson as completed in lesson_progress table
  const handleVideoProgress = useCallback(
    (seconds: number, contentId: string, durationSeconds: number) => {
      if (durationSeconds <= 0) return;
      const pct = seconds / durationSeconds;

      // Count view at 40%
      if (pct >= VIEW_THRESHOLD_PERCENT) {
        countVideoView(contentId);
      }

      // Mark as done at 50% (only once per session)
      if (pct >= COMPLETION_THRESHOLD_PERCENT && !completionTrackedRef.current.has(contentId)) {
        completionTrackedRef.current.add(contentId);
        markAsDone(contentId);
      }
    },
    [countVideoView, markAsDone]
  );

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading)
    return (
      <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-[#07090F]">
        <div className="relative">
          <Loader2 className="w-16 h-16 animate-spin text-[#3B82F6]" />
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full animate-pulse">
            <div className="w-8 h-8 bg-blue-500/20 blur-xl" />
          </div>
        </div>
        <p className="mt-6 text-[#8896B3] font-black animate-pulse tracking-widest text-[10px] uppercase">
          جاري تحضير المادة العلمية...
        </p>
      </div>
    );

  const activeItemCompleted =
    activeItem &&
    (completedContentIds.has(activeItem.id) ||
      (activeItem.content_type === "quiz" && attemptedQuizIds.has(activeItem.quiz_id)));

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col bg-[#07090F] rtl relative z-10 h-[100dvh] lg:h-[100vh] w-full overflow-hidden" dir="rtl">

      {/* ─── TOP HEADER ──────────────────────────────────────────────────── */}
      <header className="h-16 bg-[#0B0F1A] border-b border-white/5 flex items-center justify-between px-6 shrink-0 relative z-50">
        <div className="flex items-center gap-6">
          <button
            onClick={() => router.back()}
            className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-[#8896B3] hover:bg-white/10 transition-all border border-white/5"
          >
            <ChevronRight size={20} />
          </button>
          <div className="flex flex-col">
            <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest mb-0.5">
              أكاديمية مستر أحمد سامي
            </span>
            <h1 className="text-sm font-black text-white truncate max-w-[150px] sm:max-w-[250px] lg:max-w-[400px]">
              {course?.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex flex-col items-end gap-1.5 me-4">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black text-[#8896B3]">تقدمك في الدورة</span>
              <span className="text-[10px] font-black text-blue-500">{progressPercent}%</span>
            </div>
            <div className="w-48 h-1.5 bg-white/5 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]"
              />
            </div>
          </div>
          <button
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center transition-all border border-white/5",
              isSidebarCollapsed ? "bg-blue-500 text-white" : "bg-white/5 text-[#8896B3]"
            )}
          >
            <Layout size={20} />
          </button>
        </div>
      </header>

      {/* ─── MAIN LAYOUT ─────────────────────────────────────────────────── */}
      <div className="flex-1 flex overflow-hidden relative">

        {/* ─── MAIN CONTENT ────────────────────────────────────────────── */}
        <main className="flex-1 flex flex-col min-w-0 bg-[#07090F] relative z-10 no-scrollbar overflow-y-auto">

          {/* ── FREE PREVIEW BANNER ── */}
          {!isEnrolled && (
            <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-3 flex items-center justify-between shrink-0">
               <p className="text-amber-500 text-[10px] font-black uppercase tracking-widest flex items-center gap-2">
                  <Lock size={14} /> أنت تشاهد نسخة المعاينة المجانية. اشترك لفتح كافة الدروس.
               </p>
               <Link href={`/courses/${id}`}>
                 <Button className="h-8 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-black shadow-lg shadow-amber-500/20">اشترك الآن</Button>
               </Link>
            </div>
          )}

          {/* ── VIDEO PLAYER — with padding on all sides ── */}
          <div className={cn("w-full px-2 sm:px-5 pt-2 sm:pt-5", activeItem?.content_type === "quiz" ? "flex-1 pb-2 sm:pb-5" : "pb-3")}>
            <div className={cn("w-full bg-black rounded-2xl overflow-hidden shadow-2xl flex flex-col", activeItem?.content_type === "quiz" ? "h-full border border-white/10" : "")}
              style={activeItem?.content_type === "quiz" ? {} : { aspectRatio: "16/9", maxHeight: "68vh" }}
            >
              {activeItem?.content_type === "video" ? (
                isViewLimitBlocked ? (
                  /* View limit reached overlay */
                  <div className="w-full h-full flex flex-col items-center justify-center gap-5 bg-[#080B14]">
                    <div className="w-20 h-20 bg-red-500/10 border border-red-500/20 rounded-3xl flex items-center justify-center">
                      <AlertCircle size={38} className="text-red-400" />
                    </div>
                    <div className="text-center space-y-2 max-w-xs">
                      <h3 className="text-white font-black text-lg">تجاوزت حد المشاهدات</h3>
                      <p className="text-[#8896B3] text-xs font-bold leading-relaxed">
                        لقد وصلت إلى الحد الأقصى المسموح به لمشاهدة هذا الفيديو (
                        {viewData[activeItem.id]?.max_views} مشاهدات). تواصل مع الأستاذ.
                      </p>
                    </div>
                  </div>
                ) : (
                  <YouTubePlayer
                    videoUrl={activeItem.video_url}
                    onDurationReady={(durationSeconds) => {
                      // Auto-save real duration from YouTube for this content item
                      setRealDurationMap(prev => ({ ...prev, [activeItem.id]: durationSeconds }));
                      // Optionally update DB silently (fire-and-forget)
                      supabase
                        .from("lesson_contents")
                        .update({ video_duration_seconds: durationSeconds })
                        .eq("id", activeItem.id)
                        .then(() => { });
                    }}
                    onProgress={(seconds) => {
                      const dur = realDurationMap[activeItem.id] || activeItem.video_duration_seconds || 0;
                      // Track watch time for details panel
                      setWatchTimeMap(prev => ({ ...prev, [activeItem.id]: Math.round(seconds) }));
                      handleVideoProgress(seconds, activeItem.id, dur);
                    }}
                    onEnded={() => {
                      markAsDone(activeItem.id);
                      countVideoView(activeItem.id);
                      if (nextItem) setTimeout(() => openItem(nextItem), 1500);
                    }}
                    watermarkName={profile?.full_name || undefined}
                    watermarkPhone={profile?.phone || undefined}
                  />
                )
              ) : activeItem?.content_type === "quiz" ? (
                activeItemCompleted ? (
                  <div className="w-full h-full bg-[#080B14] flex items-center justify-center p-8">
                    <div className="max-w-xl w-full bg-[#0C121E] rounded-[2.5rem] border border-white/5 p-8 text-center space-y-6 shadow-2xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 blur-[100px] -mr-32 -mt-32" />
                      <div className="relative space-y-3">
                        <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-3xl mx-auto flex items-center justify-center">
                          <CheckCircle2 size={32} className="text-emerald-500" />
                        </div>
                        <h2 className="text-xl font-black text-white">لقد أتممت هذا الاختبار بنجاح</h2>
                        <p className="text-xs text-[#8896B3] font-bold">يمكنك مراجعة أدائك وتفاصيل إجاباتك من هنا</p>
                      </div>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {[
                          { label: "النسبة", val: `${quizAttemptsData[activeItem.quiz_id]?.percentage || 0}%`, color: "text-blue-500" },
                          { label: "درجتك", val: quizAttemptsData[activeItem.quiz_id]?.total_score || 0, color: "text-white" },
                          { label: "صحيح", val: Object.values(quizAttemptsData[activeItem.quiz_id]?.question_results || {}).filter((r: any) => r.is_correct).length, color: "text-emerald-500" },
                          { label: "إجمالي", val: Object.keys(quizAttemptsData[activeItem.quiz_id]?.question_results || {}).length, color: "text-white" },
                        ].map((stat) => (
                          <div key={stat.label} className="bg-white/5 border border-white/5 p-3 rounded-2xl space-y-1">
                            <p className="text-[9px] font-black text-[#8896B3] uppercase tracking-widest">{stat.label}</p>
                            <p className={cn("text-lg font-black", stat.color)}>{stat.val}</p>
                          </div>
                        ))}
                      </div>
                      <Button
                        onClick={() => router.push(`/quizzes/${activeItem.quiz_id}/results?attemptId=${quizAttemptsData[activeItem.quiz_id]?.id}`)}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-black h-11 px-6 rounded-2xl shadow-xl shadow-blue-500/20 gap-2"
                      >
                        <Eye size={16} /> عرض تفاصيل الإجابات
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full bg-[#080B14] flex flex-col">
                    <ExamPlayer
                      quizId={activeItem.quiz_id}
                      onComplete={() => { markAsDone(activeItem.id); fetchData(); }}
                    />
                  </div>
                )
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center space-y-5 bg-gradient-to-b from-[#0C121E] to-[#07090F] p-8 text-center">
                  <div className="w-20 h-20 bg-white/5 rounded-3xl flex items-center justify-center border border-white/10">
                    <FileText size={40} className="text-blue-500" />
                  </div>
                  <div className="max-w-md space-y-2">
                    <h2 className="text-xl font-black text-white leading-tight">{activeItem?.title}</h2>
                    <p className="text-xs text-[#8896B3] font-bold leading-relaxed">
                      هذا المورد متاح للتحميل والدراسة أوفلاين.
                    </p>
                  </div>
                  <Button asChild className="bg-[#3B82F6] hover:bg-[#2563EB] text-white font-black rounded-xl px-10 h-12 shadow-xl shadow-blue-500/20 group">
                    <a href={activeItem?.pdf_url} target="_blank" rel="noopener noreferrer">
                      <Download size={18} className="me-2 transition-transform group-hover:translate-y-0.5" />
                      تحميل الملف (PDF)
                    </a>
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* ── Details & Navigation — with side padding ── */}
          {activeItem?.content_type !== "quiz" && (
            <div className="flex-1 flex flex-col px-3 sm:px-5 pb-8 pt-2">

            {/* Nav row */}
            <div className="flex items-center justify-between mb-6 pb-5 border-b border-white/5 gap-2 sm:gap-4">
              <div className="space-y-1 min-w-0 flex-1">
                <h1 className="text-lg sm:text-xl font-black text-white tracking-tight leading-loose sm:leading-none truncate">
                  {activeItem?.title}
                </h1>
                <p className="text-xs text-[#8896B3] font-bold flex items-center gap-2 flex-wrap">
                  <span className="truncate max-w-[120px] sm:max-w-none">{course?.title}</span>
                  <span className="w-1 h-1 bg-white/20 rounded-full shrink-0" />
                  <span className="truncate max-w-[120px] sm:max-w-none">{activeParentLesson?.title}</span>
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 sm:gap-3 shrink-0">
                <Button
                  variant="outline"
                  disabled={!prevItem}
                  onClick={() => openItem(prevItem)}
                  className="h-8 sm:h-9 px-2.5 sm:px-4 rounded-xl border-white/5 bg-white/5 text-[#8896B3] hover:text-white text-xs w-full sm:w-auto"
                >
                  <ChevronRight size={16} className="sm:me-1" />
                  <span className="sm:inline">السابق</span>
                </Button>
                <Button
                  disabled={!nextItem}
                  onClick={() => openItem(nextItem)}
                  className="h-8 sm:h-9 px-2.5 sm:px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20 text-xs w-full sm:w-auto mt-2 sm:mt-0"
                >
                  <span className="sm:inline">التالي</span>
                  <ChevronLeft size={16} className="sm:ms-1" />
                </Button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex-1 flex flex-col">
              <div className="flex items-center gap-4 sm:gap-8 mb-6 overflow-x-auto no-scrollbar pb-2 whitespace-nowrap">
                {[
                  { id: "overview", label: "نظرة عامة", icon: Info },
                  { id: "resources", label: "المصادر", icon: Download },
                  { id: "qa", label: "الأسئلة", icon: MessageSquare },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={cn(
                      "flex items-center gap-2 py-2 text-xs font-black transition-all relative",
                      activeTab === tab.id ? "text-white" : "text-[#8896B3] hover:text-white"
                    )}
                  >
                    <tab.icon size={15} className={cn(activeTab === tab.id ? "text-blue-500" : "")} />
                    {tab.label}
                    {activeTab === tab.id && (
                      <motion.div
                        layoutId="activeTabBadge"
                        className="absolute -bottom-2 inset-x-0 h-0.5 bg-blue-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]"
                      />
                    )}
                  </button>
                ))}
              </div>

              <div className="flex-1">
                {/* Overview Tab */}
                {activeTab === "overview" && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
                    {/* Video view stats if video */}
                    {activeItem?.content_type === "video" && (
                      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                        {[
                          {
                            icon: Eye,
                            label: "مشاهداتك",
                            val: viewData[activeItem.id]?.views ?? 0,
                            color: "text-blue-400",
                          },
                          {
                            icon: BarChart2,
                            label: "الحد الأقصى",
                            val: viewData[activeItem.id]?.view_limit_enabled
                              ? viewData[activeItem.id]?.max_views ?? "—"
                              : "غير محدود",
                            color: "text-white",
                          },
                          {
                            icon: Clock,
                            label: "مدة الفيديو",
                            val: (() => {
                              const dur = realDurationMap[activeItem.id] || activeItem.video_duration_seconds;
                              if (!dur) return "—";
                              const m = Math.floor(dur / 60);
                              const s = dur % 60;
                              return `${m}:${String(s).padStart(2, "0")} دق`;
                            })(),
                            color: "text-emerald-400",
                          },
                          {
                            icon: PlayCircle,
                            label: "شاهدته الآن",
                            val: (() => {
                              const wt = watchTimeMap[activeItem.id] ?? 0;
                              if (wt === 0) return "لم تبدأ";
                              const m = Math.floor(wt / 60);
                              const s = wt % 60;
                              return `${m}:${String(s).padStart(2, "0")} دق`;
                            })(),
                            color: "text-purple-400",
                          },
                          {
                            icon: CheckCircle2,
                            label: "حالة الدرس",
                            val: completedContentIds.has(activeItem.id) ? "مكتمل" : "قيد التشغيل",
                            color: completedContentIds.has(activeItem.id)
                              ? "text-emerald-400"
                              : "text-yellow-400",
                          },
                        ].map((stat) => (
                          <div
                            key={stat.label}
                            className="p-4 rounded-2xl bg-white/[0.03] border border-white/5 hover:bg-white/[0.05] transition-all group flex items-center gap-3"
                          >
                            <stat.icon
                              className={cn(
                                "w-7 h-7 shrink-0 transition-transform group-hover:scale-110",
                                stat.color
                              )}
                            />
                            <div>
                              <p className="text-[9px] font-black text-[#8896B3] uppercase tracking-widest">
                                {stat.label}
                              </p>
                              <p className={cn("text-sm font-black", stat.color)}>{stat.val}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="p-6 rounded-3xl bg-gradient-to-br from-white/5 to-transparent border border-white/5 space-y-3">
                      <h3 className="text-sm font-black text-white">
                        وصف الدرس ({activeItem?.title})
                      </h3>
                      <p className="text-xs text-[#8896B3] font-bold leading-[2]">
                        {activeItem?.description ||
                          `هذه المحاضرة تتبع فصل "${activeParentLesson?.title}". يرجى المشاهدة بتركيز وكتابة الملاحظات الهامة في مفكرتك.`}
                      </p>
                    </div>
                  </div>
                )}

                {/* Resources Tab */}
                {activeTab === "resources" && (
                  <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                    {activeParentLesson?.resources_pdf_url ? (
                      <div className="p-6 rounded-[2rem] bg-white/[0.02] border border-white/5 flex items-center justify-between group hover:bg-white/[0.04] transition-all">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center justify-center text-blue-500">
                            <FileText size={26} />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-white">
                              ملف المحاضرة ({activeParentLesson.title})
                            </h4>
                            <p className="text-[10px] text-[#8896B3] font-bold">
                              تحميل المذكرة الخاصة بهذه المحاضرة
                            </p>
                          </div>
                        </div>
                        <Button
                          asChild
                          className="bg-blue-600 hover:bg-blue-500 text-white font-black h-10 px-6 rounded-2xl shadow-xl shadow-blue-500/20 gap-2"
                        >
                          <a href={activeParentLesson.resources_pdf_url} target="_blank" rel="noopener noreferrer">
                            <Download size={15} /> تحميل
                          </a>
                        </Button>
                      </div>
                    ) : activeItem?.pdf_url ? (
                      <div className="p-6 rounded-[2rem] bg-white/[0.02] border border-white/5 flex items-center justify-between group hover:bg-white/[0.04] transition-all">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 bg-blue-500/10 border border-blue-500/20 rounded-2xl flex items-center justify-center text-blue-500">
                            <FileText size={26} />
                          </div>
                          <div>
                            <h4 className="text-sm font-black text-white">ملف الدرس الحالي</h4>
                            <p className="text-[10px] text-[#8896B3] font-bold">ملخص الدرس بصيغة PDF</p>
                          </div>
                        </div>
                        <Button
                          asChild
                          className="bg-blue-600 hover:bg-blue-500 text-white font-black h-10 px-6 rounded-2xl shadow-xl shadow-blue-500/20 gap-2"
                        >
                          <a href={activeItem.pdf_url} target="_blank" rel="noopener noreferrer">
                            <Download size={15} /> تحميل
                          </a>
                        </Button>
                      </div>
                    ) : (
                      <div className="p-16 text-center space-y-3 opacity-30">
                        <Download size={36} className="mx-auto text-[#8896B3]" />
                        <p className="text-xs font-black text-[#8896B3]">لا توجد ملفات PDF ملحقة</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Q&A Tab */}
                {activeTab === "qa" && (
                  <div className="p-16 text-center space-y-3 opacity-30 animate-in zoom-in duration-500">
                    <MessageSquare size={36} className="mx-auto text-blue-500" />
                    <p className="text-xs font-black text-[#8896B3]">
                      قسم الأسئلة سيتم تفعيله قريباً
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
          )}
        </main>

        {/* ── Mobile Backdrop ── */}
        {!isSidebarCollapsed && (
          <div
            className="absolute inset-0 bg-black/60 z-[90] xl:hidden"
            onClick={() => setIsSidebarCollapsed(true)}
          />
        )}

        {/* ─── CURRICULUM SIDEBAR ──────────────────────────────────────── */}
        <aside
          className={cn(
            "bg-[#080B14] border-r border-white/5 flex flex-col flex-shrink-0 transition-all duration-500 ease-in-out z-[100]",
            "absolute xl:relative right-0 top-0",
            "h-full xl:inset-y-0",
            isSidebarCollapsed 
              ? "w-0 opacity-0 pointer-events-none translate-x-full xl:translate-x-0" 
              : isSidebarCompact
                ? "w-[85vw] md:w-[90px] opacity-100 shadow-2xl xl:shadow-none translate-x-0"
                : "w-[85vw] sm:w-[380px] lg:w-[420px] xl:w-[520px] opacity-100 shadow-2xl xl:shadow-none translate-x-0"
          )}
        >
          {/* ── Sidebar Header ── */}
          <div className="p-4 border-b border-white/5 bg-[#0C121E]/30 shrink-0 relative">
            <div className={cn("flex items-center", isSidebarCompact ? "justify-center flex-col my-2 mb-6" : "justify-between mb-3")}>
              {!isSidebarCompact && (
                <h3 className="text-[14px] font-black text-[#EFF2F9] uppercase tracking-widest flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                  محتوى الكورس
                </h3>
              )}
              {isSidebarCompact && (
                <div title="محتوى الكورس" className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse" />
              )}
              {!isSidebarCompact && (
                <span className="text-[12px] font-bold text-[#8896B3] bg-white/5 px-2.5 py-1 rounded-md">
                  {totalLessons} درس
                </span>
              )}
            </div>

            {/* Toggle Compact Button */}
            <button
               onClick={() => setIsSidebarCompact(!isSidebarCompact)}
               className={cn(
                 "absolute hidden md:flex items-center justify-center w-7 h-7 rounded-lg border border-white/10 bg-white/5 hover:bg-white/20 text-[#8896B3] hover:text-white transition-all z-10",
                 isSidebarCompact ? "top-4 left-1/2 -translate-x-1/2" : "top-4 left-4"
               )}
               title={isSidebarCompact ? "توسيع القائمة" : "تصغير القائمة"}
            >
              {isSidebarCompact ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
            </button>
          </div>

          {/* ── Chapters List ── */}
          <div className="flex-1 overflow-y-auto no-scrollbar py-3 px-2 space-y-2">
            {lessons.map((chapter, chapterIdx) => (
              <div
                key={chapter.id}
                className="rounded-2xl overflow-hidden border border-white/5 bg-[#0B0F1A]"
              >
                {/* Chapter header button */}
                <button
                  onClick={() => toggleChapter(chapter.id)}
                  title={isSidebarCompact ? chapter.title : undefined}
                  className={cn(
                    "w-full flex transition-all group",
                    isSidebarCompact ? "justify-center py-4 flex-col items-center gap-2" : "items-center justify-between px-4 py-3",
                    expandedChapters[chapter.id]
                      ? "bg-[#111827] border-b border-white/5"
                      : "hover:bg-[#0C121E]"
                  )}
                >
                  <div className={cn("flex items-center min-w-0", isSidebarCompact ? "justify-center" : "gap-3")}>
                    <div
                      className={cn(
                        "w-9 h-9 rounded-lg flex items-center justify-center shrink-0 font-black text-[13px] transition-all",
                        expandedChapters[chapter.id]
                          ? "text-blue-500 bg-blue-500/10 border border-blue-500/20"
                          : "text-[#8896B3] bg-white/5 group-hover:bg-white/10"
                      )}
                    >
                      {(chapterIdx + 1).toString().padStart(2, "0")}
                    </div>
                    {!isSidebarCompact && (
                      <div className="min-w-0 text-right">
                        <span className="text-[17px] font-black truncate text-white block leading-none">
                          {chapter.title}
                        </span>
                        <span className="text-[12px] text-[#8896B3] font-bold mt-1 block">
                          {chapter.lesson_contents?.length || 0} درس متوفر
                        </span>
                      </div>
                    )}
                  </div>
                  {!isSidebarCompact && (
                    <ChevronDown
                      size={14}
                      className={cn(
                        "transition-transform duration-300 text-[#8896B3]/40 shrink-0",
                        expandedChapters[chapter.id] ? "rotate-180" : ""
                      )}
                    />
                  )}
                </button>

                {/* Lesson items */}
                <AnimatePresence>
                  {expandedChapters[chapter.id] && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="p-2 space-y-1">
                        {chapter.lesson_contents?.map((item: any) => {
                          const isActive = activeItem?.id === item.id;
                          const isCompleted =
                            completedContentIds.has(item.id) ||
                            (item.content_type === "quiz" &&
                              attemptedQuizIds.has(item.quiz_id));
                          const isExpanded = expandedItemId === item.id;
                          const vd = viewData[item.id];
                          const isLimitBlocked =
                            vd?.view_limit_enabled &&
                            vd.max_views !== null &&
                            vd.views >= vd.max_views;

                          return (
                            <div key={item.id} className={cn(
                              "rounded-xl overflow-hidden border transition-all",
                              isActive
                                ? "border-blue-500/30 bg-blue-500/5"
                                : "border-white/5 bg-white/[0.02] hover:bg-white/[0.04]",
                              item.isLocked ? "opacity-40" : ""
                            )}>
                              {/* ── Lesson Row ── */}
                              <div
                                title={isSidebarCompact ? item.title : undefined}
                                className={cn(
                                  "w-full flex items-center cursor-pointer select-none",
                                  isSidebarCompact ? "justify-center py-3" : "gap-2 px-3 py-2.5",
                                  item.isLocked ? "cursor-not-allowed" : ""
                                )}
                                onClick={(e) => {
                                  if (item.isLocked) return;
                                  toggleItemDetails(item.id, e);
                                }}
                              >
                                {isSidebarCompact ? (
                                   <div className="relative">
                                      <div className={cn(
                                        "shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                                        item.content_type === "video"
                                          ? isActive ? "bg-blue-500/20 text-blue-400" : "bg-purple-500/10 text-purple-400"
                                          : item.content_type === "quiz"
                                            ? isActive ? "bg-orange-500/20 text-orange-400" : "bg-orange-500/10 text-orange-400/70"
                                            : isActive ? "bg-green-500/20 text-green-400" : "bg-green-500/10 text-green-400/70"
                                      )}>
                                        {item.content_type === "video" && <Video size={18} />}
                                        {item.content_type === "pdf" && <FileText size={18} />}
                                        {item.content_type === "quiz" && <BrainCircuit size={18} />}
                                      </div>
                                      {isCompleted && <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-[#0B0F1A]" />}
                                      {isActive && <div className="absolute -bottom-1 -left-1 w-3.5 h-3.5 bg-blue-500 rounded-full border-2 border-[#0B0F1A]" />}
                                   </div>
                                ) : (
                                  <>
                                    {/* RIGHT: Type icon + title */}
                                    <div className="flex items-center gap-2 flex-1 min-w-0">
                                      {/* Type icon */}
                                      <div className={cn(
                                        "shrink-0 w-10 h-10 rounded-xl flex items-center justify-center transition-all",
                                        item.content_type === "video"
                                          ? isActive
                                            ? "bg-blue-500/20 text-blue-400"
                                            : "bg-purple-500/10 text-purple-400"
                                          : item.content_type === "quiz"
                                            ? isActive
                                              ? "bg-orange-500/20 text-orange-400"
                                              : "bg-orange-500/10 text-orange-400/70"
                                            : isActive
                                              ? "bg-green-500/20 text-green-400"
                                              : "bg-green-500/10 text-green-400/70"
                                      )}>
                                        {item.content_type === "video" && <Video size={18} />}
                                        {item.content_type === "pdf" && <FileText size={18} />}
                                        {item.content_type === "quiz" && <BrainCircuit size={18} />}
                                      </div>

                                      {/* Title + meta */}
                                      <div className="flex-1 min-w-0">
                                        <p className={cn(
                                          "text-[15px] font-black truncate transition-colors leading-none",
                                          isActive ? "text-white" : "text-[#8896B3]"
                                        )}>
                                          {item.title}
                                        </p>
                                        <div className="flex items-center gap-3 mt-1.5">
                                          {item.is_free_preview && (
                                            <span className="bg-emerald-500/10 text-emerald-400 text-[10px] font-black px-1.5 py-0.5 rounded flex items-center gap-1">
                                              <Eye size={10} /> معاينة
                                            </span>
                                          )}
                                          {(item.video_duration_seconds ?? 0) > 0 && (
                                            <span className="text-[12px] text-[#8896B3]/60 font-bold flex items-center gap-1">
                                              <Clock size={11} />
                                              {Math.floor(item.video_duration_seconds / 60)}:{String(item.video_duration_seconds % 60).padStart(2, "0")} د
                                            </span>
                                          )}
                                          {vd?.view_limit_enabled && (
                                            <span className={cn(
                                              "text-[12px] font-black px-2 py-0.5 rounded-md",
                                              isLimitBlocked
                                                ? "bg-red-500/10 text-red-400"
                                                : "bg-blue-500/10 text-blue-400"
                                            )}>
                                              {vd.views}/{vd.max_views} مشاهدة
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    {/* LEFT: Status + Open Now button */}
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {item.isLocked ? (
                                        <Lock size={13} className="text-[#8896B3]/30" />
                                      ) : (
                                        <>
                                          {isCompleted && (
                                            <div className="w-5 h-5 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center">
                                              <CheckCircle2 size={11} className="text-emerald-500" />
                                            </div>
                                          )}
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openItem(item);
                                            }}
                                            className={cn(
                                              "text-[13px] font-black h-9 px-4 rounded-xl transition-all flex items-center gap-2 whitespace-nowrap",
                                              isActive
                                                ? "bg-blue-500 text-white shadow-md shadow-blue-500/30"
                                                : "bg-white/5 text-[#8896B3] hover:bg-blue-500/20 hover:text-blue-300"
                                            )}
                                          >
                                            <ExternalLink size={13} />
                                            {isActive ? "يعرض" : "افتح"}
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>

                              {/* ── Lesson Details Panel (collapsible) ── */}
                              <AnimatePresence>
                                {!isSidebarCompact && isExpanded && !item.isLocked && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="overflow-hidden border-t border-white/5"
                                  >
                                    <div className="p-3 space-y-2 bg-black/20">
                                      {item.content_type === "video" && (
                                        <>
                                          {item.description && (
                                            <p className="text-[10px] text-[#8896B3] font-bold leading-relaxed">
                                              {item.description}
                                            </p>
                                          )}
                                          <div className="grid grid-cols-2 gap-2">
                                            {/* Real video duration (auto from YouTube) */}
                                            <div className="bg-white/5 rounded-xl p-2.5 space-y-0.5">
                                              <p className="text-[9px] text-[#8896B3] uppercase tracking-widest font-black">مدة الفيديو</p>
                                              <p className="text-[12px] text-white font-black">
                                                {(() => {
                                                  const dur = realDurationMap[item.id] || item.video_duration_seconds;
                                                  if (!dur) return "—";
                                                  const m = Math.floor(dur / 60);
                                                  const s = dur % 60;
                                                  return `${m}:${String(s).padStart(2, "0")} دقيقة`;
                                                })()}
                                              </p>
                                            </div>
                                            {/* Per-session watch time */}
                                            <div className="bg-white/5 rounded-xl p-2.5 space-y-0.5">
                                              <p className="text-[9px] text-[#8896B3] uppercase tracking-widest font-black">شاهدته الآن</p>
                                              <p className="text-[12px] text-emerald-400 font-black">
                                                {(() => {
                                                  const wt = watchTimeMap[item.id] ?? 0;
                                                  const m = Math.floor(wt / 60);
                                                  const s = wt % 60;
                                                  return wt > 0 ? `${m}:${String(s).padStart(2, "0")} دقيقة` : "لم تبدأ بعد";
                                                })()}
                                              </p>
                                            </div>
                                            {/* View count */}
                                            <div className="bg-white/5 rounded-xl p-2.5 space-y-0.5">
                                              <p className="text-[9px] text-[#8896B3] uppercase tracking-widest font-black">مشاهداتك</p>
                                              <p className="text-[12px] font-black text-blue-400">
                                                {vd?.views ?? 0}
                                                {vd?.view_limit_enabled && vd.max_views
                                                  ? ` / ${vd.max_views}`
                                                  : " / ∞"}
                                              </p>
                                            </div>
                                            {/* Completion status */}
                                            <div className="bg-white/5 rounded-xl p-2.5 space-y-0.5">
                                              <p className="text-[9px] text-[#8896B3] uppercase tracking-widest font-black">حالة الدرس</p>
                                              <p className={cn("text-[12px] font-black", completedContentIds.has(item.id) ? "text-emerald-400" : "text-yellow-400")}>
                                                {completedContentIds.has(item.id) ? "✅ مكتمل" : "⏳ جاري"}
                                              </p>
                                            </div>
                                          </div>
                                        </>
                                      )}
                                      {item.content_type === "quiz" && (
                                        <>
                                          {item.description && (
                                            <p className="text-[10px] text-[#8896B3] font-bold leading-relaxed">
                                              {item.description}
                                            </p>
                                          )}
                                          {quizAttemptsData[item.quiz_id] && (
                                            <div className="bg-white/5 rounded-xl p-2.5 flex items-center justify-between">
                                              <span className="text-[9px] text-[#8896B3] font-black">درجتك</span>
                                              <span className="text-[11px] text-blue-400 font-black">
                                                {quizAttemptsData[item.quiz_id]?.percentage || 0}%
                                              </span>
                                            </div>
                                          )}
                                        </>
                                      )}
                                      {item.content_type === "pdf" && item.description && (
                                        <p className="text-[10px] text-[#8896B3] font-bold leading-relaxed">
                                          {item.description}
                                        </p>
                                      )}

                                      <button
                                        onClick={(e) => { e.stopPropagation(); openItem(item); }}
                                        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black text-[10px] h-8 rounded-xl transition-all flex items-center justify-center gap-1.5"
                                      >
                                        <ExternalLink size={11} />
                                        فتح الدرس الآن
                                      </button>
                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
