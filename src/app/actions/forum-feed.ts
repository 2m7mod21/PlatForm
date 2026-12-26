"use server";

import { createClient } from "@/lib/supabase/server";
import { assertSelfOrAdmin, verifyAdmin } from "@/lib/auth/verify-admin";
import { redis } from "@/lib/redis";

// SWR timings to prevent cache stampedes:
// Cached pages are treated as stale after 15s, triggering a background non-blocking refresh.
// The actual Redis TTL is 5 minutes to act as a fallback and guarantee cache hits during high load.
const FORUM_FEED_STALE_MS = 15 * 1000;
const FORUM_FEED_REDIS_TTL = 300;

export type ForumFeedResult = {
  questions: any[];
  totalCount: number;
  categories: any[];
  viewerProfile: any | null;
  fetchedAt: number;
};

export async function invalidateForumCachePattern(userId?: string) {
  { const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); if (!user) throw new Error("Unauthorized"); }
  if (!redis) return;
  try {
    // Delete global feed caches matching "forum-feed:*"
    let cursor = 0;
    do {
      const [nextCursor, keys] = await redis.scan(cursor, { match: "forum-feed:*", count: 100 });
      cursor = Number(nextCursor);
      if (keys.length > 0) {
        await Promise.all(keys.map((key) => redis!.del(key)));
      }
    } while (cursor !== 0);
  } catch (error) {
    console.error("[Redis] Failed to invalidate forum cache", error);
  }
}

/**
 * Heavy database query executor running on cache miss.
 * Caches content with liked_by_me set to false by default.
 */
