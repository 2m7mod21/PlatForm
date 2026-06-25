"use server";

import { createClient } from "@/lib/supabase/server";
import { redis, buildCacheKey } from "@/lib/redis";
import { revalidatePath } from "next/cache";

export type ProfileDataPayload = {
  enrollments: any[];
  payments: any[];
  walletTransactions: any[];
  certificates: any[];
  notifications: any[];
  authUserEmail: string | null;
  fetchedAt: number;
};

export async function buildProfileKey(userId: string) {
  return buildCacheKey("student", userId, "profile_data");
}

export async function getProfileDataAction(): Promise<ProfileDataPayload | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return null;

  const cacheKey = await buildProfileKey(user.id);

  if (redis) {
    try {
      const cached = await redis.get<ProfileDataPayload>(cacheKey);
      if (cached) {
        console.log(`🚀 [Redis] Profile data cache HIT for student: ${user.id}`);
        return cached;
      }
    } catch (err) {
      console.error("[Redis] Profile data read error:", err);
    }
  }

  console.log(`📡 [Supabase] Profile data cache MISS for student: ${user.id}. Fetching...`);

  const { data: profile } = await supabase.from("profiles").select("grade_level").eq("id", user.id).single();

  const [
    enrollData,
    payData,
    walletData,
    certData,
    directNotifs,
    announcementNotifs
  ] = await Promise.all([
    supabase
      .from('enrollments')
      .select('id, course_id, enrolled_at, progress_percent, course:courses(title, thumbnail_url, subject)')
      .eq('student_id', user.id)
      .order('enrolled_at', { ascending: false }),
    supabase
      .from('payments')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('wallet_transactions')
      .select('id, amount, type, description, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('certificates')
      .select('id, issued_at, course:courses(title)')
      .eq('student_id', user.id),
    supabase
      .from('notifications')
      .select('id, type, title_ar, body_ar, action_url, created_at, metadata')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('notifications')
      .select('id, type, title_ar, body_ar, action_url, created_at, metadata')
      .is('user_id', null)
      .eq('type', 'announcement')
      .order('created_at', { ascending: false })
      .limit(20)
  ]);

  const visibleAnnouncements = (announcementNotifs.data || []).filter((item: any) => {
    const gradeTarget = item.metadata?.grade_level;
    return !gradeTarget || gradeTarget === profile?.grade_level;
  });

  const realNotifications = [...(directNotifs.data || []), ...visibleAnnouncements].map((item: any) => ({
    id: item.id,
    type: item.type,
    title: item.title_ar,
    body: item.body_ar || 'بدون تفاصيل إضافية',
    date: item.created_at,
    iconKey: item.type, // Map on client
    actionUrl: item.action_url || null,
  }));

  const derivedNotifications = [
    ...(payData.data?.filter((p: any) => p.status === 'paid').map((p: any, i: number) => ({
      id: `pay-${p.id || i}`,
      type: 'payment_confirmed',
      title: 'تم تأكيد الدفع',
      body: `تم تأكيد عملية الدفع بمبلغ ${p.amount_egp} جنيه بنجاح.`,
      date: p.created_at,
      iconKey: 'payment_confirmed',
      actionUrl: null,
    })) || []),
    ...(enrollData.data?.map((e: any, i: number) => ({
      id: `enroll-${e.id || i}`,
      type: 'study_reminder',
      title: 'اشتراك جديد',
      body: `تم اشتراكك بنجاح في دورة ${e.course?.title}.`,
      date: e.enrolled_at,
      iconKey: 'study_reminder',
      actionUrl: e.course_id ? `/courses/${e.course_id}` : null,
    })) || []),
  ];

  const mergedNotifications = [...realNotifications, ...derivedNotifications]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .filter((item, index, array) => array.findIndex((candidate) => candidate.id === item.id) === index);

  const payload: ProfileDataPayload = {
    enrollments: enrollData.data || [],
    payments: payData.data || [],
    walletTransactions: walletData.data || [],
    certificates: certData.data || [],
    notifications: mergedNotifications,
    authUserEmail: user.email || null,
    fetchedAt: Date.now()
  };

  if (redis) {
    try {
      // Cache for 24 hours
      await redis.set(cacheKey, payload, { ex: 86400 });
    } catch (err) {
      console.error("[Redis] Profile data write error:", err);
    }
  }

  return payload;
}

export async function invalidateProfileCache(userId: string) {
  if (!redis) return;
  try {
    const cacheKey = await buildProfileKey(userId);
    await redis.del(cacheKey);
    console.log(`🗑️ Invalidated profile data cache for student: ${userId}`);
    revalidatePath("/profile");
  } catch (error) {
    console.error("Profile data cache invalidation error:", error);
  }
}
