/** The public web address of the site. Set NEXT_PUBLIC_SITE_URL in hosting to the live domain. */
export function siteOrigin(): string {
    const fallback = "https://savannacapitals.co.ke";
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

/** Absolute address for a path on this site. */
export function absoluteUrl(path = "/"): string {
    return `${siteOrigin()}${path === "/" ? "" : path}`;
}

/** Breadcrumb data for search results. Pass the trail from the home page down, e.g. [["Academy", "/academy"], ["Course", "/academy/courses/x"]]. */
export function breadcrumbLd(trail: Array<[string, string]>) {
    return {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [["Home", "/"], ...trail].map(([name, path], i) => ({
            "@type": "ListItem",
            position: i + 1,
            name,
            item: absoluteUrl(path),
        })),
    };
}
