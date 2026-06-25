"use client";

type CacheEnvelope<T> = {
  data: T;
  updatedAt: number;
};

type CacheReadResult<T> = {
  data: T | null;
  isFresh: boolean;
  isStale: boolean;
  updatedAt: number | null;
};

const CACHE_VERSION = "v2.0.0"; // ⬅️ تم تحديثه لمسح الكاش القديم
const STORAGE_PREFIX = "manasa-cache";
const memoryCache = new Map<string, CacheEnvelope<unknown>>();

function toStorageKey(key: string) {
  return `${STORAGE_PREFIX}:${CACHE_VERSION}:${key}`;
}

function isBrowser() {
  return false; // 🚀 Disable localStorage caching to rely on Redis/Server fresh data
}

export function buildScopedCacheKey(scope: string, userId?: string | null) {
  return `${scope}:${userId || "guest"}`;
}

export function readClientCache<T>(key: string, maxAgeMs: number): CacheReadResult<T> {
  const now = Date.now();
  const fromMemory = memoryCache.get(key) as CacheEnvelope<T> | undefined;

  if (fromMemory) {
    const isFresh = now - fromMemory.updatedAt <= maxAgeMs;
    return {
      data: fromMemory.data,
      isFresh,
      isStale: !isFresh,
      updatedAt: fromMemory.updatedAt,
    };
  }

  if (!isBrowser()) {
    return { data: null, isFresh: false, isStale: false, updatedAt: null };
  }

  try {
    const raw = window.localStorage.getItem(toStorageKey(key));
    if (!raw) {
      return { data: null, isFresh: false, isStale: false, updatedAt: null };
    }

    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    memoryCache.set(key, parsed);

    const isFresh = now - parsed.updatedAt <= maxAgeMs;
    return {
      data: parsed.data,
      isFresh,
      isStale: !isFresh,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { data: null, isFresh: false, isStale: false, updatedAt: null };
  }
}


export function writeClientCache<T>(key: string, data: T) {
  const envelope: CacheEnvelope<T> = {
    data,
    updatedAt: Date.now(),
  };

  memoryCache.set(key, envelope);

  if (!isBrowser()) {
    return;
  }

  try {
    window.localStorage.setItem(toStorageKey(key), JSON.stringify(envelope));
  } catch {
    // Ignore storage quota and serialization errors.
  }
}

export function clearClientCache(key: string) {
  memoryCache.delete(key);

  if (!isBrowser()) {
    return;
  }

  try {
    window.localStorage.removeItem(toStorageKey(key));
  } catch {
    // Ignore storage access errors.
  }
}

export function updateClientCache<T>(key: string, updater: (current: T | null) => T | null) {
  const current = readClientCache<T>(key, Number.MAX_SAFE_INTEGER).data;
  const next = updater(current);

  if (next === null) {
    clearClientCache(key);
    return;
  }

  writeClientCache(key, next);
}
