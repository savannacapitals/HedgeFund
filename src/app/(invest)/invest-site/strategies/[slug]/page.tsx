import type { Metadata } from "next";
import Page, { generateMetadata as baseMetadata, generateStaticParams } from "@/app/(site)/(public)/investments/strategies/[slug]/page";
import { onInvestSite } from "@/lib/seo/host";

export const dynamicParams = false;
export { generateStaticParams };

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await props.params;
    return onInvestSite(await baseMetadata(props), `/strategies/${slug}`);
}
export default Page;
