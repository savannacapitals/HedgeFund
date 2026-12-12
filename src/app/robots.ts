import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/seo/site";

// Public pages are open to search engines and AI assistants. Private areas stay out of every index.
export default function robots(): MetadataRoute.Robots {
    const origin = siteOrigin();
    return {
        rules: [
            {
                userAgent: "*",
                allow: "/",
                disallow: ["/admin", "/api/", "/dashboard", "/checkout", "/learn", "/community", "/auth", "/login", "/register", "/reset-password"],
            },
        ],
        sitemap: `${origin}/sitemap.xml`,
        host: origin,
    };
}
