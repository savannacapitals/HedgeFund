import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { MAX_API_BODY_BYTES, UPLOAD_PATH, clientIp, isCrossSiteWrite, ruleForPath } from "@/lib/security/request";
import { rateLimit } from "@/lib/security/rate-limit";
import { INVEST_PREFIX, SITE_COOKIE, investOrigin, investRedirectsEnabled, investShortPath, isInvestHostName, isPreviewHostName } from "@/lib/seo/host";
import { siteOrigin } from "@/lib/seo/site";

// Pages the investments site serves itself. Everything else on that address belongs to the main site.
const INVEST_PAGES = /^\/(approach|risk|fee-calculator|investor-relations(\/[^/]+)?|email-confirmed|strategies(\/[^/]+)?|login|register|reset-password(\/update)?|investor(\/[^/]+)?)\/?$/;
const SHARED_FILES = /^\/(sitemap\.xml|robots\.txt|manifest\.webmanifest|icon|apple-icon|opengraph-image|twitter-image|ir\/[^/]+\.pdf$)/;

type SiteDecision = { redirect: URL } | { rewrite: URL } | { notFound: true } | null;

/** Works out which site a page request belongs to. Returns null when the request should simply carry on. */
function routeBySite(request: NextRequest, onInvest: boolean): SiteDecision {
    const { pathname, search } = request.nextUrl;
    if (pathname === INVEST_PREFIX || pathname.startsWith(`${INVEST_PREFIX}/`)) return { notFound: true };

    if (onInvest) {
        if (pathname.startsWith("/api/") || pathname.startsWith("/auth/") || SHARED_FILES.test(pathname)) return null;
        if (pathname === "/investments" || pathname.startsWith("/investments/")) {
            const to = request.nextUrl.clone();
            to.pathname = investShortPath(pathname);
            return { redirect: to };
        }
        if (pathname === "/" || INVEST_PAGES.test(pathname)) {
            // Signing in here lands on the investor portal, not the learning dashboard.
            if (pathname === "/login" && !request.nextUrl.searchParams.has("next")) {
                const to = request.nextUrl.clone();
                to.searchParams.set("next", "/investor");
                return { redirect: to };
            }
            const to = request.nextUrl.clone();
            to.pathname = `${INVEST_PREFIX}${pathname === "/" ? "" : pathname}`;
            return { rewrite: to };
        }
        // Anything else (Academy, research, guides, legal pages...) lives on the main site.
        const preview = isPreviewHostName(request.headers.get("host"));
        const to = new URL(preview ? request.nextUrl.origin : siteOrigin());
        to.pathname = pathname;
        to.search = search;
        if (preview) to.searchParams.set("site", "main");
        return { redirect: to };
    }

    if (investRedirectsEnabled() && !isPreviewHostName(request.headers.get("host"))) {
        if (pathname === "/investments" || pathname.startsWith("/investments/")) {
            const to = new URL(investOrigin());
            to.pathname = investShortPath(pathname);
            return { redirect: to };
        }
        if (pathname === "/investor" || pathname.startsWith("/investor/")) {
            const to = new URL(investOrigin());
            to.pathname = pathname;
            return { redirect: to };
        }
    }
    return null;
}

// Runs before every page and API request.
//  1. Blocks writes that were started from another website (cross-site request forgery).
//  2. Refuses oversized API bodies.
//  3. Rate limits API calls per visitor address, before any database work happens.
//  4. Keeps the Supabase login session fresh (only for visitors who actually have a session cookie).
export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // Preview and local testing: ?site=invest / ?site=main picks which site this browser sees.
    const host = request.headers.get("host");
    const switchTo = request.nextUrl.searchParams.get("site");
    if ((switchTo === "invest" || switchTo === "main") && isPreviewHostName(host) && !isInvestHostName(host)) {
        const to = request.nextUrl.clone();
        to.searchParams.delete("site");
        const res = NextResponse.redirect(to);
        res.cookies.set(SITE_COOKIE, switchTo, { path: "/", httpOnly: true, sameSite: "lax", maxAge: switchTo === "invest" ? 60 * 60 * 8 : 0 });
        return res;
    }
    const onInvest = isInvestHostName(host) || (isPreviewHostName(host) && request.cookies.get(SITE_COOKIE)?.value === "invest");
    const isApiPath = pathname.startsWith("/api/");
    const decision = isApiPath ? null : routeBySite(request, onInvest);
    if (decision && "notFound" in decision) return new NextResponse("Not found", { status: 404 });
    if (decision && "redirect" in decision) return NextResponse.redirect(decision.redirect, 308);
    const isApi = pathname.startsWith("/api/");
    const isWebhook = pathname.startsWith("/api/webhooks/");

    if (isApi) {
        const extra: string[] = [];
        try {
            if (process.env.NEXT_PUBLIC_SITE_URL) extra.push(new URL(process.env.NEXT_PUBLIC_SITE_URL).origin);
            if (process.env.NEXT_PUBLIC_INVEST_URL) extra.push(new URL(process.env.NEXT_PUBLIC_INVEST_URL).origin);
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

    const carryOn = () => (decision && "rewrite" in decision ? NextResponse.rewrite(decision.rewrite, { request }) : NextResponse.next({ request }));
    let response = carryOn();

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
                response = carryOn();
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
