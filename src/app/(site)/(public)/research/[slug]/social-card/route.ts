import { getArticleBySlug } from "@/lib/research/data";
import { socialCard } from "@/lib/seo/social-card";

// A fixed address for each report's share image. The opengraph-image file is served under a generated name.
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const article = await getArticleBySlug(slug);
    if (!article) return new Response("Not found", { status: 404 });
    return socialCard(article.category || "Research", article.title);
}
