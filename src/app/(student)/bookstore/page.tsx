import BookstorePageClient from "@/components/bookstore/BookstorePageClient";
import { createPublicClient } from "@/lib/supabase/public";
import { redis, buildCacheKey, DEFAULT_CACHE_TTL } from "@/lib/redis";

export const revalidate = 86400; // 24 hours — rely on event-driven invalidation

interface Book {
  id: string;
  title: string;
  description: string | null;
  author: string;
  price: number;
  discount_price: number | null;
  grade_level: string;
  subject: string;
  cover_image_url: string | null;
  stock_quantity: number;
  is_available: boolean;
  status: string;
  total_sold: number;
  created_at: string;
}

interface BookstoreCachePayload {
  books: Book[];
  fetchedAt: number;
}

async function getInitialBookstoreData(): Promise<BookstoreCachePayload> {
  const cacheKey = buildCacheKey("public", "bookstore", "initial");
  const STALE_AFTER = 86400; // 24 hours freshness window — invalidated by admin events

  if (redis) {
    try {
      const cached = await redis.get<BookstoreCachePayload>(cacheKey);
      
      if (cached) {
        const cacheAgeSeconds = (Date.now() - (cached.fetchedAt || 0)) / 1000;
        
        if (cacheAgeSeconds < STALE_AFTER) {
          console.log("🚀 Bookstore data served from Redis (Fresh)");
          return cached;
        }

        console.log("🔄 Bookstore data served from Redis (Stale) - Revalidating in background...");
        // Background refresh
        getFreshBooksAndCache(cacheKey).catch(err => console.error("Bookstore Background Revalidation Error:", err));
        
        return cached;
      }
    } catch (err) {
      console.error("Redis error in Bookstore:", err);
    }
  }

  return await getFreshBooksAndCache(cacheKey);
}

async function getFreshBooksAndCache(cacheKey: string): Promise<BookstoreCachePayload> {
  const supabase = createPublicClient();
  
  const { data: books } = await supabase
    .from("books")
    .select("id, title, description, author, price, discount_price, grade_level, subject, cover_image_url, stock_quantity, is_available, status, total_sold, created_at")
    .eq("status", "published")
    .eq("is_available", true)
    .order("created_at", { ascending: false })
    .limit(50);

  const result = {
    books: (books as Book[] | null) || [],
    fetchedAt: Date.now()
  };

  if (redis) {
    try {
      await redis.set(cacheKey, result, { ex: 86400 }); // 24 hours TTL
      console.log("✅ Bookstore Redis cache updated");
    } catch (err) {
      console.error("Redis set error in Bookstore:", err);
    }
  }

  return result;
}

export default async function BookstorePage() {
  const initialData = await getInitialBookstoreData();
  return <BookstorePageClient initialData={initialData} />;
}
