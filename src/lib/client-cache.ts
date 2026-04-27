"use client";

type CacheEnvelope<T> = {
  data: T;
  updatedAt: number;
};

type CacheReadResult<T> = {
  data: T | null;
  isFresh: boolean;
  updatedAt: number | null;
};

const CACHE_VERSION = "v1.0.2"; // ⬅️ Change this to invalidate all cache
const STORAGE_PREFIX = "manasa-cache";
const memoryCache = new Map<string, CacheEnvelope<unknown>>();

function toStorageKey(key: string) {
  return `${STORAGE_PREFIX}:${CACHE_VERSION}:${key}`;
}

function isBrowser() {
  return typeof window !== "undefined";
}

export function buildScopedCacheKey(scope: string, userId?: string | null) {
  return `${scope}:${userId || "guest"}`;
}

export function readClientCache<T>(key: string, maxAgeMs: number): CacheReadResult<T> {
  const now = Date.now();
  const fromMemory = memoryCache.get(key) as CacheEnvelope<T> | undefined;

  if (fromMemory) {
    return {
      data: fromMemory.data,
      isFresh: now - fromMemory.updatedAt <= maxAgeMs,
      updatedAt: fromMemory.updatedAt,
    };
  }

  if (!isBrowser()) {
    return { data: null, isFresh: false, updatedAt: null };
  }

  try {
    const raw = window.localStorage.getItem(toStorageKey(key));
    if (!raw) {
      return { data: null, isFresh: false, updatedAt: null };
    }

    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    memoryCache.set(key, parsed);

    return {
      data: parsed.data,
      isFresh: now - parsed.updatedAt <= maxAgeMs,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { data: null, isFresh: false, updatedAt: null };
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
