"use client";

import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Filter, PlusCircle, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { ForumSidebar } from "@/components/forum/ForumSidebar";
import { ForumQuestionCard } from "@/components/forum/ForumQuestionCard";
import { ForumComposer } from "@/components/forum/ForumComposer";
import { createClient } from "@/lib/supabase/client";
import { readClientCache, writeClientCache, buildScopedCacheKey } from "@/lib/client-cache";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 8;

type ViewerProfile = {
  id: string;
  full_name: string;
  role: string;
  grade_level: string | null;
};

type ForumCategory = {
  id: string;
  name: string;
  slug: string;
  icon?: string | null;
};

type QuestionIndexRow = {
  id: string;
  title: string;
  content: string;
  created_at: string;
  views: number;
  is_pinned: boolean;
  user_id: string | null;
  category_id: string | null;
  image_url?: string | null;
  user: {
    id: string;
    full_name: string;
    grade_level: string | null;
  };
  category: {
    id: string;
    name: string;
    slug: string;
  };
};

type VisibleQuestion = {
  id: string;
  title: string;
  content: string;
  user: {
    id: string;
    full_name: string;
    grade_level: string | null;
  };
  category: {
    id: string;
    name: string;
    slug: string;
  };
  views: number;
  answers_count: number;
  votes_count: number;
  has_accepted_answer: boolean;
  is_pinned: boolean;
  created_at: string;
  has_attachment: boolean;
  liked_by_me: boolean;
  latest_answers: Array<{
    id: string;
    content: string;
    created_at: string;
    is_accepted: boolean;
      user: {
        full_name: string;
        role?: string | null;
        avatar_url?: string | null;
      } | null;
  }>;
};

function isMissingColumnError(message?: string | null) {
  const normalized = message?.toLowerCase() || "";
  return normalized.includes("column") || normalized.includes("image_url");
}

