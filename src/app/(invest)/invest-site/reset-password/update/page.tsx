import type { Metadata } from "next";
import Page from "@/app/(site)/(auth)/reset-password/update/page";

// Private area: kept out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default Page;
