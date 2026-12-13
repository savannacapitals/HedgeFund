import { siteOrigin } from "@/lib/seo/site";

// Tells security researchers how to report a problem (RFC 9116).
export function GET() {
    const origin = siteOrigin();
    const expires = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString();
    const body = [`Contact: ${origin}/contact`, `Expires: ${expires}`, "Preferred-Languages: en", `Canonical: ${origin}/.well-known/security.txt`, ""].join("\n");
    return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
