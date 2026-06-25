export default function LoadingAdminDashboard() {
  return (
    <div className="rtl" dir="rtl">
      <div className="space-y-6">
        <div className="h-28 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 h-80 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
          <div className="h-80 rounded-2xl border border-slate-200/60 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        </div>
      </div>
    </div>
  );
}

