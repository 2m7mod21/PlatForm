export default function LoadingWallet() {
  return (
    <div className="rtl space-y-6 max-w-xl mx-auto" dir="rtl">
      <div className="h-9 w-44 rounded-2xl bg-foreground/5 animate-pulse" />
      <div className="h-52 rounded-[2rem] border border-card-border bg-card shadow-card-shadow animate-pulse" />
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-16 rounded-[1.5rem] border border-card-border bg-card shadow-card-shadow animate-pulse"
            style={{ animationDelay: `${i * 50}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
