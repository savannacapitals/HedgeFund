/**
 * Fixed-window rate limiter.
 *
 *  - With UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN set (Vercel Marketplace -> Upstash Redis), counts are shared by
 *    every server instance, so the limit holds however many instances Vercel starts. This is the setting to use in production.
 *  - Without them it falls back to a per-instance memory counter. That still slows a single noisy client, but an attacker whose
 *    requests land on many instances gets more through.
 *
 * If the shared store is unreachable the request is allowed (the site stays up) and the memory counter is used instead.
 */
export interface RateResult { allowed: boolean; remaining: number; retryAfter: number }

interface Bucket { count: number; resetAt: number }
const memory = new Map<string, Bucket>();
const MAX_KEYS = 20_000;

function memoryLimit(key: string, limit: number, windowSeconds: number, now: number): RateResult {
    if (memory.size > MAX_KEYS) {
        for (const [k, b] of memory) if (b.resetAt <= now) memory.delete(k);
        if (memory.size > MAX_KEYS) memory.clear(); // under a flood, forget old counters rather than grow without bound
    }
    let b = memory.get(key);
    if (!b || b.resetAt <= now) {
        b = { count: 0, resetAt: now + windowSeconds * 1000 };
        memory.set(key, b);
    }
    b.count += 1;
    return { allowed: b.count <= limit, remaining: Math.max(0, limit - b.count), retryAfter: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
}

async function sharedLimit(key: string, limit: number, windowSeconds: number): Promise<RateResult | null> {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    try {
        const res = await fetch(`${url.replace(/\/$/, "")}/pipeline`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify([["INCR", key], ["EXPIRE", key, String(windowSeconds), "NX"], ["TTL", key]]),
            signal: AbortSignal.timeout(800),
            cache: "no-store",
        });
        if (!res.ok) return null;
        const out = (await res.json()) as Array<{ result?: number }>;
        const count = Number(out?.[0]?.result);
        const ttl = Number(out?.[2]?.result);
        if (!Number.isFinite(count)) return null;
        return { allowed: count <= limit, remaining: Math.max(0, limit - count), retryAfter: ttl > 0 ? ttl : windowSeconds };
    } catch {
        return null;
    }
}

export async function rateLimit(key: string, limit: number, windowSeconds: number, now = Date.now()): Promise<RateResult> {
    return (await sharedLimit(`rl:${key}`, limit, windowSeconds)) ?? memoryLimit(key, limit, windowSeconds, now);
}

/** Test helper: forget all in-memory counters. */
export function resetMemoryLimiter() {
    memory.clear();
}
