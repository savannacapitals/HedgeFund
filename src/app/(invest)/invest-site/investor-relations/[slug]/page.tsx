import type { Metadata } from "next";
import Page, { generateMetadata as baseMetadata, generateStaticParams } from "@/app/(site)/(public)/investments/investor-relations/[slug]/page";
import { onInvestSite } from "@/lib/seo/host";

// Unknown slugs reach the page so it can call notFound() inside this site's header and footer.
export const dynamicParams = true;
export { generateStaticParams };

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await props.params;
    if (!generateStaticParams().some((p) => p.slug === slug)) {
        return { title: "Page not found", robots: { index: false, follow: false } };
    }
    return onInvestSite(await baseMetadata(props), `/investor-relations/${slug}`);
}
export default Page;
