import { getProgressDataAction } from "@/app/actions/progress";
import { ProgressPageClient } from "@/components/progress/ProgressPageClient";

export const metadata = {
  title: "التقدم الدراسي - منصة مستر مسعود شوقي",
  description: "متابعة تطورك ومستواك الأكاديمي",
};

export default async function ProgressPage() {
  const initialData = await getProgressDataAction();

  return <ProgressPageClient initialData={initialData} />;
}
