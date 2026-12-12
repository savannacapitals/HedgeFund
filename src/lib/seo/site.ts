/** The public web address of the site. Set NEXT_PUBLIC_SITE_URL in hosting to the live domain. */
export function siteOrigin(): string {
    const fallback = "https://hedge-fund-ruby.vercel.app";
    try {
        return new URL(process.env.NEXT_PUBLIC_SITE_URL || fallback).origin;
    } catch {
        return fallback;
    }
}

/** Serialises structured data for a <script type="application/ld+json"> tag without allowing a "</script>" breakout. */
export function jsonLd(data: unknown): string {
    return JSON.stringify(data).replace(/</g, "\\u003c");
}
