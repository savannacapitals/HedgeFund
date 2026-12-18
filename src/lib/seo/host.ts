/**
 * Two addresses, one project: the main site (savannacapitals.co.ke) and the investments site (invest.savannacapitals.co.ke).
 * The proxy decides which one a request is for, and serves the investments pages from /invest-site/* internally.
 */
export const INVEST_PREFIX = "/invest-site";
/** Preview-only switch (set with ?site=invest or ?site=main) so the subdomain can be tried on a Vercel preview address. */
export const SITE_COOKIE = "sc-site";

/** Public address of the investments site. Setting NEXT_PUBLIC_INVEST_URL also switches on redirects from the main site. */
export function investOrigin(): string {
    const fallback = "https://invest.savannacapitals.co.ke";
    try {
        return new URL(process.env.NEXT_PUBLIC_INVEST_URL || fallback).origin;
    } catch {
        return fallback;
    }
}

/** True once the subdomain is live and the main site should send investment visitors to it. */
export function investRedirectsEnabled(): boolean {
    return !!process.env.NEXT_PUBLIC_INVEST_URL;
}

/** True for invest.* addresses (including invest.localhost for local testing). */
export function isInvestHostName(host: string | null | undefined): boolean {
    return !!host && host.toLowerCase().startsWith("invest.");
}

/** Addresses where the ?site= switch is allowed: previews and local development only, never the live domains. */
export function isPreviewHostName(host: string | null | undefined): boolean {
    const h = (host || "").toLowerCase().split(":")[0];
    return h.endsWith(".vercel.app") || h === "localhost" || h.endsWith(".localhost");
}

/** Maps a main-site investments path to its short path on the investments site. */
export function investShortPath(pathname: string): string {
    const rest = pathname.replace(/^\/investments/, "");
    return rest === "" || rest === "/" ? "/" : rest;
}

/** Page metadata for the investments site: the same text as the main-site page, with the canonical address on the subdomain. */
export function onInvestSite<T extends { alternates?: unknown; openGraph?: unknown }>(base: T, path: string): T {
    const url = `${investOrigin()}${path === "/" ? "" : path}`;
    return {
        ...base,
        alternates: { canonical: url },
        openGraph: base.openGraph ? { ...(base.openGraph as object), url } : base.openGraph,
    };
}
