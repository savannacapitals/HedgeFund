import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDES } from "@/lib/guides/content";
import { TEAM } from "@/lib/team";
import { absoluteUrl, breadcrumbLd, jsonLd } from "@/lib/seo/site";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
    return TEAM.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const { slug } = await params;
    const m = TEAM.find((t) => t.slug === slug);
    if (!m) return { title: "Team" };
    const description = `${m.name}, ${m.role} at Savanna Capitals: background and published guides.`;
    return { title: `${m.name}, ${m.role}`, description, alternates: { canonical: `/team/${m.slug}` }, openGraph: { url: `/team/${m.slug}`, title: m.name, description, type: "profile" } };
}

export default async function TeamMemberPage({ params }: Params) {
    const { slug } = await params;
    const m = TEAM.find((t) => t.slug === slug);
    if (!m) notFound();
    const personLd = {
        "@context": "https://schema.org",
        "@type": "Person",
        name: m.name,
        jobTitle: m.role,
        url: absoluteUrl(`/team/${m.slug}`),
        image: m.photo ? absoluteUrl(m.photo) : undefined,
        worksFor: { "@type": "Organization", "@id": absoluteUrl("/#organization"), name: "Savanna Capitals" },
    };
    return (
        <div className="mx-auto max-w-3xl px-6 pb-20 pt-14 lg:pt-20">
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(personLd) }} />
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([["About", "/about"], [m.name, `/team/${m.slug}`]])) }} />
            {m.photo && <img src={m.photo} alt={m.name} width={128} height={128} className="h-32 w-32 rounded-full object-cover" />}
            <h1 className="mt-6 text-4xl font-semibold tracking-[-0.03em] text-terminal-text">{m.name}</h1>
            <p className="mt-2 text-sm text-terminal-muted">{m.role}</p>
            {m.bio?.map((p) => <p key={p} className="mt-5 text-base leading-8 text-terminal-muted">{p}</p>)}
            <h2 className="mt-12 text-2xl font-semibold tracking-[-0.02em] text-terminal-text">Guides</h2>
            <ul className="mt-4 space-y-2">
                {GUIDES.map((g) => <li key={g.slug}><Link href={`/guides/${g.slug}`} className="text-terminal-emerald hover:underline">{g.title}</Link></li>)}
            </ul>
        </div>
    );
}
