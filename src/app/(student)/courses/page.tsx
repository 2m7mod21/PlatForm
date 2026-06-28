import CoursesPageClient from "@/components/course/CoursesPageClient";
import { createPublicClient } from "@/lib/supabase/public";
import type { CourseCard, CoursesCachePayload } from "@/lib/student-course-types";
export const revalidate = 86400; // 24 hours (prefer on-demand revalidation for freshness)
 
 
 type EnrollmentCountRow = {
   count: number | null;
 };
 
 type CourseRow = Omit<CourseCard, "enrolled_count"> & {
   enrollments?: EnrollmentCountRow[] | null;
 };
 
 import { redis, buildCacheKey } from "@/lib/redis";
 
 async function getInitialCoursesData(): Promise<CoursesCachePayload> {
   const cacheKey = buildCacheKey("public", "courses", "initial");
   const STALE_AFTER = 24 * 60 * 60; // 24 hours freshness window
 
   if (redis) {
     try {
       // 1. Try to get from Redis
       const cached = await redis.get<CoursesCachePayload>(cacheKey);
       
       if (cached) {
         const cacheAgeSeconds = (Date.now() - (cached.fetchedAt || 0)) / 1000;
         
         // If data is still "fresh" enough, just return it
         if (cacheAgeSeconds < STALE_AFTER) {
           console.log("🚀 Courses data served from Redis (Fresh)");
           return cached;
         }
 
         // 🔄 STALE-WHILE-REVALIDATE: 
         // Return stale data immediately, but trigger background refresh
         console.log("🔄 Courses data served from Redis (Stale) - Revalidating in background...");
         
         // Background fetch (No await)
         getFreshDataAndCache(cacheKey).catch(err => console.error("Background Revalidation Error:", err));
         
         return cached;
       }
     } catch (err) {
       console.error("Redis error:", err);
     }
   }
 
   // 2. Cache Miss: Initial fetch
   return await getFreshDataAndCache(cacheKey);
 }
 
 /**
  * Shared logic to fetch fresh data and update Redis
  */
 async function getFreshDataAndCache(cacheKey: string): Promise<CoursesCachePayload> {
   const supabase = createPublicClient();
   const { data: courseRows } = await supabase
     .from("courses")
     .select(`
       id, title, thumbnail_url, price, rating_avg,
       created_at, total_duration_seconds, status, grade_level, description,
       enrollments:enrollments(count)
     `)
     .eq("status", "published")
     .order("created_at", { ascending: false });
 
   const courses = ((courseRows as CourseRow[] | null) || []).map((course) => ({
     ...course,
     enrolled_count: course.enrollments?.[0]?.count ?? 0,
   }));
 
   const result = { 
     courses,
     fetchedAt: Date.now()
   };
 
   if (redis) {
     try {
       await redis.set(cacheKey, result, { ex: 86400 }); // 24 hours TTL
       console.log("✅ Redis cache updated with fresh data");
     } catch (err) {
       console.error("Redis set error:", err);
     }
   }
 
   return result;
 }

export default async function CoursesPage() {
  const initialData = await getInitialCoursesData();
  return <CoursesPageClient initialData={initialData} />;
}
