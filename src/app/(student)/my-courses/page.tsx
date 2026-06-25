import MyCoursesPageClient from "@/components/course/MyCoursesPageClient";
import { getMyCoursesDataAction } from "@/app/actions/my-courses";

export default async function MyCoursesPage() {
  // Server-side: fetch from Redis (private per-student cache, 24h TTL).
  // The client component will apply SWR on top (5min stale threshold).
  const initialData = await getMyCoursesDataAction();
  return <MyCoursesPageClient initialData={initialData} />;
}
