import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { MAX_API_BODY_BYTES, UPLOAD_PATH, clientIp, isCrossSiteWrite, ruleForPath } from "@/lib/security/request";
import { rateLimit } from "@/lib/security/rate-limit";

// Runs before every page and API request.
//  1. Blocks writes that were started from another website (cross-site request forgery).
//  2. Refuses oversized API bodies.
//  3. Rate limits API calls per visitor address, before any database work happens.
//  4. Keeps the Supabase login session fresh (only for visitors who actually have a session cookie).
export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;
    const isApi = pathname.startsWith("/api/");
    const isWebhook = pathname.startsWith("/api/webhooks/");

    if (isApi) {
        const extra: string[] = [];
        try {
            if (process.env.NEXT_PUBLIC_SITE_URL) extra.push(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin);
        } catch { /* ignore a badly formed setting */ }

        if (!isWebhook && isCrossSiteWrite(request.method, request.headers.get("origin"), request.headers.get("host"), extra)) {
            return NextResponse.json({ error: "Request blocked." }, { status: 403 });
        }

        const length = Number(request.headers.get("content-length") || 0);
        if (length > MAX_API_BODY_BYTES && !UPLOAD_PATH.test(pathname)) {
            return NextResponse.json({ error: "Request too large." }, { status: 413 });
        }

        const rule = ruleForPath(pathname);
        if (rule) {
            const result = await rateLimit(`${rule.name}:${clientIp(request.headers)}`, rule.limit, rule.windowSeconds);
            if (!result.allowed) {
                return NextResponse.json(
                    { error: "Too many requests. Please wait a moment and try again." },
                    { status: 429, headers: { "Retry-After": String(result.retryAfter), "Cache-Control": "no-store" } },
                );
            }
        }
    }

    let response = NextResponse.next({ request });

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) return response;

    // Anonymous visitors have no session to refresh, so do not spend a database round trip on them.
    if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return response;

    const supabase = createServerClient(url, anonKey, {
        cookies: {
            getAll() {
                return request.cookies.getAll();
            },
            setAll(cookiesToSet) {
                cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
                response = NextResponse.next({ request });
                cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
            },
        },
    });

    try {
        await supabase.auth.getUser();
    } catch (err) {
        // If Supabase is unreachable the page should still load
        console.error("Session refresh failed:", err);
    }

    return response;
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
