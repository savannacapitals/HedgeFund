import type { Metadata } from "next";
import Page, { metadata as base } from "@/app/(site)/(public)/investments/investor-relations/page";
import { onInvestSite } from "@/lib/seo/host";

export const metadata: Metadata = onInvestSite(base, "/investor-relations");
export default Page;
