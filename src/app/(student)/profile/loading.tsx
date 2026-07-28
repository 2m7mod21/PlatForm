export default function LoadingProfile() {
  return (
    <div className="rtl space-y-6 max-w-2xl mx-auto" dir="rtl">
      <div className="h-9 w-44 rounded-2xl bg-foreground/5 animate-pulse" />
      <div className="h-40 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-[1.5rem] border border-card-border bg-card shadow-card-shadow animate-pulse"
            style={{ animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
