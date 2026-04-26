import { createClient } from "@/lib/supabase/server";
import HomePage from "@/components/home/HomePage";

export const metadata = {
  title: "أحمد سامي عبد الرحمن — مدرس الرياضيات",
  description: "المنصة الرسمية للأستاذ أحمد سامي عبد الرحمن مدرس الرياضيات للمرحلة الإعدادية والثانوية.",
};

import { Suspense } from "react";

export default async function Home() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courses")
    .select("id, title, description, thumbnail_url, grade_level, price")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(3);

  if (error) {
    console.error("Home page data error:", error);
  }

  return (
    <Suspense fallback={<div className="p-20 text-center">جاري التحميل...</div>}>
      <HomePage initialCourses={data ?? []} />
    </Suspense>
  );
}
