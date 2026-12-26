import { GUIDES, getGuide } from "@/lib/guides/content";
import { socialCard } from "@/lib/seo/social-card";

// A fixed address for each guide's share image, so page tags and structured data can both point to it.
export const dynamic = "force-static";

export function generateStaticParams() {
    return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const guide = getGuide(slug);
    if (!guide) return new Response("Not found", { status: 404 });
    return socialCard(guide.topic, guide.title);
}
