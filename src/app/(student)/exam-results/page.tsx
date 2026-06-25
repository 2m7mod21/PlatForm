import { getExamResultsAction } from "@/app/actions/exam-results";
import { ExamResultsPageClient } from "@/components/exam-results/ExamResultsPageClient";

export const metadata = {
  title: "نتائج الاختبارات - منصة مستر مسعود شوقي",
  description: "سجل جميع اختباراتك ودرجاتك",
};

export default async function ExamResultsListPage() {
  const initialData = await getExamResultsAction();

  return <ExamResultsPageClient initialData={initialData} />;
}
