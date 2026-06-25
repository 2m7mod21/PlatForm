import { Redis } from "@upstash/redis";

/**
 * Global Redis client instance for Upstash.
 * Ensure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are set in .env
 */
const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

const isRedisEnabled = 
  redisUrl && 
  redisUrl !== "placeholder" && 
  redisUrl.startsWith("https") && 
  redisToken && 
  redisToken !== "placeholder";

export const redis = isRedisEnabled 
  ? new Redis({ url: redisUrl, token: redisToken })
  : null;

if (!redis) {
  console.warn("⚠️ [Redis] Redis is disabled or incorrectly configured. Falling back to direct database calls.");
}

/**
 * Utility for building cache keys to avoid collisions
 */
export const buildCacheKey = (...parts: string[]) => {
  return `manasa:${parts.join(":")}`;
};

/**
 * Default cache TTL (Time To Live) in seconds
 */
export const DEFAULT_CACHE_TTL = 3600; // 1 hour
