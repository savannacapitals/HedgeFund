import type { Metadata } from "next";
import Page, { metadata as base } from "@/app/(site)/(public)/investments/approach/page";
import { onInvestSite } from "@/lib/seo/host";

export const metadata: Metadata = onInvestSite(base, "/approach");
export default Page;
