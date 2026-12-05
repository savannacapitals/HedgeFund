import type { Metadata } from "next";
import EnquiryForm from "@/components/investments/EnquiryForm";
import { Disclosures } from "@/components/investments/Disclosures";
import SectionHeader from "@/components/investments/SectionHeader";
import { ENQUIRY_NEXT_STEPS, ENQUIRY_NOT_REQUESTED } from "@/lib/investments/content";

export const metadata: Metadata = {
    title: "Investor relations | Savanna Capitals Investments",
    description: "Register a private enquiry about the proposed Savanna Strategic Opportunities Fund. Enquiries only: no investments or deposits are accepted.",
};

export default function InvestorRelationsPage() {
    const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "";
    return (
        <>
            <section className="mx-auto max-w-7xl px-6 pb-8 pt-16 lg:pt-24">
                <SectionHeader
                    eyebrow="Investor relations"
                    title="Private enquiries."
                    lead="The Savanna Strategic Opportunities Fund is proposed and is not open for subscription. If you are an eligible private or sophisticated investor and would like to be kept informed, you can register your interest below."
                />
            </section>

            <section className="border-t border-terminal-border" aria-label="Enquiry">
                <div className="mx-auto grid max-w-7xl gap-12 px-6 py-16 lg:grid-cols-12">
                    <div className="space-y-10 lg:col-span-4">
                        <div>
                            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[.2em] text-terminal-gold">What happens next</h2>
                            <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-terminal-muted marker:font-mono marker:text-terminal-gold">
                                {ENQUIRY_NEXT_STEPS.map((s) => <li key={s}>{s}</li>)}
                            </ol>
                        </div>
                        <div>
                            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[.2em] text-terminal-gold">What we do not ask for here</h2>
                            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-terminal-muted">
                                {ENQUIRY_NOT_REQUESTED.map((s) => <li key={s}>{s}</li>)}
                            </ul>
                        </div>
                        <div>
                            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[.2em] text-terminal-gold">Eligibility</h2>
                            <p className="mt-4 text-sm leading-6 text-terminal-muted">
                                Participation, if the fund proceeds, would be limited to eligible investors under the applicable legal framework. Your category is self-declared at this stage and is not verified.
                            </p>
                        </div>
                    </div>
                    <div className="lg:col-span-8">
                        <EnquiryForm source="investor_relations_page" contactEmail={contactEmail} />
                    </div>
                </div>
            </section>
            <Disclosures id="disclosures" />
        </>
    );
}
