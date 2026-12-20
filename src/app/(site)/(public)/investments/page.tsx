import type { Metadata } from "next";
import InvestmentsHome from "@/components/investments/InvestmentsHome";

// Reads published research on each request, like the research library.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    alternates: { canonical: "/investments" },
    title: "Savanna Strategic Opportunities Fund",
    description:
        "The Savanna Strategic Opportunities Fund, authorised in Mauritius and open to eligible investors: an actively managed, multi-asset, closed-ended pooled vehicle targeting selected African and global opportunities. Not an offer to the public.",
};

export default function InvestmentsPage() {
    return <InvestmentsHome />;
}
