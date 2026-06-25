import { getForumFeedAction } from "@/app/actions/forum-feed";
import { ForumPageClient } from "@/components/forum/ForumPageClient";

export default async function ForumPage() {
  // Pre-fetch the first page of the forum for the student's grade
  // This uses our new Server Action which caches heavily in Redis
  const initialData = await getForumFeedAction(1, "grade", "all", "");

  return <ForumPageClient initialData={initialData} />;
}
