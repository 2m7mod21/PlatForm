export default function LoadingQuizzes() {
  return (
    <div className="rtl space-y-6" dir="rtl">
      <div className="h-9 w-48 rounded-2xl bg-foreground/5 animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-48 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse"
            style={{ animationDelay: `${i * 70}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
