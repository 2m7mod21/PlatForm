export default function LoadingProgress() {
  return (
    <div className="rtl space-y-6" dir="rtl">
      <div className="h-9 w-52 rounded-2xl bg-foreground/5 animate-pulse" />
      <div className="h-32 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-36 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse"
            style={{ animationDelay: `${i * 70}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
