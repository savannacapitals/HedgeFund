import type { Metadata } from "next";
import Page, { metadata as base } from "@/app/(site)/(public)/investments/risk/page";
import { onInvestSite } from "@/lib/seo/host";

export const metadata: Metadata = onInvestSite(base, "/risk");
export default Page;
