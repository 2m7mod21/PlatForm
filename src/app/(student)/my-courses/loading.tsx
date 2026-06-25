export default function LoadingMyCourses() {
  return (
    <div className="rtl" dir="rtl">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
        <div className="h-9 w-44 rounded-2xl bg-foreground/5 animate-pulse" />
        <div className="h-10 w-full md:w-80 rounded-2xl bg-foreground/5 animate-pulse" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-[360px] rounded-[2.2rem] border border-card-border bg-card shadow-card-shadow animate-pulse" />
        ))}
      </div>
    </div>
  );
}