export default function ForumPage() {
  const [supabase] = useState(() => createClient());
  const [viewer, setViewer] = useState<ViewerProfile | null>(null);
  const [categories, setCategories] = useState<ForumCategory[]>([]);
  const [questionIndex, setQuestionIndex] = useState<QuestionIndexRow[]>([]);
  const [visibleQuestions, setVisibleQuestions] = useState<VisibleQuestion[]>([]);
  const [totalQuestionCount, setTotalQuestionCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [scope, setScope] = useState<"grade" | "mine">("grade");
  const [currentPage, setCurrentPage] = useState(1);
  const deferredSearch = useDeferredValue(searchQuery);
  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalPages = Math.max(1, Math.ceil(totalQuestionCount / PAGE_SIZE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pagedQuestionIndex = useMemo(() => questionIndex, [questionIndex]);

  const answeredCount = useMemo(
    () => visibleQuestions.filter((question) => question.answers_count > 0).length,
    [visibleQuestions],
  );

  const loadBootstrap = async () => {
    setLoading(true);
    
    // 1. Load Bootstrap from Cache
    const cachedCats = readClientCache<ForumCategory[]>('forum-categories', 1000 * 60 * 60 * 24);
    if (cachedCats.data) {
      setCategories(cachedCats.data);
      // We don't set loading false yet because we need the user profile
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setViewer(null);
      setCategories([]);
      setQuestionIndex([]);
      setVisibleQuestions([]);
      setLoading(false);
      return;
    }

    // Load Profile from Cache
    const profileCacheKey = buildScopedCacheKey("forum-profile", user.id);
    const cachedProfile = readClientCache<ViewerProfile>(profileCacheKey, 1000 * 60 * 60 * 24);
    if (cachedProfile.data) {
      setViewer(cachedProfile.data);
      setLoading(false);
    }

    const [{ data: profile }, { data: categoriesData }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, role, grade_level").eq("id", user.id).maybeSingle(),
      supabase.from("forum_categories").select("id, name, slug, icon").order("name"),
    ]);

    if (profile) {
      setViewer(profile as ViewerProfile);
      const profileCacheKey = buildScopedCacheKey("forum-profile", user.id);
      writeClientCache(profileCacheKey, profile);
    }
    
    if (categoriesData) {
      setCategories(categoriesData as ForumCategory[]);
      writeClientCache('forum-categories', categoriesData);
    }
    
    setLoading(false);
  };

  const loadQuestionIndex = async (profileOverride?: ViewerProfile | null, options?: { silent?: boolean }) => {
    const activeViewer = profileOverride ?? viewer;
    if (!activeViewer) {
      setQuestionIndex([]);
      setTotalQuestionCount(0);
      return;
    }

    if (!options?.silent) {
      setDetailsLoading(true);
    }
    const withOptionalColumns = "id, title, content, created_at, views, is_pinned, user_id, category_id, image_url";
    const baseColumns = "id, title, content, created_at, views, is_pinned, user_id, category_id";

    let gradeScopedUserIds: string[] = [];

    if (scope === "grade" && activeViewer.grade_level) {
      const { data: gradeProfiles } = await supabase.from("profiles").select("id").eq("grade_level", activeViewer.grade_level);
      gradeScopedUserIds = ((gradeProfiles || []) as Array<{ id: string }>).map((profile) => profile.id);

      if (gradeScopedUserIds.length === 0) {
        setQuestionIndex([]);
        setVisibleQuestions([]);
        setTotalQuestionCount(0);
        if (!options?.silent) {
          setDetailsLoading(false);
        }
        return;
      }
    }

    let query = supabase
      .from("forum_questions")
      .select(withOptionalColumns, { count: "exact" })
      .eq("status", "approved")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .range((safeCurrentPage - 1) * PAGE_SIZE, safeCurrentPage * PAGE_SIZE - 1);

    if (scope === "mine") {
      query = query.eq("user_id", activeViewer.id);
    }

    if (scope === "grade" && gradeScopedUserIds.length > 0) {
      query = query.in("user_id", gradeScopedUserIds);
    }

    if (activeCategoryId !== "all") {
      query = query.eq("category_id", activeCategoryId);
    }

    if (deferredSearch.trim()) {
      const searchTerm = deferredSearch.trim();
      query = query.or(`title.ilike.%${searchTerm}%,content.ilike.%${searchTerm}%`);
    }

    let { data: questionRows, error, count } = await query;

    if (error && isMissingColumnError(error.message)) {
      let fallbackQuery = supabase
        .from("forum_questions")
        .select(baseColumns, { count: "exact" })
        .eq("status", "approved")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .range((safeCurrentPage - 1) * PAGE_SIZE, safeCurrentPage * PAGE_SIZE - 1);

      if (scope === "mine") {
        fallbackQuery = fallbackQuery.eq("user_id", activeViewer.id);
      }

      if (scope === "grade" && gradeScopedUserIds.length > 0) {
        fallbackQuery = fallbackQuery.in("user_id", gradeScopedUserIds);
      }

      if (activeCategoryId !== "all") {
        fallbackQuery = fallbackQuery.eq("category_id", activeCategoryId);
      }

      if (deferredSearch.trim()) {
        const searchTerm = deferredSearch.trim();
        fallbackQuery = fallbackQuery.or(`title.ilike.%${searchTerm}%,content.ilike.%${searchTerm}%`);
      }

      const fallbackResult = await fallbackQuery;
      questionRows = fallbackResult.data;
      count = fallbackResult.count;
    }

    const normalizedRows = (questionRows || []) as Array<{
      id: string;
      title: string;
      content: string;
      created_at: string;
      views: number | null;
      is_pinned: boolean | null;
      user_id: string | null;
      category_id: string | null;
      image_url?: string | null;
    }>;

    const userIds = [...new Set(normalizedRows.map((question) => question.user_id).filter(Boolean))] as string[];
    const categoryIds = [...new Set(normalizedRows.map((question) => question.category_id).filter(Boolean))] as string[];

    const [{ data: profiles }, { data: categoryRows }] = await Promise.all([
      userIds.length > 0
        ? supabase.from("profiles").select("id, full_name, grade_level").in("id", userIds)
        : Promise.resolve({ data: [] }),
      categoryIds.length > 0
        ? supabase.from("forum_categories").select("id, name, slug").in("id", categoryIds)
        : Promise.resolve({ data: [] }),
    ]);

    const profileMap = new Map((profiles || []).map((profile: any) => [profile.id, profile as any]));
    const categoryMap = new Map((categoryRows || []).map((category: any) => [category.id, category as any]));

    let scopedRows = normalizedRows.map((question) => ({
      id: question.id,
      title: question.title,
      content: question.content,
      created_at: question.created_at,
      views: question.views || 0,
      is_pinned: Boolean(question.is_pinned),
      user_id: question.user_id,
      category_id: question.category_id,
      image_url: question.image_url || null,
      user:
        ((question.user_id ? profileMap.get(question.user_id) : null) as any) || {
          id: "",
          full_name: "مستخدم",
          grade_level: null,
        },
      category:
        ((question.category_id ? categoryMap.get(question.category_id) : null) as any) || {
          id: "",
          name: "عام",
          slug: "general",
        },
    }));

    setQuestionIndex(scopedRows);
    setTotalQuestionCount(count || 0);
    setCurrentPage((current) => Math.min(current, Math.max(1, Math.ceil((count || 0) / PAGE_SIZE))));

    if (!options?.silent) {
      setDetailsLoading(false);
    }
  };

  const loadVisibleQuestions = async (options?: { silent?: boolean; questionPage?: typeof pagedQuestionIndex }) => {
    const activePageQuestions = options?.questionPage ?? pagedQuestionIndex;

    if (activePageQuestions.length === 0) {
      setVisibleQuestions([]);
      return;
    }

    if (!options?.silent) {
      setDetailsLoading(true);
    }

    const pageQuestionIds = activePageQuestions.map((question) => question.id);

    const [{ data: answers }, { data: votes }] = await Promise.all([
      supabase
        .from("forum_answers")
        .select("id, question_id, content, created_at, is_accepted, user_id")
        .in("question_id", pageQuestionIds)
        .order("is_accepted", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("forum_votes").select("question_id, user_id, vote_type").in("question_id", pageQuestionIds),
    ]);

    const answerRows = (answers || []) as Array<{
      id: string;
      question_id: string;
      content: string;
      created_at: string;
      is_accepted: boolean | null;
      user_id: string | null;
    }>;

    const answerUserIds = [...new Set(answerRows.map((answer) => answer.user_id).filter(Boolean))] as string[];
    const { data: answerProfiles } =
      answerUserIds.length > 0
        ? await supabase.from("profiles").select("id, full_name, role, avatar_url").in("id", answerUserIds)
        : { data: [] };

    const answerProfilesMap = new Map((answerProfiles || []).map((profile: any) => [profile.id, profile]));
    const answersByQuestion = new Map<string, typeof answerRows>();
    const votesByQuestion = new Map<string, Array<{ user_id: string; vote_type: number }>>();

    for (const answer of answerRows) {
      const list = answersByQuestion.get(answer.question_id) || [];
      list.push(answer);
      answersByQuestion.set(answer.question_id, list);
    }

    for (const vote of (votes || []) as Array<{ question_id: string | null; user_id: string; vote_type: number }>) {
      if (!vote.question_id) continue;
      const list = votesByQuestion.get(vote.question_id) || [];
      list.push({ user_id: vote.user_id, vote_type: vote.vote_type });
      votesByQuestion.set(vote.question_id, list);
    }

    const nextVisibleQuestions = activePageQuestions.map((question) => {
      const questionAnswers = answersByQuestion.get(question.id) || [];
      const questionVotes = votesByQuestion.get(question.id) || [];

      return {
        id: question.id,
        title: question.title,
        content: question.content,
        user: question.user,
        category: question.category,
        views: question.views,
        answers_count: questionAnswers.length,
        votes_count: questionVotes.filter((vote) => vote.vote_type === 1).length,
        has_accepted_answer: questionAnswers.some((answer) => Boolean(answer.is_accepted)),
        is_pinned: question.is_pinned,
        created_at: question.created_at,
        has_attachment: Boolean(question.image_url),
        liked_by_me: Boolean(viewer?.id && questionVotes.some((vote) => vote.user_id === viewer.id && vote.vote_type === 1)),
        latest_answers: questionAnswers.slice(0, 2).map((answer) => ({
          id: answer.id,
          content: answer.content,
          created_at: answer.created_at,
          is_accepted: Boolean(answer.is_accepted),
          user: answer.user_id ? (answerProfilesMap.get(answer.user_id) as { full_name: string } | undefined) || null : null,
        })),
      };
    });

    setVisibleQuestions(nextVisibleQuestions);

    // 3. Save to Cache
    if (viewer?.id) {
        const cacheKey = `forum-feed:${viewer.id}:${activeCategoryId}:${scope}:${safeCurrentPage}:${deferredSearch}`;
        writeClientCache(cacheKey, nextVisibleQuestions);
    }

    if (!options?.silent) {
      setDetailsLoading(false);
    }
  };

  useEffect(() => {
    void loadBootstrap();
  }, []);

  useEffect(() => {
    if (!viewer) return;
    
    // 2. Load Questions from Cache (Instant Feed)
    const cacheKey = `forum-feed:${viewer.id}:${activeCategoryId}:${scope}:${safeCurrentPage}:${deferredSearch}`;
    const cachedFeed = readClientCache<VisibleQuestion[]>(cacheKey, 1000 * 60 * 60 * 24);
    if (cachedFeed.data) {
      setVisibleQuestions(cachedFeed.data);
      // No need to set detailsLoading(false) yet as the background fetch will handle it
    }

    void loadQuestionIndex();
  }, [viewer?.id, viewer?.grade_level, activeCategoryId, scope, deferredSearch, safeCurrentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [viewer?.id, activeCategoryId, scope, deferredSearch]);

  useEffect(() => {
    void loadVisibleQuestions();
  }, [viewer?.id, pagedQuestionIndex]);

  useEffect(() => {
    if (!viewer?.id) return;

    const scheduleRefresh = () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = setTimeout(() => {
        void (async () => {
          await loadQuestionIndex(undefined, { silent: true });
          await loadVisibleQuestions({ silent: true });
        })();
      }, 120);
    };

    const channel = supabase
      .channel(`forum-live-${viewer.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "forum_questions" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "forum_answers" }, scheduleRefresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "forum_votes" }, scheduleRefresh)
      .subscribe((status: any) => {
        if (status === "SUBSCRIBED") {
          void loadVisibleQuestions({ silent: true });
        }
      });

    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
      supabase.removeChannel(channel);
    };
  }, [viewer?.id, activeCategoryId, scope, deferredSearch]);

  const handleQuestionCreated = async () => {
    setCurrentPage(1);
    await loadQuestionIndex(undefined, { silent: true });
    await loadVisibleQuestions({ silent: true });
  };

  return (
    <div className="flex flex-col gap-8 lg:flex-row-reverse rtl" dir="rtl">
      <div className="flex-1 space-y-6">
        <div className="rounded-2xl border border-card-border bg-card p-5 shadow-card-shadow">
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
              <Link
                href="/forum/ask"
                className="flex items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-black text-[var(--primary-foreground)] shadow-lg transition hover:opacity-90"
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
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "bg-background text-muted-foreground border border-card-border"
              }`}
            >
              أسئلة {viewer?.grade_level || "الصف"}
            </button>
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`rounded-2xl px-4 py-2 text-sm font-black transition ${
                scope === "mine"
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "bg-background text-muted-foreground border border-card-border"
              }`}
            >
              أسئلتي فقط
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <ForumComposer categories={categories} onQuestionCreated={() => void handleQuestionCreated()} />

          {loading || detailsLoading ? (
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
                          ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                          : "border border-card-border bg-card text-foreground"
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
              <div className="mb-6 rounded-full bg-[var(--primary-soft)] p-5">
                <Filter className="h-10 w-10 text-[var(--primary)] opacity-50" />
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
