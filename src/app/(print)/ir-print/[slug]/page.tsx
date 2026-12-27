import { notFound } from "next/navigation";
import IrBlocks from "@/components/investments/IrBlocks";
import { BUSINESS_PLAN, PROJECTIONS } from "@/lib/investments/ir/gated";
import { IR_VERSION, getIrDoc } from "@/lib/investments/ir/documents";
import { SHORT_DISCLOSURE } from "@/lib/investments/content";
import "./print.css";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

/** Development-only: renders a document for PDF generation. Returns 404 in production, so the restricted bodies are never served. */
export default async function IrPrint({ params }: { params: Promise<{ slug: string }> }) {
    if (process.env.NODE_ENV === "production") notFound();
    const { slug } = await params;
    const d = getIrDoc(slug);
    if (!d) notFound();
    const blocks = slug === "business-plan" ? BUSINESS_PLAN : slug === "financial-projections" ? PROJECTIONS : d.blocks;
    if (!blocks) notFound();
    return (
        <div className="ir-doc">
            <div className="ir-cover">
                <p className="ir-brand">Savanna Capitals</p>
                <h1 className="ir-title">{d.title}</h1>
                <p className="ir-sub">{d.purpose}</p>
                <p className="ir-meta">{IR_VERSION}</p>
                {d.access === "request" && <p className="ir-meta">Confidential. Shared with eligible investors on request.</p>}
            </div>
            <IrBlocks blocks={blocks} print />
            <p className="ir-disclosure">{SHORT_DISCLOSURE} This document is general information, not an offer, and the fund&apos;s offering documents take priority.</p>
        </div>
    );
}
