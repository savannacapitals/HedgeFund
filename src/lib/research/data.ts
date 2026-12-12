import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { HOUSE_AUTHOR, normalizeCategory, readingMinutes, type ResearchSummary } from "./format";

/**
 * SERVER ONLY. Reads the `research_articles` table with the public (anonymous) key, so row-level
 * security still decides what a visitor can see (published articles only). Results are cached and
 * tagged "research"; the admin content API expires that tag whenever an article is saved or deleted.
 * No cookies are read here, so nothing user-specific can ever end up in the cache.
 */

export const RESEARCH_TAG = "research";
const REVALIDATE_SECONDS = 3600; // safety net; admin edits expire the cache immediately

function publicClient() {
    return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false },
    });
}

interface LibraryRow {
    id: string;
    title: string;
    slug: string;
    summary: string | null;
    category: string | null;
    tags: string[] | null;
    body: string | null;
    published_at: string | null;
    created_at: string | null;
}

export interface ResearchArticle extends ResearchSummary {
    body: string;
}

function toArticle(row: LibraryRow): ResearchArticle {
    const body = String(row.body || "");
    return {
        id: row.id,
        title: row.title,
        slug: row.slug,
        summary: String(row.summary || "").trim(),
        category: normalizeCategory(row.category || ""),
        tags: Array.isArray(row.tags) ? row.tags.filter(Boolean) : [],
        author: HOUSE_AUTHOR,
        publishedAt: row.published_at || row.created_at || "",
        readingMinutes: readingMinutes(body),
        body,
    };
}

// Errors are thrown inside the cached functions so a failed lookup is never cached.
const loadPublished = unstable_cache(
    async (): Promise<ResearchSummary[]> => {
        const { data, error } = await publicClient()
            .from("research_articles")
            .select("id, title, slug, summary, category, tags, body, published_at, created_at")
            .eq("status", "published")
            .order("published_at", { ascending: false, nullsFirst: false })
            .limit(100);
        if (error || !data) throw new Error("research list unavailable");
        return (data as LibraryRow[]).map((row) => {
            // The body is only needed here to work out the reading time; it is not sent to the browser.
            const { body: _body, ...summary } = toArticle(row);
            return summary;
        });
    },
    ["research:published"],
    { tags: [RESEARCH_TAG], revalidate: REVALIDATE_SECONDS },
);

const loadBySlug = unstable_cache(
    async (slug: string): Promise<ResearchArticle | null> => {
        const { data, error } = await publicClient()
            .from("research_articles")
            .select("id, title, slug, summary, category, tags, body, published_at, created_at")
            .eq("slug", slug)
            .eq("status", "published")
            .maybeSingle();
        if (error) throw new Error("research article unavailable");
        return data ? toArticle(data as LibraryRow) : null;
    },
    ["research:by-slug"],
    { tags: [RESEARCH_TAG], revalidate: REVALIDATE_SECONDS },
);

/** Everything published, newest first. `failed` is true when the database could not be reached. */
export async function getPublishedArticles(): Promise<{ articles: ResearchSummary[]; failed: boolean }> {
    try {
        return { articles: await loadPublished(), failed: false };
    } catch {
        return { articles: [], failed: true };
    }
}

export async function getArticleBySlug(slug: string): Promise<ResearchArticle | null> {
    try {
        return await loadBySlug(slug);
    } catch {
        return null;
    }
}
