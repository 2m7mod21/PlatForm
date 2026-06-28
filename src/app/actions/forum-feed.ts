"use server";

import { createClient } from "@/lib/supabase/server";
import { redis, buildCacheKey } from "@/lib/redis";

const FORUM_FEED_TTL = 30; // 30 seconds for fast-moving forum

export type ForumFeedResult = {
  questions: any[];
  totalCount: number;
  categories: any[];
  viewerProfile: any | null;
  fetchedAt: number;
};

export async function invalidateForumCachePattern(userId?: string) {
  if (!redis) return;
  try {
    // Delete global feed cache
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

  // Fetch Viewer Profile & Categories (fast, can be cached, but let's do parallel)
  const [{ data: profile }, { data: categoriesData }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, role, grade_level").eq("id", user.id).maybeSingle(),
    supabase.from("forum_categories").select("id, name, slug, icon").order("name"),
  ]);

  if (!profile) {
    return { questions: [], totalCount: 0, categories: categoriesData || [], viewerProfile: null, fetchedAt: Date.now() };
  }

  const cacheKey = `forum-feed:${user.id}:${scope}:${categoryId}:${page}:${searchQuery.trim()}`;

  // Try Redis cache
  if (redis) {
    try {
      const cached = await redis.get<ForumFeedResult>(cacheKey);
      if (cached) return cached;
    } catch (err) {
      console.error("[Redis] Forum read error:", err);
    }
  }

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
    query = query.eq("user_id", user.id);
  } else if (scope === "grade" && profile.grade_level) {
    // Attempt to use grade_level directly on forum_questions
    query = query.eq("grade_level", profile.grade_level);
  }

  if (categoryId !== "all") query = query.eq("category_id", categoryId);
  if (searchQuery.trim()) {
    const term = searchQuery.trim();
    query = query.or(`title.ilike.%${term}%,content.ilike.%${term}%`);
  }

  let { data: questionRows, error, count } = await query;

  // Fallback for missing column 'grade_level' or 'image_url' on older schema
  if (error && (error.message.includes("column") || error.message.includes("grade_level") || error.message.includes("image_url"))) {
    let fallbackQuery = supabase
      .from("forum_questions")
      .select(baseColumns, { count: "exact" })
      .eq("status", "approved")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

    if (scope === "mine") fallbackQuery = fallbackQuery.eq("user_id", user.id);
    if (categoryId !== "all") fallbackQuery = fallbackQuery.eq("category_id", categoryId);
    if (searchQuery.trim()) {
      const term = searchQuery.trim();
      fallbackQuery = fallbackQuery.or(`title.ilike.%${term}%,content.ilike.%${term}%`);
    }

    // In old schema, if scope is 'grade', we must resolve users first
    if (scope === "grade" && profile.grade_level && error.message.includes("grade_level")) {
      const { data: gradeProfiles } = await supabase.from("profiles").select("id").eq("grade_level", profile.grade_level);
      const gradeScopedUserIds = ((gradeProfiles || []) as Array<{ id: string }>).map((p) => p.id);
      if (gradeScopedUserIds.length === 0) {
        return { questions: [], totalCount: 0, categories: categoriesData || [], viewerProfile: profile, fetchedAt: Date.now() };
      }
      fallbackQuery = fallbackQuery.in("user_id", gradeScopedUserIds);
    }

    const fallbackResult = await fallbackQuery;
    questionRows = fallbackResult.data as any;
    count = fallbackResult.count;
  }

  const normalizedRows = (questionRows || []) as any[];
  if (normalizedRows.length === 0) {
    const result: ForumFeedResult = { questions: [], totalCount: 0, categories: categoriesData || [], viewerProfile: profile, fetchedAt: Date.now() };
    if (redis) await redis.set(cacheKey, result, { ex: FORUM_FEED_TTL });
    return result;
  }

  const questionIds = normalizedRows.map(q => q.id);
  const questionUserIds = [...new Set(normalizedRows.map(q => q.user_id).filter(Boolean))] as string[];

  // Fetch answers AND votes in parallel first so we know answer authors too
  const [{ data: answers }, { data: votes }] = await Promise.all([
    supabase.from("forum_answers").select("id, question_id, content, created_at, is_accepted, user_id").in("question_id", questionIds).order("is_accepted", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("forum_votes").select("question_id, user_id, vote_type").in("question_id", questionIds),
  ]);

  // Collect ALL unique user IDs from both questions and answers in one set
  const answerRows = (answers || []) as any[];
  const answerUserIds = [...new Set(answerRows.map(a => a.user_id).filter(Boolean))] as string[];
  const allUserIds = [...new Set([...questionUserIds, ...answerUserIds])];

  // Fetch ALL profiles in ONE query instead of two sequential queries
  const { data: allProfilesData } = allUserIds.length > 0
    ? await supabase.from("profiles").select("id, full_name, grade_level, role, avatar_url").in("id", allUserIds)
    : { data: [] };

  const profileMap = new Map((allProfilesData || []).map((p: any) => [p.id, p]));
  // Answer profiles reuse the same map — no second query needed
  const answerProfileMap = profileMap;
  const categoryMap = new Map((categoriesData || []).map((c: any) => [c.id, c]));

  const answersByQuestion = new Map<string, any[]>();
  const votesByQuestion = new Map<string, any[]>();

  answerRows.forEach(a => {
    const list = answersByQuestion.get(a.question_id) || [];
    list.push(a);
    answersByQuestion.set(a.question_id, list);
  });

  (votes || []).forEach(v => {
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
      liked_by_me: questionVotes.some((v: any) => v.user_id === user.id && v.vote_type === 1),
      latest_answers: questionAnswers.slice(0, 2).map((a: any) => ({
        id: a.id,
        content: a.content,
        created_at: a.created_at,
        is_accepted: Boolean(a.is_accepted),
        user: a.user_id ? answerProfileMap.get(a.user_id) || null : null,
      })),
    };
  });

  const finalPayload: ForumFeedResult = {
    questions: visibleQuestions,
    totalCount: count || 0,
    categories: categoriesData || [],
    viewerProfile: profile,
    fetchedAt: Date.now(),
  };

  if (redis) {
    try {
      await redis.set(cacheKey, finalPayload, { ex: FORUM_FEED_TTL });
    } catch (err) {
      console.error("[Redis] Forum write error:", err);
    }
  }

  return finalPayload;
}
