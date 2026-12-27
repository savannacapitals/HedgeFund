import type { Metadata } from "next";
import EnquiryForm from "@/components/investments/EnquiryForm";
import { Disclosures } from "@/components/investments/Disclosures";
import SectionHeader from "@/components/investments/SectionHeader";
import Link from "next/link";
import { IR_DOCS, irPdfPath, IR_VERSION } from "@/lib/investments/ir/documents";
import { ENQUIRY_NEXT_STEPS, ENQUIRY_NOT_REQUESTED } from "@/lib/investments/content";

export const metadata: Metadata = {
    alternates: { canonical: "/investments/investor-relations" },
    title: "Investor relations",
    description: "Register a private enquiry about the Savanna Strategic Opportunities Fund. Enquiries only: no investments or deposits are accepted.",
};

export default async function InvestorRelationsPage({ searchParams }: { searchParams?: Promise<{ request?: string }> }) {
    const wanted = (await searchParams)?.request;
    const requested = IR_DOCS.find((d) => d.slug === wanted && d.access === "request");
    const defaultMessage = requested ? `Please send me the ${requested.title.toLowerCase()}.` : undefined;
    const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";
    return (
        <>
            <section className="mx-auto max-w-7xl px-6 pb-8 pt-16 lg:pt-24">
                <SectionHeader level={1}
                    eyebrow="Investor relations"
                    title="Private enquiries"
                    lead="The Savanna Strategic Opportunities Fund is open to eligible investors. If you are an eligible private or sophisticated investor, register your interest below and we will tell you the next steps. This form takes enquiries only, not subscriptions, deposits or documents."
                />
            </section>

            <section className="border-t border-terminal-border" aria-label="Investor library" id="library">
                <div className="mx-auto max-w-7xl px-6 py-16">
                    <h2 className="text-xl font-medium tracking-[-0.01em] text-terminal-text">Investor library</h2>
                    <p className="mt-3 max-w-3xl text-sm leading-7 text-terminal-muted">
                        This website is an introduction, not a substitute for due diligence. Seven documents are open to read and download. The investor presentation, business plan and financial projections are shared on request with eligible investors. {IR_VERSION}.
                    </p>
                    <div className="mt-8 overflow-x-auto">
                        <table className="w-full border-collapse">
                            <thead>
                                <tr>
                                    {["Document", "Purpose", "Access", ""].map((h, i) => <th key={i} scope="col" className="border-b border-terminal-border px-3 py-2 text-left text-xs font-semibold text-terminal-text">{h}</th>)}
                                </tr>
                            </thead>
                            <tbody>
                                {IR_DOCS.map((d) => (
                                    <tr key={d.slug}>
                                        <th scope="row" className="border-b border-terminal-border px-3 py-3 text-left text-sm font-medium text-terminal-text">
                                            <Link href={`/investments/investor-relations/${d.slug}`} className="hover:text-terminal-gold">{d.title}</Link>
                                        </th>
                                        <td className="border-b border-terminal-border px-3 py-3 text-sm text-terminal-muted">{d.purpose}</td>
                                        <td className="border-b border-terminal-border px-3 py-3 text-sm text-terminal-muted">{d.access === "public" ? "Open" : "On request"}</td>
                                        <td className="whitespace-nowrap border-b border-terminal-border px-3 py-3 text-right text-sm">
                                            {d.access === "public" ? (
                                                <>
                                                    <Link href={`/investments/investor-relations/${d.slug}`} className="text-terminal-gold hover:underline">Read</Link>
                                                    <span className="px-2 text-terminal-muted" aria-hidden>·</span>
                                                    <a href={irPdfPath(d.slug)} className="text-terminal-gold hover:underline" download>PDF</a>
                                                </>
                                            ) : (
                                                <Link href={`/investments/investor-relations?request=${d.slug}#enquiry`} className="text-terminal-gold hover:underline">Request access</Link>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </section>

            <section className="border-t border-terminal-border" aria-label="Enquiry" id="enquiry">
                <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 lg:grid-cols-12">
                    <div className="space-y-10 lg:col-span-4">
                        <div>
                            <h2 className="text-sm font-medium text-terminal-gold">What happens next</h2>
                            <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-terminal-muted marker:text-terminal-muted">
                                {ENQUIRY_NEXT_STEPS.map((s) => <li key={s}>{s}</li>)}
                            </ol>
                        </div>
                        <div>
                            <h2 className="text-sm font-medium text-terminal-gold">What we do not ask for here</h2>
                            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-terminal-muted">
                                {ENQUIRY_NOT_REQUESTED.map((s) => <li key={s}>{s}</li>)}
                            </ul>
                        </div>
                        <div>
                            <h2 className="text-sm font-medium text-terminal-gold">Eligibility</h2>
                            <p className="mt-4 text-sm leading-6 text-terminal-muted">
                                Participation, if the fund proceeds, would be limited to eligible investors under the applicable legal framework. Your category is self-declared at this stage and is not verified.
                            </p>
                        </div>
                    </div>
                    <div className="lg:col-span-8">
                        <EnquiryForm source="investor_relations_page" contactEmail={contactEmail} defaultMessage={defaultMessage} />
                    </div>
                </div>
            </section>
            <Disclosures id="disclosures" />
        </>
    );
}
