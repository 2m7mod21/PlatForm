export default function LoadingStudentDashboard() {
  return (
    <div className="rtl" dir="rtl">
      <div className="space-y-6">
        <div className="h-10 w-48 rounded-2xl bg-foreground/5 animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse" />
          ))}
        </div>
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-72 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse" />
          <div className="h-72 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse" />
        </div>
        <div className="h-64 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse" />
      </div>
    </div>
  );
}

