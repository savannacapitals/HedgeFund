import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ContactWidget from "@/components/ContactWidget";
import { jsonLd, siteOrigin } from "@/lib/seo/site";
import { SITE_DESCRIPTION, SITE_NAME } from "../layout";

/** The main Savanna Capitals website: header, footer and the Contact button around every page in this group. */
// Optional: set NEXT_PUBLIC_SOCIAL_URLS (comma separated) to the official profile addresses, and NEXT_PUBLIC_CONTACT_EMAIL.
function organizationJsonLd() {
    const origin = siteOrigin();
    const sameAs = (process.env.NEXT_PUBLIC_SOCIAL_URLS || "")
        .split(",")
        .map((u) => u.trim())
        .filter((u) => /^https:\/\//.test(u));
    const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
    return {
        "@context": "https://schema.org",
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: SITE_NAME,
        url: origin,
        logo: { "@type": "ImageObject", url: `${origin}/brand/savanna-logo.png` },
        description: SITE_DESCRIPTION,
        founder: { "@type": "Person", name: "Brian Angwenyi", jobTitle: "Founder and Chief Investment Officer" },
        areaServed: ["Kenya", "Africa", "Worldwide"],
        location: ["Nairobi, Kenya"].map((name) => ({ "@type": "Place", name })),
        department: { "@type": "EducationalOrganization", name: "Savanna Academy", url: `${origin}/academy` },
        contactPoint: email ? [{ "@type": "ContactPoint", contactType: "customer support", email, url: `${origin}/contact` }] : undefined,
        sameAs: sameAs.length ? sameAs : undefined,
    };
}

function websiteJsonLd() {
    const origin = siteOrigin();
    return {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": `${origin}/#website`,
        url: origin,
        name: SITE_NAME,
        description: SITE_DESCRIPTION,
        inLanguage: "en",
        publisher: { "@id": `${origin}/#organization` },
    };
}


export default function SiteLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationJsonLd()) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(websiteJsonLd()) }} />
            <SiteHeader />
            <main id="main-content" tabIndex={-1} className="flex-1 overflow-x-clip focus:outline-none">{children}</main>
            <SiteFooter />
            <ContactWidget />
        </>
    );
}
