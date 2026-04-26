"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  ChevronRight,
  Clock,
  BookOpen,
  Award,
  Target,
  Activity,
  Star,
  Search,
  ArrowLeft,
  GraduationCap,
  BarChart2,
  Calendar,
  Phone,
  Mail,
  User,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Loader2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getStudentProgressOverviewAdmin } from "@/app/actions/admin";

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const item = {
  hidden: { y: 20, opacity: 0 },
  show: { y: 0, opacity: 1 },
};

function formatMinutes(mins: number | string | null | undefined) {
  const m = typeof mins === "string" ? parseFloat(mins) : mins;
  if (!m || isNaN(m) || m <= 0) return "0 د";
  if (m < 60) return `${Math.round(m)} د`;
  const hours = Math.floor(m / 60);
  const minutes = Math.round(m % 60);
  return minutes > 0 ? `${hours}س ${minutes}د` : `${hours}س`;
}

function ScoreBar({ score }: { score: number }) {
  const pct = Number.isNaN(score) ? 0 : Math.min(100, Math.max(0, score));
  const color = pct >= 80 ? "bg-emerald-500" : pct >= 60 ? "bg-amber-500" : "bg-rose-500";

  return (
    <div className="flex items-center gap-2 w-full">
      <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden min-w-[60px]">
        <div className={cn("h-full rounded-full transition-all duration-700", color)} style={{ width: `${pct}%` }} />
      </div>
      <span className={cn("text-[10px] font-black w-8 text-right", pct >= 80 ? "text-emerald-600" : pct >= 60 ? "text-amber-600" : "text-rose-600")}>
        {Math.round(pct)}%
      </span>
    </div>
  );
}

