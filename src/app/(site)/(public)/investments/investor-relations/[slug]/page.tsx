import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShortDisclosure } from "@/components/investments/Disclosures";
import IrBlocks from "@/components/investments/IrBlocks";
import { IR_PUBLIC, IR_VERSION, getIrDoc, irPdfPath } from "@/lib/investments/ir/documents";

export const dynamicParams = false;

export function generateStaticParams() {
    return IR_PUBLIC.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const d = getIrDoc(slug);
    if (!d || d.access !== "public") return { title: "Document not found" };
    return { title: `${d.title} | Investor relations`, description: d.summary, alternates: { canonical: `/investments/investor-relations/${slug}` } };
}

export default async function IrDocPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const d = getIrDoc(slug);
    if (!d || d.access !== "public" || !d.blocks) notFound();
    return (
        <>
            <article className="mx-auto max-w-4xl px-6 pb-12 pt-14 lg:pt-20">
                <p className="text-xs"><Link href="/investments/investor-relations#library" className="text-terminal-muted hover:text-terminal-text">Investor library</Link></p>
                <h1 className="mt-6 font-sans text-4xl font-medium leading-[1.08] tracking-[-0.03em] text-terminal-text sm:text-5xl">{d.title}</h1>
                <p className="mt-5 text-base leading-8 text-terminal-muted">{d.summary}</p>
                <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-terminal-muted">
                    <span>{IR_VERSION}</span>
                    <a href={irPdfPath(d.slug)} download className="text-terminal-gold hover:underline">Download PDF</a>
                </p>
                <div className="mt-8 border-t border-terminal-border"><IrBlocks blocks={d.blocks} /></div>
                <p className="mt-12 border-t border-terminal-border pt-6 text-sm text-terminal-muted">
                    Want to go further? <Link href="/investments/investor-relations#enquiry" className="text-terminal-gold hover:underline">Contact investor relations</Link> to ask for documents under the due diligence checklist.
                </p>
            </article>
            <ShortDisclosure />
        </>
    );
}
