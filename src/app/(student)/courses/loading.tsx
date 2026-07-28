export default function LoadingCourses() {
  return (
    <div className="rtl space-y-8" dir="rtl">
      {/* Header skeleton */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="h-9 w-52 rounded-2xl bg-foreground/5 animate-pulse" />
        <div className="flex gap-3">
          <div className="h-10 w-32 rounded-2xl bg-foreground/5 animate-pulse" />
          <div className="h-10 w-64 rounded-2xl bg-foreground/5 animate-pulse" />
        </div>
      </div>

      {/* Cards grid skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-[340px] rounded-[2.2rem] border border-card-border bg-card shadow-card-shadow animate-pulse"
            style={{ animationDelay: `${i * 80}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
