import { AdminSidebar } from "@/components/layout/AdminSidebar";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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
