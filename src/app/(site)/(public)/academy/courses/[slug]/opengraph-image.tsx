import { getPublicCourse } from "@/lib/academy/public";
import { SOCIAL_CARD_SIZE, socialCard } from "@/lib/seo/social-card";

export const alt = "Savanna Academy course";
export const size = SOCIAL_CARD_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const course = await getPublicCourse(slug);
    return socialCard("Savanna Academy", course?.title || "Financial education");
}
