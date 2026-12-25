import type { Metadata } from "next";
import EmailConfirmed from "@/components/investments/site/EmailConfirmed";

// Reached only from a confirmation email: kept out of search results.
export const metadata: Metadata = { title: "Email confirmation", robots: { index: false, follow: false } };

export default function Page() {
    return <EmailConfirmed />;
}
