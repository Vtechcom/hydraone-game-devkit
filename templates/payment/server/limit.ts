// In-process rate limit: each key has a bucket of requests that refills over time.

/** Forgotten keys cost nothing: a bucket left alone this long is full again. */
const MAX_KEYS = 10_000

export interface Limiter {
  /** Takes one request. Returns 0 when allowed, otherwise the seconds to wait. */
  take(key: string): number
}

export function createLimiter(burst: number, perSecond: number): Limiter {
  const buckets = new Map<string, { left: number; at: number }>()

  return {
    take(key) {
      const now = Date.now()
      const bucket = buckets.get(key)
      const left = bucket ? Math.min(burst, bucket.left + ((now - bucket.at) / 1000) * perSecond) : burst
      // Re-inserted, so that the first key of the map is the one unused the longest.
      buckets.delete(key)
      if (buckets.size >= MAX_KEYS) buckets.delete(buckets.keys().next().value!)
      buckets.set(key, { left: left >= 1 ? left - 1 : left, at: now })
      return left >= 1 ? 0 : Math.ceil((1 - left) / perSecond)
    },
  }
}
