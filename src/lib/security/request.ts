/** Small, pure helpers for inspecting incoming requests. Used by the proxy and covered by tests. */

/** The visitor's address as set by the hosting platform (it overwrites any value a client sends). */
export function clientIp(headers: { get(name: string): string | null }): string {
    const real = headers.get("x-real-ip");
    if (real) return real.trim();
    const forwarded = headers.get("x-forwarded-for");
    return forwarded ? forwarded.split(",")[0].trim() : "unknown";
}

/**
 * Cross-site request forgery guard for browser requests that change data.
 * Browsers always send an Origin header on POST/PUT/PATCH/DELETE, so a different origin means a request started on another site.
 * Requests with no Origin (curl, server-to-server) are not browser form posts and are left to the route's own authentication.
 */
export function isCrossSiteWrite(method: string, origin: string | null, host: string | null, extraAllowedOrigins: string[] = []): boolean {
    if (!["POST", "PUT", "PATCH", "DELETE"].includes(method.toUpperCase())) return false;
    if (!origin) return false;
    if (origin === "null") return true;
    let parsed: URL;
    try {
        parsed = new URL(origin);
    } catch {
        return true;
    }
    if (host && parsed.host === host) return false;
    return !extraAllowedOrigins.some((o) => o === parsed.origin);
}

export interface RateRule { name: string; limit: number; windowSeconds: number }

/** Which rate rule applies to an API path. Webhooks have their own secret checks, so their ceiling is generous. */
export function ruleForPath(pathname: string): RateRule | null {
    if (!pathname.startsWith("/api/")) return null;
    if (pathname.startsWith("/api/webhooks/")) return { name: "webhook", limit: 120, windowSeconds: 60 };
    if (pathname.startsWith("/api/investments/enquiries")) return { name: "enquiry", limit: 10, windowSeconds: 600 };
    if (pathname.startsWith("/api/newsletter")) return { name: "newsletter", limit: 8, windowSeconds: 600 };
    if (pathname.startsWith("/api/contact")) return { name: "contact", limit: 8, windowSeconds: 600 };
    if (pathname.startsWith("/api/csp-report")) return { name: "csp", limit: 30, windowSeconds: 60 };
    if (pathname.startsWith("/api/search-index")) return { name: "search", limit: 40, windowSeconds: 60 };
    if (pathname.startsWith("/api/admin/")) return { name: "admin", limit: 120, windowSeconds: 60 };
    return { name: "api", limit: 90, windowSeconds: 60 };
}

/** Largest request body accepted by the proxy. The document upload route enforces its own, larger limit. */
export const MAX_API_BODY_BYTES = 1024 * 1024;
export const UPLOAD_PATH = /^\/api\/investor\/documents\/?$/;
