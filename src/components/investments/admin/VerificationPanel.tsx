"use client";

import { useState } from "react";
import {
    APPROVER_DECISIONS, DECISION_LABEL, ELIGIBILITY_LABEL, ELIGIBILITY_STATUSES, availableDecisions,
    type EligibilityStatus, type VerificationDecision, type VerificationStatus,
} from "@/lib/investments/workflow";
import { Feedback, Section, btn, btnDanger, btnPrimary, input, label, useAction } from "./ui";

export default function VerificationPanel({
    profileId, status, eligibility, basis, canReview, canApprove, lastRecommendation,
}: {
    profileId: string; status: VerificationStatus; eligibility: EligibilityStatus; basis: string | null;
    canReview: boolean; canApprove: boolean;
    /** Latest recommendation since review started, resolved on the server. */
    lastRecommendation: { decision: string; by: string; mine: boolean } | null;
}) {
    const elig = useAction();
    const dec = useAction();
    const [eStatus, setEStatus] = useState<EligibilityStatus>(eligibility);
    const [eBasis, setEBasis] = useState(basis || "");
    const [note, setNote] = useState("");

    const decisions = availableDecisions(status).filter((d) => (APPROVER_DECISIONS.includes(d) ? canApprove : canReview));

    function why(d: VerificationDecision): string | null {
        if ((d === "verify" || d === "reject") && !lastRecommendation) return "Waiting for a reviewer’s recommendation.";
        if (d === "verify" && lastRecommendation && lastRecommendation.decision !== "recommend_verify") return "The latest recommendation is to reject.";
        if (d === "reject" && lastRecommendation && lastRecommendation.decision !== "recommend_reject") return "The latest recommendation is to verify.";
        if ((d === "verify" || d === "reject") && lastRecommendation?.mine) return "You made the recommendation. A different person must decide.";
        if ((d === "recommend_verify" || d === "verify") && eligibility !== "eligible") return "Assess eligibility first.";
        return null;
    }

    return (
        <div className="grid gap-4">
            {canReview && status !== "verified" && (
                <Section title="Eligibility assessment">
                    <form
                        onSubmit={(e) => { e.preventDefault(); elig.run(`/api/admin/investments/profiles/${profileId}/eligibility`, { status: eStatus, basis: eBasis }, { success: "Eligibility recorded." }); }}
                        className="grid gap-3"
                    >
                        <div>
                            <label htmlFor="elig-status" className={label}>Assessment</label>
                            <select id="elig-status" className={input} value={eStatus} onChange={(e) => setEStatus(e.target.value as EligibilityStatus)}>
                                {ELIGIBILITY_STATUSES.map((s) => <option key={s} value={s}>{ELIGIBILITY_LABEL[s]}</option>)}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="elig-basis" className={label}>Basis {eStatus === "eligible" ? "(required)" : "(optional)"}</label>
                            <textarea id="elig-basis" rows={3} maxLength={1000} className={input} value={eBasis} onChange={(e) => setEBasis(e.target.value)} required={eStatus === "eligible"} />
                            <p className="mt-1 text-[10px] text-terminal-muted">Record the criteria applied under the governing documents and applicable law. The system does not decide eligibility.</p>
                        </div>
                        <div><button className={btn} disabled={elig.busy}>{elig.busy ? "Saving…" : "Record assessment"}</button></div>
                        <Feedback error={elig.error} notice={elig.notice} />
                    </form>
                </Section>
            )}

            <Section title="Verification decision">
                {lastRecommendation && status === "in_review" && (
                    <p className="mb-3 text-xs text-terminal-muted">
                        Latest recommendation: <span className="text-terminal-text">{DECISION_LABEL[lastRecommendation.decision as VerificationDecision] || lastRecommendation.decision}</span> by {lastRecommendation.by}
                    </p>
                )}
                {decisions.length === 0 ? (
                    <p className="text-xs text-terminal-muted">No decision is available to you in this state.</p>
                ) : (
                    <div className="grid gap-3">
                        <div>
                            <label htmlFor="ver-note" className={label}>Note (required except when starting review)</label>
                            <textarea id="ver-note" rows={3} maxLength={2000} className={input} value={note} onChange={(e) => setNote(e.target.value)} />
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {decisions.map((d) => {
                                const blocked = why(d);
                                const cls = d === "verify" ? btnPrimary : d === "reject" || d === "suspend" ? btnDanger : btn;
                                return (
                                    <button
                                        key={d}
                                        className={cls}
                                        disabled={dec.busy || !!blocked}
                                        title={blocked || undefined}
                                        onClick={async () => {
                                            const ok = await dec.run(`/api/admin/investments/profiles/${profileId}/verification`, { decision: d, note }, {
                                                confirm: APPROVER_DECISIONS.includes(d) ? `${DECISION_LABEL[d]}? This is recorded permanently.` : undefined,
                                                success: `${DECISION_LABEL[d]} recorded.`,
                                            });
                                            if (ok) setNote("");
                                        }}
                                    >
                                        {DECISION_LABEL[d]}
                                    </button>
                                );
                            })}
                        </div>
                        {decisions.map((d) => why(d) && <p key={d} className="text-[10px] text-terminal-muted">{DECISION_LABEL[d]}: {why(d)}</p>)}
                    </div>
                )}
                <Feedback error={dec.error} notice={dec.notice} />
                <p className="mt-3 text-[10px] leading-5 text-terminal-muted">
                    Two-person rule: a reviewer recommends, and a different person with approval rights decides. “Verified” records that checks were completed. It does not allow any subscription or holding.
                </p>
            </Section>
        </div>
    );
}
