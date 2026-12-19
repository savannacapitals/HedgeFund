import type { Metadata } from "next";
import Page, { generateMetadata as baseMetadata, generateStaticParams } from "@/app/(site)/(public)/investments/strategies/[slug]/page";
import { onInvestSite } from "@/lib/seo/host";

// Unknown slugs must reach the page so it can call notFound() and show the investments 404 inside this site's header and footer.
// (With dynamicParams = false Next skips the page and shows the main site's 404 instead.)
export const dynamicParams = true;
export { generateStaticParams };

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await props.params;
    // An unknown strategy gets no canonical address and is kept out of search results.
    if (!generateStaticParams().some((p) => p.slug === slug)) {
        return { title: "Page not found", robots: { index: false, follow: false } };
    }
    return onInvestSite(await baseMetadata(props), `/strategies/${slug}`);
}
export default Page;
