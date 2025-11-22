type CacheEntry = { ts: number; value: any; ttl: number };

const MEMORY_CACHE = new Map<string, CacheEntry>();

export function getFromCache(key: string) {
  const e = MEMORY_CACHE.get(key);
  if (!e) return null;
  if (e.ttl > 0 && Date.now() - e.ts > e.ttl * 1000) {
    MEMORY_CACHE.delete(key);
    return null;
  }
  return e.value;
}

export function setCache(key: string, value: any, ttl = 0) {
  MEMORY_CACHE.set(key, { ts: Date.now(), value, ttl });
}

export function clearCache() {
  MEMORY_CACHE.clear();
}
