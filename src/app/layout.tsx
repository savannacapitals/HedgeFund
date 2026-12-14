import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ContactWidget from "@/components/ContactWidget";
import { jsonLd, siteOrigin } from "@/lib/seo/site";
import { SpeedInsights } from "@vercel/speed-insights/next";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains-mono" });

// Needed so the social-preview image gets a full web address. Set NEXT_PUBLIC_SITE_URL to your live domain in hosting.
function siteUrl(): URL {
    try {
        return new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://savannacapitals.co.ke/");
    } catch {
        return new URL("https://savannacapitals.co.ke/");
    }
}

const SITE_NAME = "Savanna Capitals";
const SITE_DESCRIPTION =
    "Independent financial intelligence, African and global market research, professional trading education and a proposed multi-asset fund, from Nairobi, Dubai and New York.";

export const metadata: Metadata = {
    metadataBase: siteUrl(),
    title: { default: "Savanna Capitals | Financial intelligence, research and trading education", template: "%s | Savanna Capitals" },
    description: SITE_DESCRIPTION,
    applicationName: SITE_NAME,
    authors: [{ name: SITE_NAME }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    category: "finance",
    keywords: [
        "African markets research",
        "financial research Kenya",
        "trading education",
        "trading course",
        "investment analysis",
        "Savanna Capitals",
        "Savanna Academy",
        "Nairobi",
    ],
    openGraph: {
        siteName: SITE_NAME,
        type: "website",
        locale: "en_US",
    },
    twitter: { card: "summary_large_image" },
    robots: {
        index: true,
        follow: true,
        googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    },
    formatDetection: { telephone: false, email: false, address: false },
    // Set these in hosting to prove you own the site to Google Search Console and Bing Webmaster Tools.
    verification: {
        google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
        other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
    },
};

// Tells the browser both themes are supported, so built-in controls, scrollbars and the
// mobile address bar match the device setting.
export const viewport: Viewport = {
    colorScheme: "dark light",
    themeColor: [
        { media: "(prefers-color-scheme: light)", color: "#f4f7f6" },
        { media: "(prefers-color-scheme: dark)", color: "#080d12" },
    ],
};

// Runs before first paint: applies the saved choice (Light / Dark) or, when none is saved,
// the device setting. Keep the storage key in sync with ThemeToggle.tsx.
const themeScript = `(function(){try{var m=localStorage.getItem("sc-theme");var t=(m==="light"||m==="dark")?m:(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");var d=document.documentElement;d.dataset.theme=t;d.classList.toggle("dark",t==="dark");d.style.colorScheme=t;}catch(e){}})();`;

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
        location: ["Nairobi, Kenya", "Dubai, United Arab Emirates", "New York, United States"].map((name) => ({ "@type": "Place", name })),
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
            <head>
                <script dangerouslySetInnerHTML={{ __html: themeScript }} />
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationJsonLd()) }} />
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(websiteJsonLd()) }} />
            </head>
            <body className="min-h-dvh flex flex-col">
                <SiteHeader />
                <main className="flex-1 overflow-x-clip">{children}</main>
                <SiteFooter />
                <ContactWidget />
                <SpeedInsights />
            </body>
        </html>
    );
}