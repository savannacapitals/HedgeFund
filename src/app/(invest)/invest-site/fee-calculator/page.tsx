import type { Metadata } from "next";
import Page, { metadata as base } from "@/app/(site)/(public)/investments/fee-calculator/page";
import { onInvestSite } from "@/lib/seo/host";

export const metadata: Metadata = onInvestSite(base, "/fee-calculator");
export default Page;
