import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";

/**
 * SERVER ONLY. Published courses read with the public (anonymous) key, so row-level security still decides
 * what a visitor can see. Used for page titles, search-engine data and the sitemap. No cookies are read.
 */
export interface PublicCourse {
    id: string;
    slug: string;
    title: string;
    description: string;
    category: string;
    level: string;
    durationHours: number | null;
    price: number;
    currency: string;
}

const loadCourses = unstable_cache(
    async (): Promise<PublicCourse[]> => {
        const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
            auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data, error } = await client.from("courses").select("*").eq("is_published", true);
        if (error) throw error;
        return (data ?? []).map((c: any) => ({
            id: String(c.id),
            slug: String(c.slug),
            title: String(c.title || ""),
            description: String(c.description || "").trim(),
            category: String(c.category || ""),
            level: String(c.level || ""),
            durationHours: c.duration_hours == null ? null : Number(c.duration_hours),
            price: Number(c.price) || 0,
            currency: String(c.currency || "USD"),
        }));
    },
    ["public-courses"],
    { revalidate: 3600, tags: ["courses"] }
);

export async function getPublicCourses(): Promise<PublicCourse[]> {
    try {
        return await loadCourses();
    } catch {
        return [];
    }
}

export async function getPublicCourse(slug: string): Promise<PublicCourse | null> {
    return (await getPublicCourses()).find((c) => c.slug === slug) ?? null;
}
