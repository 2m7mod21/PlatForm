"use client";

import * as React from "react";
import { Activity, Gauge, TimerReset, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { getStoredWebVitals, type StoredWebVital } from "./WebVitalsTracker";

type VitalSummary = {
  name: string;
  average: number;
  worst: number;
  latestPath: string;
  rating: string;
};

function summarizeVitals(entries: StoredWebVital[]): VitalSummary[] {
  const grouped = new Map<string, StoredWebVital[]>();

  entries.forEach((entry) => {
    const current = grouped.get(entry.name) || [];
    current.push(entry);
    grouped.set(entry.name, current);
  });

  return Array.from(grouped.entries())
    .map(([name, group]) => {
      const average = group.reduce((sum, item) => sum + item.value, 0) / group.length;
      const worst = group.reduce((max, item) => Math.max(max, item.value), 0);
      const latest = group.sort((first, second) => second.timestamp - first.timestamp)[0];

      return {
        name,
        average,
        worst,
        latestPath: latest?.path || "/",
        rating: latest?.rating || "good",
      };
    })
    .sort((first, second) => first.name.localeCompare(second.name));
}

function formatMetricValue(name: string, value: number) {
  if (name === "CLS") {
    return value.toFixed(3);
  }

  return `${Math.round(value)}ms`;
}

export default function AdminPerformanceCard() {
  const [entries, setEntries] = React.useState<StoredWebVital[]>([]);

  React.useEffect(() => {
    const sync = () => setEntries(getStoredWebVitals());

    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("manasa:web-vitals-updated", sync);

    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("manasa:web-vitals-updated", sync);
    };
  }, []);

  const summary = React.useMemo(() => summarizeVitals(entries), [entries]);
  const latestRun = entries[0];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-sm p-5 space-y-4">
      <div className="flex items-center justify-between flex-row-reverse">
        <div className="text-right">
          <h3 className="text-sm font-black text-slate-900 dark:text-white">مراقبة الأداء الفعلية</h3>
          <p className="text-[10px] font-bold text-slate-400">آخر قراءات Web Vitals من الجهاز الحالي</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-[var(--primary)]">
          <Gauge className="w-5 h-5" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 text-right">
          <div className="flex items-center gap-2 justify-end text-slate-400 text-[10px] font-bold">
            <span>عدد العينات</span>
            <Activity className="w-3.5 h-3.5" />
          </div>
          <p className="mt-2 text-xl font-black text-slate-900 dark:text-white tabular-nums">{entries.length}</p>
        </div>
        <div className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 text-right">
          <div className="flex items-center gap-2 justify-end text-slate-400 text-[10px] font-bold">
            <span>آخر صفحة</span>
            <TimerReset className="w-3.5 h-3.5" />
          </div>
          <p className="mt-2 text-xs font-black text-slate-900 dark:text-white truncate" dir="ltr">
            {latestRun?.path || "لا توجد بيانات بعد"}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {summary.length > 0 ? (
          summary.map((item) => (
            <div key={item.name} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3">
              <div className="flex items-center justify-between flex-row-reverse">
                <div className="text-right">
                  <p className="text-xs font-black text-slate-900 dark:text-white">{item.name}</p>
                  <p className="text-[10px] font-bold text-slate-400 truncate" dir="ltr">
                    {item.latestPath}
                  </p>
                </div>
                <span
                  className={cn(
                    "px-2 py-1 rounded-lg text-[10px] font-black uppercase",
                    item.rating === "good"
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/20 dark:text-emerald-400"
                      : item.rating === "needs-improvement"
                        ? "bg-amber-50 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400"
                        : "bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400"
                  )}
                >
                  {item.rating}
                </span>
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>{formatMetricValue(item.name, item.worst)} أسوأ</span>
                <span>{formatMetricValue(item.name, item.average)} متوسط</span>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-5 text-center">
            <TriangleAlert className="w-5 h-5 mx-auto text-slate-300 mb-2" />
            <p className="text-xs font-bold text-slate-400">ستظهر البيانات بعد أول زيارة فعلية للصفحات من نفس المتصفح.</p>
          </div>
        )}
      </div>
    </div>
  );
}
