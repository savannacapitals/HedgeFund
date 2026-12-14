import { getPublishedArticles } from "@/lib/research/data";
import { absoluteUrl } from "@/lib/seo/site";

export const revalidate = 3600;

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** RSS feed, so readers and news apps can follow new research. */
export async function GET() {
    const { articles, failed } = await getPublishedArticles();
    if (failed) return new Response("Feed temporarily unavailable", { status: 503 });
    const items = articles
        .slice(0, 30)
        .map((a) => {
            const link = escape(absoluteUrl(`/research/${encodeURIComponent(a.slug)}`));
            const date = a.publishedAt ? `<pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>` : "";
            return `<item><title>${escape(a.title)}</title><link>${link}</link><guid>${link}</guid>${date}<category>${escape(a.category)}</category><description>${escape(a.summary)}</description></item>`;
        })
        .join("");
    const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Savanna Research</title><link>${escape(absoluteUrl("/research"))}</link><description>Independent analysis of African and global markets.</description><language>en</language>${items}</channel></rss>`;
    return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
