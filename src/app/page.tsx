import HomePage from "@/components/home/HomePage";
import { createPublicClient } from "@/lib/supabase/public";

// Force dynamic or set revalidation as needed
export const revalidate = 3600; // 1 hour

async function getInitialCourses() {
  const supabase = createPublicClient();
  try {
    const { data } = await supabase
      .from("courses")
      .select("id, title, description, thumbnail_url, grade_level, price")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(3);
    
    return data || [];
  } catch (error) {
    console.error("Error fetching initial courses:", error);
    return [];
  }
}

export default async function Home() {
  const initialCourses = await getInitialCourses();

  return (
    <HomePage initialCourses={initialCourses} />
  );
}

