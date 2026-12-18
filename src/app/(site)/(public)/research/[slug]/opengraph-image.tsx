import { getArticleBySlug } from "@/lib/research/data";
import { SOCIAL_CARD_SIZE, socialCard } from "@/lib/seo/social-card";

export const alt = "Savanna Research report";
export const size = SOCIAL_CARD_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const article = await getArticleBySlug(slug);
    return socialCard(article?.category || "Research", article?.title || "Savanna Research");
}
