"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { Filter, PlusCircle, ShieldCheck, SlidersHorizontal, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ForumSidebar } from "@/components/forum/ForumSidebar";
import { ForumQuestionCard } from "@/components/forum/ForumQuestionCard";
import { ForumComposer } from "@/components/forum/ForumComposer";
import { getForumFeedAction, type ForumFeedResult } from "@/app/actions/forum-feed";
import { readClientCache, writeClientCache } from "@/lib/client-cache";

const PAGE_SIZE = 8;
const FORUM_SWR_INTERVAL_MS = 15000; // 15 seconds polling

export function ForumPageClient({ initialData }: { initialData: ForumFeedResult }) {
  const [viewer, setViewer] = useState(initialData.viewerProfile);
  const [categories, setCategories] = useState(initialData.categories);
  const [visibleQuestions, setVisibleQuestions] = useState(initialData.questions);
  const [totalQuestionCount, setTotalQuestionCount] = useState(initialData.totalCount);
  const [loading, setLoading] = useState(false);
  const [backgroundSyncing, setBackgroundSyncing] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [scope, setScope] = useState<"grade" | "mine" | "all">("grade");
  const [currentPage, setCurrentPage] = useState(1);
  const deferredSearch = useDeferredValue(searchQuery);

  const totalPages = Math.max(1, Math.ceil(totalQuestionCount / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const answeredCount = useMemo(
    () => visibleQuestions.filter((question) => question.answers_count > 0).length,
    [visibleQuestions]
  );

  // We only show initialData if it matches the default state
  const isDefaultState = currentPage === 1 && scope === "grade" && activeCategoryId === "all" && deferredSearch === "";

  const fetchFeed = useCallback(async (isSilent: boolean) => {
    if (!isSilent) setLoading(true);
    else setBackgroundSyncing(true);

    try {
      const result = await getForumFeedAction(safeCurrentPage, scope, activeCategoryId, deferredSearch);
      
      // Update state
      setVisibleQuestions(result.questions);
      setTotalQuestionCount(result.totalCount);
      setViewer(result.viewerProfile);
      setCategories(result.categories);

      // Save to client cache for offline/instant back navigation
      const cacheKey = `forum-feed-swr:${scope}:${activeCategoryId}:${safeCurrentPage}:${deferredSearch}`;
      writeClientCache(cacheKey, result);
    } catch (error) {
      console.error("Failed to fetch forum feed", error);
      // Fallback to client cache if available
      const cacheKey = `forum-feed-swr:${scope}:${activeCategoryId}:${safeCurrentPage}:${deferredSearch}`;
      const cached = readClientCache<ForumFeedResult>(cacheKey, Infinity);
      if (cached.data) {
         setVisibleQuestions(cached.data.questions);
         setTotalQuestionCount(cached.data.totalCount);
      }
    } finally {
      setLoading(false);
      setBackgroundSyncing(false);
    }
  }, [safeCurrentPage, scope, activeCategoryId, deferredSearch]);

  // Handle Mount & Filter changes
  useEffect(() => {
    if (isDefaultState && initialData.questions.length > 0 && !loading) {
      // First load already handled by initialData, no need to fetch immediately
      return;
    }
    
    // Check client cache first for instant feedback when navigating filters
    const cacheKey = `forum-feed-swr:${scope}:${activeCategoryId}:${safeCurrentPage}:${deferredSearch}`;
    const cached = readClientCache<ForumFeedResult>(cacheKey, FORUM_SWR_INTERVAL_MS);
    
    if (cached.data) {
       setVisibleQuestions(cached.data.questions);
       setTotalQuestionCount(cached.data.totalCount);
       // Still run background fetch to validate
       void fetchFeed(true);
    } else {
       void fetchFeed(false);
    }
  }, [fetchFeed, isDefaultState, initialData.questions.length]); // Intentionally omitting `loading` to prevent loops

  // Smart SWR Polling (every 15s)
  useEffect(() => {
    const intervalId = setInterval(() => {
      // Only poll if tab is visible to save battery/network
      if (document.visibilityState === 'visible' && viewer) {
         void fetchFeed(true);
      }
    }, FORUM_SWR_INTERVAL_MS);

    return () => clearInterval(intervalId);
  }, [fetchFeed, viewer]);

  useEffect(() => {
    setCurrentPage(1);
  }, [viewer?.id, activeCategoryId, scope, deferredSearch]);

  const handleQuestionCreated = async () => {
    setCurrentPage(1);
    await fetchFeed(true);
  };

  return (
    <div className="flex flex-col gap-8 lg:flex-row-reverse rtl" dir="rtl">
      <div className="flex-1 space-y-6">
        <div className="rounded-2xl border border-card-border bg-card p-5 shadow-card-shadow relative">
           {backgroundSyncing && (
             <div className="absolute top-4 left-4">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
             </div>
           )}
          <div className="flex flex-col gap-4 md:flex-row-reverse md:items-center md:justify-between">
            <div>
              <h1 className="text-2xl font-black text-foreground">ساحة المناقشة</h1>
              <p className="mt-1 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                أسئلة نفس الصف وردود الإدارة تظهر مباشرة
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-card-border bg-card px-4 py-2 text-xs font-bold text-foreground">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                الأحدث أولًا
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                الردود من الإدارة فقط
              </div>
              <button
                type="button"
                onClick={() => void fetchFeed(false)}
                disabled={loading || backgroundSyncing}
                className="flex items-center gap-2 rounded-xl bg-[var(--muted)] border border-[var(--border)] px-4 py-2 text-xs font-black text-[var(--foreground)] shadow-sm transition hover:bg-[var(--accent)] active:scale-95 disabled:opacity-50"
              >
                <div className={cn(loading || backgroundSyncing ? "animate-spin" : "")}>
                  <SlidersHorizontal className="h-4 w-4 rotate-90" />
                </div>
                تحديث الأسئلة
              </button>
              <Link
                href="/forum/ask"
                className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-black text-primary-foreground shadow-lg shadow-primary/20 transition hover:opacity-90 active:scale-95"
              >
                <PlusCircle className="h-4 w-4" />
                اطرح سؤالًا
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setScope("grade")}
              className={`rounded-2xl px-4 py-2 text-sm font-black transition ${
                scope === "grade"
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] hover:bg-[var(--accent)]"
              }`}
            >
              أسئلة {viewer?.grade_level || "الصف"}
            </button>
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`rounded-2xl px-4 py-2 text-sm font-black transition ${
                scope === "mine"
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)] border border-[var(--border)] hover:bg-[var(--accent)]"
              }`}
            >
              أسئلتي فقط
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <ForumComposer categories={categories} onQuestionCreated={() => void handleQuestionCreated()} />

          {loading ? (
            Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-40 animate-pulse rounded-3xl border border-card-border bg-card" />
            ))
          ) : visibleQuestions.length > 0 ? (
            <>
              {visibleQuestions.map((question) => (
                <ForumQuestionCard key={question.id} question={question} />
              ))}

              {totalPages > 1 ? (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      onClick={() => setCurrentPage(pageNumber)}
                      className={`h-11 min-w-11 rounded-2xl px-4 text-sm font-black transition ${
                        safeCurrentPage === pageNumber
                          ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                          : "border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:bg-[var(--muted)]"
                      }`}
                    >
                      {pageNumber}
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-card-border bg-card p-20 text-center shadow-card-shadow">
              <div className="mb-6 rounded-full bg-primary p-5">
                <Filter className="h-10 w-10 text-primary-foreground opacity-90" />
              </div>
              <h3 className="mb-2 text-xl font-black text-foreground">لا توجد أسئلة حاليًا</h3>
              <p className="max-w-sm text-sm font-bold text-slate-400">
                اطرح أول سؤال في هذا القسم وسيظهر الرد من الإدارة مباشرة داخل قائمة المنتدى.
              </p>
            </div>
          )}
        </div>
      </div>

      <aside className="w-full lg:w-80">
        <ForumSidebar
          categories={[
            { id: "all", name: "كل الأقسام", slug: "all", icon: "📚" },
            ...categories,
          ]}
          activeCategory={activeCategoryId}
          onCategoryChange={setActiveCategoryId}
          onSearchChange={setSearchQuery}
          searchValue={searchQuery}
          questionCount={totalQuestionCount}
          answeredCount={answeredCount}
          showComposeLink={false}
        />
      </aside>
    </div>
  );
}
