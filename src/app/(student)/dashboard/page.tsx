import { getStudentDashboardDataAction } from "@/app/actions/dashboard";

export default async function StudentDashboardPage() {
  const initialData = await getStudentDashboardDataAction();
  
  const StudentDashboardClient = (await import("@/components/dashboard/StudentDashboardClient")).default;
  return <StudentDashboardClient initialData={initialData} />;
}
