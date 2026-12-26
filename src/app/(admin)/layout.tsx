import { redirect } from "next/navigation";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { getAdminUser } from "@/lib/auth/verify-admin";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Authoritative server-side check: middleware only sees cookie presence,
  // so any signed-in student would otherwise render the admin shell.
  const adminUser = await getAdminUser();
  if (!adminUser) {
    redirect("/admin-login?redirect=/admin");
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col lg:flex-row rtl">
      <AdminSidebar />
      <main className="flex-1 flex flex-col min-w-0 min-h-screen lg:pr-72">
        <div className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
