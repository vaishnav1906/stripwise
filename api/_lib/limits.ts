// Gentle protection: a per-visitor rate limit and a short-lived answer cache, so a popular medicine is not fetched
// from a pharmacy over and over. (Memory is per server instance; Vercel's firewall adds a proper limit on top.)

const hits = new Map<string, number[]>();

/** True when this visitor may start another lookup (max `limit` per `windowMs`). */
export function allow(key: string, limit = 6, windowMs = 60_000, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
  return true;
}

export function resetLimits() {
  hits.clear();
}

export class TtlCache<T> {
  private map = new Map<string, { at: number; value: T }>();
  private ttlMs: number;
  private max: number;

  constructor(ttlMs: number, max = 200) {
    this.ttlMs = ttlMs;
    this.max = max;
  }

  get(key: string, now = Date.now()): T | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (now - e.at > this.ttlMs) {
      this.map.delete(key);
      return undefined;
    }
    return e.value;
  }

  set(key: string, value: T, now = Date.now()) {
    if (this.map.size >= this.max) this.map.delete(this.map.keys().next().value as string);
    this.map.set(key, { at: now, value });
  }

  clear() {
    this.map.clear();
  }
}
