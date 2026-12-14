import type { Metadata } from "next";

// Private area: kept out of search results. Crawlers must be allowed to read this tag, so these paths are not blocked in robots.txt.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
    return children;
}
