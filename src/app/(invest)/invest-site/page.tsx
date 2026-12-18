import type { Metadata } from "next";
import InvestmentsHome from "@/components/investments/InvestmentsHome";
import { metadata as base } from "@/app/(site)/(public)/investments/page";
import { onInvestSite } from "@/lib/seo/host";

// Reads published research on each request, like the main-site page.
export const dynamic = "force-dynamic";

export const metadata: Metadata = onInvestSite(base, "/");
export default function Page() {
    return <InvestmentsHome variant="invest" />;
}
