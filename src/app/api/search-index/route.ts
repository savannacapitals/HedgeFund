import { getPublishedArticles } from "@/lib/research/data";

/** Public list of published research, used by the site search (Ctrl or Cmd + K). Nothing private is included. */
export async function GET() {
    const { articles } = await getPublishedArticles();
    return Response.json(
        {
            articles: articles.map((a) => ({ title: a.title, href: `/research/${a.slug}`, category: a.category, tags: a.tags, summary: a.summary })),
        },
        { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
}
