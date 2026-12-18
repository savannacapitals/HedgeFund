import type { Metadata } from "next";
import InvestmentsHome from "@/components/investments/InvestmentsHome";

// Reads published research on each request, like the research library.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    alternates: { canonical: "/investments" },
    title: "Proposed fund: Savanna Strategic Opportunities Fund",
    description:
        "Savanna Capitals' proposed Savanna Strategic Opportunities Fund: an actively managed, multi-asset, closed-ended pooled vehicle targeting selected African and global opportunities. Proposed; not an offer.",
};

export default function InvestmentsPage() {
    return <InvestmentsHome />;
}