export default function StudentProfilePage() {
  const params = useParams();
  const router = useRouter();
  const studentId = params.id as string;
  const supabase = createClient();

  const [loading, setLoading] = React.useState(true);
  const [profile, setProfile] = React.useState<any>(null);
  const [summary, setSummary] = React.useState<any>(null);
  const [courses, setCourses] = React.useState<any[]>([]);
  const [quizzes, setQuizzes] = React.useState<any[]>([]);
  const [sessions, setSessions] = React.useState<any[]>([]);
  
  const [courseSearch, setCourseSearch] = React.useState("");
  const [quizSearch, setQuizSearch] = React.useState("");
  const [sessionSearch, setSessionSearch] = React.useState("");

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    try {
      // Fetch basic profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", studentId)
        .single();
      
      if (profileData) setProfile(profileData);

      // Fetch overview data using existing server action
      const result = await getStudentProgressOverviewAdmin(studentId);
      if (result.success) {
        setSummary(result.summary);
        setCourses(result.courseProgress || []);
        setQuizzes(result.quizDetails || []);
        setSessions(result.sessions || []);
      }
    } catch (error) {
      console.error("Error fetching student profile:", error);
    } finally {
      setLoading(false);
    }
  }, [studentId, supabase]);

  React.useEffect(() => {
    if (studentId) fetchData();
  }, [fetchData, studentId]);

  const filteredCourses = courses.filter(c => 
    c.course?.title?.toLowerCase().includes(courseSearch.toLowerCase()) ||
    c.course?.subject?.toLowerCase().includes(courseSearch.toLowerCase())
  );

  const filteredQuizzes = quizzes.filter(q => 
    q.title?.toLowerCase().includes(quizSearch.toLowerCase())
  );

  const filteredSessions = sessions.filter(s => 
    new Date(s.created_at || s.started_at).toLocaleDateString("ar-EG").includes(sessionSearch)
  );

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950">
        <Loader2 className="w-12 h-12 animate-spin text-[var(--primary)]" />
        <p className="text-slate-500 font-bold animate-pulse">جاري تحميل ملف الطالب...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950 rtl" dir="rtl">
        <XCircle className="w-16 h-16 text-rose-500" />
        <h1 className="text-2xl font-black">الطالب غير موجود</h1>
        <Button onClick={() => router.back()}>العودة للخلف</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-20 rtl" dir="rtl">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => router.back()}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <ArrowLeft className="w-6 h-6 text-slate-500" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[var(--primary)] to-blue-600 flex items-center justify-center text-white text-xl font-black shadow-lg">
                {(profile.full_name_ar || profile.full_name || "?")[0]}
              </div>
              <div>
                <h1 className="text-xl font-black text-slate-900 dark:text-white leading-none mb-1">
                  {profile.full_name_ar || profile.full_name}
                </h1>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black bg-[var(--primary-soft)] text-[var(--primary)] px-2 py-0.5 rounded-full uppercase">
                    {profile.grade_level}
                  </span>
                  {profile.approval_status === "approved" ? (
                    <span className="text-[10px] font-black bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 flex items-center gap-1 px-2 py-0.5 rounded-full">
                      <ShieldCheck className="w-3 h-3" /> نشط
                    </span>
                  ) : (
                    <span className="text-[10px] font-black bg-rose-100 dark:bg-rose-900/30 text-rose-600 flex items-center gap-1 px-2 py-0.5 rounded-full">
                      <ShieldAlert className="w-3 h-3" /> {profile.approval_status === "pending" ? "قيد المراجعة" : "معلق"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          <Button onClick={fetchData} variant="outline" size="sm" className="gap-2 rounded-xl h-10 font-bold">
            <RefreshCw className="w-4 h-4" />
            تحديث
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Quick Stats */}
        <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "وقت التعلم الكلي", value: formatMinutes(summary?.totalLearningMinutes || 0), icon: Clock, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
            { label: "الكورسات الملتحق بها", value: summary?.totalCourses || 0, icon: GraduationCap, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
            { label: "محاولات الاختبارات", value: summary?.totalQuizAttempts || 0, icon: Target, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/20" },
            { label: "الشهادات المحصلة", value: summary?.totalCertificates || 0, icon: Award, color: "text-[var(--primary)]", bg: "bg-[var(--primary-soft)]" },
          ].map((stat, i) => (
            <motion.div key={i} variants={item} className={cn("p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex items-center gap-4")}>
              <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0", stat.bg)}>
                <stat.icon className={cn("w-6 h-6", stat.color)} />
              </div>
              <div className="text-right">
                <p className="text-2xl font-black text-slate-900 dark:text-white">{stat.value}</p>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Main Content (Left Column in LTR, Right in RTL) */}
          <div className="lg:col-span-2 space-y-8">
            {/* Courses Section */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-black flex items-center gap-2">
                  <BookOpen className="w-6 h-6 text-emerald-500" />
                  الكورسات وتقدم الدراسة
                </h2>
                <div className="relative w-64">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="ابحث عن كورس..."
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    className="w-full pr-10 pl-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>
              </div>
              
              <div className="grid sm:grid-cols-2 gap-4">
                {filteredCourses.length === 0 ? (
                  <div className="col-span-2 py-10 bg-white dark:bg-slate-900 rounded-[2rem] border border-dashed border-slate-200 dark:border-slate-800 text-center">
                    <p className="text-slate-400 font-bold">لا يوجد نتائج بحث</p>
                  </div>
                ) : (
                  filteredCourses.map((c) => (
                    <div key={c.id} className="bg-white dark:bg-slate-900 p-5 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm group">
                      <div className="flex items-start justify-between gap-4 mb-4">
                         <div className="text-right">
                            <h3 className="font-black text-sm text-slate-900 dark:text-white group-hover:text-[var(--primary)] transition-colors leading-tight">
                              {c.course?.title}
                            </h3>
                            <p className="text-[10px] font-bold text-slate-400 mt-1">{c.course?.subject} • {c.course?.grade_level}</p>
                         </div>
                         <span className="text-xs font-black text-[var(--primary)]">{c.progress_percent}%</span>
                      </div>
                      <div className="space-y-3">
                         <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                           <div className="h-full bg-[var(--primary)] rounded-full transition-all duration-1000" style={{ width: `${c.progress_percent}%` }} />
                         </div>
                         <div className="flex items-center justify-between text-[10px] font-bold text-slate-400">
                           <span>{c.completed_contents}/{c.total_contents} درس مكتمل</span>
                           <span>منذ: {new Date(c.enrolled_at).toLocaleDateString("ar-EG")}</span>
                         </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Quizzes Section */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-black flex items-center gap-2">
                  <BarChart2 className="w-6 h-6 text-amber-500" />
                  سجل الاختبارات والنتائج
                </h2>
                <div className="relative w-64">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="ابحث عن اختبار..."
                    value={quizSearch}
                    onChange={(e) => setQuizSearch(e.target.value)}
                    className="w-full pr-10 pl-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right">
                    <thead className="bg-slate-50/50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                      <tr>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">الاختبار</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">النتيجة</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">الوقت المستغرق</th>
                        <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">التاريخ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50 dark:divide-slate-800/50">
                      {filteredQuizzes.length === 0 ? (
                        <tr><td colSpan={4} className="px-6 py-10 text-center text-slate-400 font-bold">لا يوجد بيانات</td></tr>
                      ) : (
                        filteredQuizzes.map((q) => (
                          <tr key={q.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="px-6 py-4">
                              <p className="font-bold text-sm text-slate-900 dark:text-white">{q.title}</p>
                              <p className="text-[10px] text-slate-400">{q.total_score} نقطة محققة</p>
                            </td>
                            <td className="px-6 py-4 min-w-[150px]">
                              <ScoreBar score={q.score_pct} />
                            </td>
                            <td className="px-6 py-4">
                              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {Math.floor(q.total_time_seconds / 60)}د {q.total_time_seconds % 60}ث
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <span className="text-xs font-bold text-slate-500">
                                {new Date(q.submitted_at).toLocaleDateString("ar-EG")}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </div>

          {/* Sidebar (Right Column in LTR, Left in RTL) */}
          <div className="space-y-8">
            {/* Contact Details */}
            <section className="bg-white dark:bg-slate-900 p-6 rounded-[2rem] border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
              <h3 className="font-black text-lg flex items-center gap-2">
                <User className="w-5 h-5 text-[var(--primary)]" />
                معلومات التواصل
              </h3>
              <div className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-600">
                    <Phone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase">هاتف الطالب</p>
                    <p className="font-bold text-slate-900 dark:text-white" dir="ltr">{profile.phone}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/20 flex items-center justify-center text-amber-600">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase">هاتف ولي الأمر</p>
                    <p className="font-bold text-slate-900 dark:text-white" dir="ltr">{profile.parent_phone || "غير مسجل"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 flex items-center justify-center text-indigo-600">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase">البريد الإلكتروني</p>
                    <p className="font-bold text-slate-900 dark:text-white truncate">{profile.email || "بدون إيميل"}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center text-emerald-600">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase">تاريخ الانضمام</p>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {new Date(profile.created_at).toLocaleDateString("ar-EG")}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Sessions Log */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-lg flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-500" />
                  جلسات التعلم
                </h3>
                <div className="relative w-32">
                  <input 
                    type="text" 
                    placeholder="التاريخ..."
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[10px] font-bold"
                  />
                </div>
              </div>
              <div className="space-y-3 max-h-[600px] overflow-y-auto no-scrollbar pr-2">
                {filteredSessions.length === 0 ? (
                  <p className="text-center py-6 text-slate-400 text-xs font-bold bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800">لا يوجد جلسات مسجلة</p>
                ) : (
                  filteredSessions.map((s, idx) => (
                    <div key={idx} className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between">
                       <span className="text-xs font-black text-blue-600 bg-blue-50 dark:bg-blue-900/20 px-2 py-1 rounded-lg">
                         {formatMinutes(s.duration_minutes)}
                       </span>
                       <div className="text-right">
                         <p className="text-[10px] font-black text-slate-900 dark:text-white">جلسة تعلم منصة</p>
                         <p className="text-[9px] text-slate-400 font-bold">{new Date(s.created_at || s.started_at).toLocaleString("ar-EG")}</p>
                       </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