async function fetchAndCacheSharedFeed(
  supabase: any,
  cacheKey: string,
  page: number,
  scope: "grade" | "mine" | "all",
  categoryId: string,
  searchQuery: string,
  viewerUserId: string,
  viewerGradeLevel: string | null,
  categoriesData: any[]
): Promise<Omit<ForumFeedResult, "viewerProfile">> {
  const PAGE_SIZE = 8;
  const withOptionalColumns = "id, title, content, created_at, views, is_pinned, user_id, category_id, image_url";
  const baseColumns = "id, title, content, created_at, views, is_pinned, user_id, category_id";

  let query = supabase
    .from("forum_questions")
    .select(withOptionalColumns, { count: "exact" })
    .eq("status", "approved")
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (scope === "mine") {
    query = query.eq("user_id", viewerUserId);
  } else if (scope === "grade" && viewerGradeLevel) {
    query = query.eq("grade_level", viewerGradeLevel);
  }

  if (categoryId !== "all") query = query.eq("category_id", categoryId);
  if (searchQuery.trim()) {
    const term = searchQuery.trim();
    query = query.or(`title.ilike.%${term}%,content.ilike.%${term}%`);
  }

  let { data: questionRows, error, count } = await query;

  // Fallback for missing columns on older schemas
  if (error && (error.message.includes("column") || error.message.includes("grade_level") || error.message.includes("image_url"))) {
    let fallbackQuery = supabase
      .from("forum_questions")
      .select(baseColumns, { count: "exact" })
      .eq("status", "approved")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (scope === "mine") fallbackQuery = fallbackQuery.eq("user_id", viewerUserId);
    if (categoryId !== "all") fallbackQuery = fallbackQuery.eq("category_id", categoryId);
    if (searchQuery.trim()) {
      const term = searchQuery.trim();
      fallbackQuery = fallbackQuery.or(`title.ilike.%${term}%,content.ilike.%${term}%`);
    }

    if (scope === "grade" && viewerGradeLevel && error.message.includes("grade_level")) {
      const { data: gradeProfiles } = await supabase.from("profiles").select("id").eq("grade_level", viewerGradeLevel);
      const gradeScopedUserIds = ((gradeProfiles || []) as Array<{ id: string }>).map((p) => p.id);
      if (gradeScopedUserIds.length === 0) {
        return { questions: [], totalCount: 0, categories: categoriesData || [], fetchedAt: Date.now() };
      }
      fallbackQuery = fallbackQuery.in("user_id", gradeScopedUserIds);
    }

    const fallbackResult = await fallbackQuery;
    questionRows = fallbackResult.data as any;
    count = fallbackResult.count;
  }

  const normalizedRows = (questionRows || []) as any[];
  if (normalizedRows.length === 0) {
    const result = { questions: [], totalCount: 0, categories: categoriesData || [], fetchedAt: Date.now() };
    if (redis) {
      try {
        await redis.set(cacheKey, result, { ex: FORUM_FEED_REDIS_TTL });
      } catch (err) {
        console.error("[Redis] Forum write empty error:", err);
      }
    }
    return result;
  }

  const questionIds = normalizedRows.map(q => q.id);
  const questionUserIds = [...new Set(normalizedRows.map(q => q.user_id).filter(Boolean))] as string[];

  const [{ data: answers }, { data: votes }] = await Promise.all([
    supabase.from("forum_answers").select("id, question_id, content, created_at, is_accepted, user_id").in("question_id", questionIds).order("is_accepted", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("forum_votes").select("question_id, user_id, vote_type").in("question_id", questionIds),
  ]);

  const answerRows = (answers || []) as any[];
  const answerUserIds = [...new Set(answerRows.map(a => a.user_id).filter(Boolean))] as string[];
  const allUserIds = [...new Set([...questionUserIds, ...answerUserIds])];

  const { data: allProfilesData } = allUserIds.length > 0
    ? await supabase.from("profiles").select("id, full_name, grade_level, role, avatar_url").in("id", allUserIds)
    : { data: [] };

  const profileMap = new Map((allProfilesData || []).map((p: any) => [p.id, p]));
  const answerProfileMap = profileMap;
  const categoryMap = new Map((categoriesData || []).map((c: any) => [c.id, c]));

  const answersByQuestion = new Map<string, any[]>();
  const votesByQuestion = new Map<string, any[]>();

  answerRows.forEach(a => {
    const list = answersByQuestion.get(a.question_id) || [];
    list.push(a);
    answersByQuestion.set(a.question_id, list);
  });

  (votes || []).forEach((v: any) => {
    if (!v.question_id) return;
    const list = votesByQuestion.get(v.question_id) || [];
    list.push(v);
    votesByQuestion.set(v.question_id, list);
  });

  const visibleQuestions = normalizedRows.map((question) => {
    const questionAnswers = answersByQuestion.get(question.id) || [];
    const questionVotes = votesByQuestion.get(question.id) || [];

    return {
      id: question.id,
      title: question.title,
      content: question.content,
      user: question.user_id ? profileMap.get(question.user_id) || null : null,
      category: question.category_id ? categoryMap.get(question.category_id) || null : null,
      views: question.views || 0,
      answers_count: questionAnswers.length,
      votes_count: questionVotes.filter((v: any) => v.vote_type === 1).length,
      has_accepted_answer: questionAnswers.some((a: any) => Boolean(a.is_accepted)),
      is_pinned: Boolean(question.is_pinned),
      created_at: question.created_at,
      has_attachment: Boolean(question.image_url),
      liked_by_me: false, // Default to false in the cached payload
      latest_answers: questionAnswers.slice(0, 2).map((a: any) => ({
        id: a.id,
        content: a.content,
        created_at: a.created_at,
        is_accepted: Boolean(a.is_accepted),
        user: a.user_id ? answerProfileMap.get(a.user_id) || null : null,
      })),
    };
  });

  const finalPayload = {
    questions: visibleQuestions,
    totalCount: count || 0,
    categories: categoriesData || [],
    fetchedAt: Date.now(),
  };

  if (redis) {
    try {
      await redis.set(cacheKey, finalPayload, { ex: FORUM_FEED_REDIS_TTL });
    } catch (err) {
      console.error("[Redis] Forum write error:", err);
    }
  }

  return finalPayload;
}

/**
 * getForumFeedAction
 *
 * Serves cached shared forum feed and overlays user-specific personalization.
 */
export async function getForumFeedAction(
  page: number,
  scope: "grade" | "mine" | "all",
  categoryId: string,
  searchQuery: string
): Promise<ForumFeedResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { questions: [], totalCount: 0, categories: [], viewerProfile: null, fetchedAt: Date.now() };
  }

  // Retrieve grade level and category parameters
  const [{ data: profile }, { data: categoriesData }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, role, grade_level").eq("id", user.id).maybeSingle(),
    supabase.from("forum_categories").select("id, name, slug, icon").order("name"),
  ]);

  if (!profile) {
    return { questions: [], totalCount: 0, categories: categoriesData || [], viewerProfile: null, fetchedAt: Date.now() };
  }

  // Build a query scope string to separate shared lists (all / grade specific) from private ("mine")
  const scopeSegment =
    scope === "mine"
      ? `mine:${user.id}`
      : scope === "grade"
      ? `grade:${profile.grade_level || "none"}`
      : "all";

  // Shared Redis cache key (does not contain userId for public list scopes)
  const cacheKey = `forum-feed:shared:${scopeSegment}:${categoryId}:${page}:${searchQuery.trim()}`;

  let sharedFeed: Omit<ForumFeedResult, "viewerProfile"> | null = null;

  // 1. Try to read from Redis
  if (redis) {
    try {
      sharedFeed = await redis.get<Omit<ForumFeedResult, "viewerProfile">>(cacheKey);
      if (sharedFeed) {
        const cacheAgeMs = Date.now() - (sharedFeed.fetchedAt || 0);
        
        // SWR Revalidation check: if stale (> 15s) but within execution limits, refresh in background
        if (cacheAgeMs > FORUM_FEED_STALE_MS) {
          fetchAndCacheSharedFeed(
            supabase,
            cacheKey,
            page,
            scope,
            categoryId,
            searchQuery,
            user.id,
            profile.grade_level || null,
            categoriesData || []
          ).catch((e) => console.error("[Redis] Background revalidation failed:", e));
        }
      }
    } catch (err) {
      console.error("[Redis] Forum read error:", err);
    }
  }

  // 2. Fetch fresh on cache miss
  if (!sharedFeed) {
    sharedFeed = await fetchAndCacheSharedFeed(
      supabase,
      cacheKey,
      page,
      scope,
      categoryId,
      searchQuery,
      user.id,
      profile.grade_level || null,
      categoriesData || []
    );
  }

  // 3. User Personalization Overlay (liked_by_me)
  let personalizedQuestions = sharedFeed.questions;
  if (sharedFeed.questions.length > 0) {
    const questionIds = sharedFeed.questions.map((q: any) => q.id);
    const { data: myVotes, error: votesErr } = await supabase
      .from("forum_votes")
      .select("question_id")
      .eq("user_id", user.id)
      .eq("vote_type", 1)  // Like votes
      .in("question_id", questionIds);

    if (!votesErr && myVotes && myVotes.length > 0) {
      const likedSet = new Set(myVotes.map((v: any) => v.question_id));
      personalizedQuestions = sharedFeed.questions.map((q: any) => ({
        ...q,
        liked_by_me: likedSet.has(q.id),
      }));
    }
  }

  return {
    questions: personalizedQuestions,
    totalCount: sharedFeed.totalCount,
    categories: sharedFeed.categories,
    viewerProfile: profile,
    fetchedAt: sharedFeed.fetchedAt,
  };
}
