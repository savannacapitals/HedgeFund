import type { Metadata } from "next";
import Page, { metadata as base } from "@/app/(site)/(public)/investments/strategies/page";
import { onInvestSite } from "@/lib/seo/host";

export const metadata: Metadata = onInvestSite(base, "/strategies");
export default Page;
