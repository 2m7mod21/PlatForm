"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import {
  Loader2,
  Trophy,
  Clock,
  Search,
  FileText,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  CheckCircle,
  XCircle,
  RotateCcw,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AttemptRow {
  id: string;
  quiz_id: string;
  total_score: number;
  max_score: number;
  percentage: number;
  submitted_at: string;
  status: string;
  quizzes: {
    title_ar: string | null;
    title: string | null;
    passing_score: number | null;
  } | null;
}

const ITEMS = 8;

function gradeInfo(pct: number) {
  if (pct >= 90) return { label: "ممتاز",    ring: "bg-violet-500" };
  if (pct >= 80) return { label: "جيد جداً", ring: "bg-blue-500"   };
  if (pct >= 65) return { label: "جيد",      ring: "bg-cyan-500"   };
  if (pct >= 50) return { label: "مقبول",    ring: "bg-amber-500"  };
  return              { label: "ضعيف",     ring: "bg-rose-500"   };
}

function ScoreRing({ pct, size = 56 }: { pct: number; size?: number }) {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (pct / 100) * circ;
  const { ring } = gradeInfo(pct);
  const color = ring.replace("bg-", "");

  const colorMap: Record<string, string> = {
    "violet-500": "#8b5cf6",
    "blue-500":   "#3b82f6",
    "cyan-500":   "#06b6d4",
    "amber-500":  "#f59e0b",
    "rose-500":   "#f43f5e",
  };
  const stroke = colorMap[color] ?? "#8b5cf6";

  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="currentColor" strokeWidth={4} className="text-slate-100 dark:text-slate-800" />
      <circle
        cx={size/2} cy={size/2} r={r} fill="none"
        stroke={stroke} strokeWidth={4}
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circ}`}
        style={{ transition: "stroke-dasharray 0.7s ease" }}
      />
    </svg>
  );
}

export default function ExamResultsListPage() {
  const { profile } = useAuth();
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [search, setSearch]   = useState("");
  const [filter, setFilter]   = useState<"all" | "passed" | "failed">("all");
  const [page, setPage]       = useState(1);

  useEffect(() => { setPage(1); }, [search, filter]);

  useEffect(() => {
    async function load() {
      if (!profile) return;
      const cached = localStorage.getItem(`exam_results_${profile.id}`);
      if (cached) { setAttempts(JSON.parse(cached)); setLoading(false); }
      try {
        const { data, error } = await supabase
          .from("quiz_attempts")
          .select(`id,quiz_id,total_score,max_score,percentage,submitted_at,status,quizzes(title_ar,title,passing_score)`)
          .eq("student_id", profile.id)
          .order("submitted_at", { ascending: false });
        if (!error && data) {
          setAttempts(data as any);
          localStorage.setItem(`exam_results_${profile.id}`, JSON.stringify(data));
        }
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    }
    load();
  }, [profile]);

  const filtered = attempts.filter(a => {
    const title = (a.quizzes?.title_ar || a.quizzes?.title || "").toLowerCase();
    const ps = a.quizzes?.passing_score ?? 50;
    const pass = (a.percentage || 0) >= ps;
    return title.includes(search.toLowerCase()) &&
      (filter === "all" || (filter === "passed" && pass) || (filter === "failed" && !pass));
  });

  const passCount = attempts.filter(a => (a.percentage||0) >= (a.quizzes?.passing_score ?? 50)).length;
  const avgPct    = attempts.length ? Math.round(attempts.reduce((s,a) => s+(a.percentage||0), 0) / attempts.length) : 0;
  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS));
  const items      = filtered.slice((page-1)*ITEMS, page*ITEMS);

  return (
    <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 pb-20 space-y-6 rtl" dir="rtl">

      {/* ── Header ── */}
      <div className="pt-6 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--primary-soft)] flex items-center justify-center border border-[var(--primary)]/20 shrink-0">
              <Trophy className="w-5 h-5 text-[var(--primary)]" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight leading-none">سجل الاختبارات</h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">نتائج وتقارير جميع اختباراتك</p>
            </div>
          </div>

          {/* Stats strip */}
          {!loading && attempts.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              {[
                { label: "إجمالي",  val: attempts.length,  color: "text-[var(--primary)]" },
                { label: "ناجح",    val: passCount,         color: "text-emerald-600" },
                { label: "متوسط",   val: `${avgPct}%`,     color: "text-slate-700 dark:text-slate-200" },
              ].map(s => (
                <div key={s.label} className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-center min-w-[52px]">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">{s.label}</p>
                  <p className={cn("text-base font-black mt-1 leading-none", s.color)}>{s.val}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Search & filter ── */}
      {!loading && attempts.length > 0 && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="search"
              placeholder="ابحث عن اختبار..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full h-10 pr-10 pl-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10 outline-none font-medium text-slate-900 dark:text-white text-sm transition-all placeholder:text-slate-400"
            />
          </div>
          <div className="flex gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit shrink-0">
            {(["all","passed","failed"] as const).map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={cn(
                  "h-8 px-4 rounded-lg text-xs font-black transition-all",
                  filter === f
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                )}
              >
                {f === "all" ? "الكل" : f === "passed" ? "ناجح" : "راسب"}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── States ── */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <Loader2 className="w-8 h-8 text-[var(--primary)] animate-spin" />
          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">جاري التحميل...</p>
        </div>

      ) : attempts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-5 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl">
          <div className="w-16 h-16 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center">
            <FileText className="w-8 h-8 text-slate-300" />
          </div>
          <div>
            <h2 className="text-base font-black text-slate-900 dark:text-white">لا توجد اختبارات بعد</h2>
            <p className="text-sm text-slate-500 mt-1">لم تكمل أي اختبار حتى الآن</p>
          </div>
          <Button asChild className="h-10 px-6 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-black text-sm hover:opacity-90">
            <Link href="/my-courses">تصفح دوراتي</Link>
          </Button>
        </div>

      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 gap-4">
          <p className="text-sm text-slate-500 font-bold">لا توجد نتائج مطابقة</p>
          <button onClick={() => { setSearch(""); setFilter("all"); }}
            className="flex items-center gap-1.5 text-xs font-black text-[var(--primary)] hover:underline">
            <RotateCcw className="w-3.5 h-3.5" /> إعادة التعيين
          </button>
        </div>

      ) : (
        <>
          <AnimatePresence mode="wait">
            <motion.ul key={page} initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }} transition={{ duration:0.2 }}
              className="space-y-2.5"
            >
              {items.map((attempt, i) => {
                const quiz  = attempt.quizzes;
                const title = quiz?.title_ar || quiz?.title || "اختبار محذوف";
                const ps    = quiz?.passing_score ?? 50;
                const pct   = attempt.percentage || 0;
                const pass  = pct >= ps;
                const { label } = gradeInfo(pct);

                return (
                  <motion.li key={attempt.id}
                    initial={{ opacity:0, y:6 }} animate={{ opacity:1, y:0 }} transition={{ delay: i * 0.04 }}
                  >
                    <Link href={`/quizzes/${attempt.quiz_id}/results?attemptId=${attempt.id}`}
                      className="group flex items-center gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[var(--primary)]/40 hover:shadow-md rounded-2xl px-4 py-3.5 transition-all duration-200"
                    >
                      {/* Score ring */}
                      <div className="relative shrink-0 flex items-center justify-center w-14 h-14">
                        <ScoreRing pct={pct} size={56} />
                        <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-slate-800 dark:text-white">{pct}%</span>
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0 text-right">
                        <p className="font-black text-sm text-slate-900 dark:text-white truncate leading-tight">{title}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {/* Pass/Fail badge */}
                          <span className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black border leading-none",
                            pass
                              ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 border-emerald-200 dark:border-emerald-800"
                              : "bg-rose-50 dark:bg-rose-900/20 text-rose-600 border-rose-200 dark:border-rose-800"
                          )}>
                            {pass ? <CheckCircle className="w-2.5 h-2.5" /> : <XCircle className="w-2.5 h-2.5" />}
                            {pass ? "ناجح" : "غير مجتاز"}
                          </span>
                          {/* Grade */}
                          <span className="text-[10px] font-black text-slate-400">{label}</span>
                          {/* Date */}
                          <span className="flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                            <Clock className="w-2.5 h-2.5" />
                            {new Date(attempt.submitted_at).toLocaleDateString("ar-EG", { day:"numeric", month:"short", year:"numeric" })}
                          </span>
                        </div>
                      </div>

                      {/* Score fraction */}
                      <div className="shrink-0 text-right hidden xs:block">
                        <p className="text-xs text-slate-400 font-bold leading-none mb-1">الدرجة</p>
                        <p className="font-black text-sm leading-none">
                          <span className={pass ? "text-emerald-600" : "text-rose-500"}>{attempt.total_score}</span>
                          <span className="text-slate-300 dark:text-slate-600 text-xs"> /{attempt.max_score}</span>
                        </p>
                      </div>

                      {/* Arrow */}
                      <ChevronLeft className="w-4 h-4 text-slate-300 group-hover:text-[var(--primary)] group-hover:-translate-x-1 transition-all shrink-0" />
                    </Link>
                  </motion.li>
                );
              })}
            </motion.ul>
          </AnimatePresence>

          {/* ── Pagination ── */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-1.5 pt-2" dir="ltr">
              <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={page===1}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 disabled:opacity-30 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-all">
                <ChevronLeft className="w-4 h-4" />
              </button>

              {Array.from({length: totalPages}, (_,i) => i+1)
                .filter(p => p===1 || p===totalPages || Math.abs(p-page)<=1)
                .reduce<(number|"…")[]>((acc, p, i, arr) => {
                  if (i > 0 && p - (arr[i-1] as number) > 1) acc.push("…");
                  acc.push(p); return acc;
                }, [])
                .map((p, i) => p === "…"
                  ? <span key={`d${i}`} className="w-8 flex justify-center text-slate-400 text-sm">…</span>
                  : <button key={p} onClick={() => setPage(p as number)}
                      className={cn("w-8 h-8 rounded-lg border text-sm font-black transition-all",
                        page===p ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]"
                                 : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[var(--primary)] hover:text-[var(--primary)]"
                      )}
                    >{p}</button>
                )
              }

              <button onClick={() => setPage(p => Math.min(totalPages,p+1))} disabled={page===totalPages}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 disabled:opacity-30 hover:border-[var(--primary)] hover:text-[var(--primary)] transition-all">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Count */}
          <p className="text-center text-[11px] text-slate-400 font-medium pb-2">
            عرض {Math.min((page-1)*ITEMS+1, filtered.length)}–{Math.min(page*ITEMS, filtered.length)} من {filtered.length} اختبار
          </p>
        </>
      )}
    </div>
  );
}
