import { getQuizzesDataAction } from "@/app/actions/quizzes-data";
import { QuizzesPageClient } from "@/components/quizzes/QuizzesPageClient";

export const metadata = {
  title: "الاختبارات - منصة مستر مسعود شوقي",
  description: "اختبر معلوماتك وقس مستواك الأكاديمي",
};

export default async function QuizzesPage() {
  const initialData = await getQuizzesDataAction();

  return <QuizzesPageClient initialData={initialData} />;
}
