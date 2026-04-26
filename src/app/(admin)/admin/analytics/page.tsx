"use client";

import { useEffect, useMemo, useState } from "react";
import { Activity, BarChart3, BookOpen, CreditCard, DollarSign, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type SummaryCard = {
  label: string;
  value: string;
  helper: string;
  icon: typeof Users;
  accent: string;
};

export default function AnalyticsPage() {
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    students: 0,
    activeStudents: 0,
    enrollments: 0,
    paidRevenue: 0,
    paidPayments: 0,
    pendingPayments: 0,
    deliveredOrders: 0,
    watchMinutes: 0,
  });
  const [gradeBreakdown, setGradeBreakdown] = useState<{ grade: string; count: number }[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [profilesResponse, enrollmentsResponse, paymentsResponse, ordersResponse, sessionsResponse] =
          await Promise.all([
            supabase.from("profiles").select("id, role, approval_status, grade_level"),
            supabase.from("enrollments").select("id"),
            supabase.from("payments").select("status, amount_egp"),
            supabase.from("book_orders").select("status"),
            supabase.from("student_sessions").select("duration_minutes, started_at"),
          ]);

        const profiles = (profilesResponse.data || []) as { id?: string; role?: string; approval_status?: string; grade_level?: string }[];
        const enrollments = (enrollmentsResponse.data || []) as { id?: string }[];
        const payments = (paymentsResponse.data || []) as { status?: string; amount_egp?: string | number }[];
        const orders = (ordersResponse.data || []) as { status?: string }[];
        const sessions = (sessionsResponse.data || []) as { duration_minutes?: string | number; started_at?: string }[];

        const studentProfiles = profiles.filter((profile) => profile.role === "student");
        const activeStudents = studentProfiles.filter((profile) =>
          ["active", "approved"].includes(profile.approval_status || ""),
        ).length;

        const gradeMap = studentProfiles.reduce<Record<string, number>>((accumulator, profile) => {
          const grade = profile.grade_level || "غير محدد";
          accumulator[grade] = (accumulator[grade] || 0) + 1;
          return accumulator;
        }, {});

        setStats({
          students: studentProfiles.length,
          activeStudents,
          enrollments: enrollments.length,
          paidRevenue: payments
            .filter((payment) => payment.status === "paid")
            .reduce((sum, payment) => sum + Number(payment.amount_egp || 0), 0),
          paidPayments: payments.filter((payment) => payment.status === "paid").length,
          pendingPayments: payments.filter((payment) => payment.status === "pending").length,
          deliveredOrders: orders.filter((order) => order.status === "delivered").length,
          watchMinutes: sessions.reduce((sum, session) => sum + Number(session.duration_minutes || 0), 0),
        });

        setGradeBreakdown(
          Object.entries(gradeMap)
            .map(([grade, count]) => ({ grade, count }))
            .sort((left, right) => right.count - left.count),
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchData();
  }, []);

  const cards = useMemo<SummaryCard[]>(
    () => [
      {
        label: "إجمالي الطلاب",
        value: stats.students.toLocaleString("ar-EG"),
        helper: `${stats.activeStudents} مفعل`,
        icon: Users,
        accent: "from-blue-500/20 to-blue-500/5 text-blue-300",
      },
      {
        label: "الاشتراكات الحالية",
        value: stats.enrollments.toLocaleString("ar-EG"),
        helper: "إجمالي التسجيلات",
        icon: BookOpen,
        accent: "from-emerald-500/20 to-emerald-500/5 text-emerald-300",
      },
      {
        label: "إجمالي المحصل",
        value: `${stats.paidRevenue.toLocaleString("ar-EG")} ج.م`,
        helper: `${stats.pendingPayments} دفعة معلقة`,
        icon: DollarSign,
        accent: "from-amber-500/20 to-amber-500/5 text-amber-300",
      },
      {
        label: "إجمالي المشاهدة",
        value: `${stats.watchMinutes.toLocaleString("ar-EG")} دقيقة`,
        helper: `${stats.deliveredOrders} طلب كتاب مكتمل`,
        icon: Activity,
        accent: "from-violet-500/20 to-violet-500/5 text-violet-300",
      },
    ],
    [stats],
  );

  const activeRate = stats.students > 0 ? Math.round((stats.activeStudents / stats.students) * 100) : 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div>
        <h1 className="text-3xl font-black text-white">التقارير والإحصائيات</h1>
        <p className="mt-1 text-sm font-bold text-[#8B97B8]">
          لوحة متناسقة مع طابع الإدارة الداكن مع نفس الخفة في تحميل البيانات.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="rounded-[2rem] border border-white/10 bg-[#0B1220] p-5 shadow-2xl shadow-black/20">
            <div className="mb-5 flex items-center justify-between">
              <div className={`rounded-2xl bg-gradient-to-br p-3 ${card.accent}`}>
                <card.icon className="h-5 w-5" />
              </div>
              <span className="text-[10px] font-black text-[#7481A2]">Live</span>
            </div>
            <p className="text-sm font-black text-[#95A2C3]">{card.label}</p>
            <p className="mt-2 text-3xl font-black text-white">{loading ? "..." : card.value}</p>
            <p className="mt-1 text-xs font-bold text-[#7481A2]">{card.helper}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr,0.9fr]">
        <div className="rounded-[2rem] border border-white/10 bg-[#0B1220] p-6 shadow-2xl shadow-black/20">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-2xl bg-white/5 p-3 text-[#C1CAE2]">
              <BarChart3 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">توزيع الطلاب حسب الصف</h2>
              <p className="text-sm font-bold text-[#7E8AA8]">رؤية مباشرة للكثافة الحالية داخل المنصة.</p>
            </div>
          </div>

          <div className="space-y-4">
            {loading ? (
              Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="h-16 animate-pulse rounded-2xl bg-[#121A2D]" />
              ))
            ) : gradeBreakdown.length > 0 ? (
              gradeBreakdown.map((item) => {
                const percentage = stats.students > 0 ? Math.round((item.count / stats.students) * 100) : 0;
                return (
                  <div key={item.grade} className="rounded-2xl border border-white/10 bg-[#121A2D] p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-black text-white">{item.grade}</span>
                      <span className="text-sm font-black text-[#AAB5D3]">{item.count} طالب</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-black/20">
                      <div className="h-full rounded-full bg-gradient-to-r from-blue-400 to-cyan-300" style={{ width: `${percentage}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 bg-[#121A2D] p-8 text-center text-[#8B97B8]">
                لا توجد بيانات طلاب كافية لعرض التوزيع.
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-[2rem] border border-white/10 bg-[#0B1220] p-6 shadow-2xl shadow-black/20">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-2xl bg-emerald-500/10 p-3 text-emerald-300">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-white">صحة العمليات</h2>
                <p className="text-sm font-bold text-[#7E8AA8]">مؤشرات سريعة للحسابات والمدفوعات.</p>
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between text-sm font-black">
                  <span className="text-white">تفعيل الطلاب</span>
                  <span className="text-emerald-300">{activeRate}%</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-black/20">
                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" style={{ width: `${activeRate}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#121A2D] p-4">
                  <p className="text-[10px] font-black text-[#7481A2]">دفعات معلقة</p>
                  <p className="mt-2 text-2xl font-black text-white">{stats.pendingPayments}</p>
                </div>
                <div className="rounded-2xl bg-[#121A2D] p-4">
                  <p className="text-[10px] font-black text-[#7481A2]">طلبات كتب مكتملة</p>
                  <p className="mt-2 text-2xl font-black text-white">{stats.deliveredOrders}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-[#0B1220] p-6 shadow-2xl shadow-black/20">
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-2xl bg-amber-500/10 p-3 text-amber-300">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-black text-white">ملخص سريع</h2>
                <p className="text-sm font-bold text-[#7E8AA8]">قراءة تنفيذية مختصرة وواضحة.</p>
              </div>
            </div>

            <ul className="space-y-3 text-sm font-bold text-[#D0D8ED]">
              <li className="rounded-2xl bg-[#121A2D] p-4">
                كل طالب نشط يمثل الآن متوسط {stats.activeStudents > 0 ? Math.round(stats.watchMinutes / stats.activeStudents) : 0} دقيقة مشاهدة تقريبًا.
              </li>
              <li className="rounded-2xl bg-[#121A2D] p-4">
                متوسط الإيراد لكل عملية دفع ناجحة هو{" "}
                {stats.paidRevenue > 0 && stats.paidPayments > 0
                  ? `${Math.round(stats.paidRevenue / stats.paidPayments).toLocaleString("ar-EG")} ج.م`
                  : "0 ج.م"}
                .
              </li>
              <li className="rounded-2xl bg-[#121A2D] p-4">
                الواجهة الحالية تحتفظ بالأداء لأنها تعتمد على بطاقات ومؤشرات CSS فقط بدون مكتبات رسوم ثقيلة.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
