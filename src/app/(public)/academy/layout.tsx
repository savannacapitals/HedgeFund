import type { Metadata } from "next";
import { absoluteUrl, breadcrumbLd, jsonLd } from "@/lib/seo/site";

export const metadata: Metadata = {
    title: "Savanna Academy: trading and financial markets courses",
    description:
        "Structured courses in trading, financial markets, investment analysis, macroeconomics and risk, with certificates you can verify, plus private tutoring and the Killzone Journal.",
    alternates: { canonical: "/academy" },
    openGraph: { url: "/academy", title: "Savanna Academy", type: "website" },
};

const academyLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "Savanna Academy",
    url: absoluteUrl("/academy"),
    parentOrganization: { "@type": "Organization", name: "Savanna Capitals", url: absoluteUrl("/") },
};

export default function AcademyLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(academyLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([["Academy", "/academy"]])) }} />
            {children}
        </>
    );
}
