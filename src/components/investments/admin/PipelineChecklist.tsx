"use client";

import Link from "next/link";
import type { NextAction, Step } from "@/lib/investments/pipeline";
import { Feedback, Section, btnPrimary, useAction } from "./ui";

const MARK: Record<Step["state"], { glyph: string; cls: string }> = {
    done: { glyph: "✓", cls: "border-terminal-emerald/60 bg-terminal-emerald/10 text-terminal-emerald" },
    current: { glyph: "●", cls: "border-terminal-gold text-terminal-gold" },
    todo: { glyph: "○", cls: "border-terminal-border text-terminal-muted" },
    stopped: { glyph: "–", cls: "border-terminal-border text-terminal-muted opacity-60" },
};

/** Where this investor is on the way to the portal, and the one thing to do next. Every button uses an existing guarded endpoint. */
export default function PipelineChecklist({ steps, action, enquiryId, profileId, canUpdate, canCreateProfile }: {
    steps: Step[]; action: NextAction | null; enquiryId?: string; profileId?: string | null; canUpdate: boolean; canCreateProfile: boolean;
}) {
    const a = useAction();
    const current = steps.find((s) => s.state === "current");
    return (
        <Section title="Onboarding progress">
            <ol className="space-y-2">
                {steps.map((s) => (
                    <li key={s.key} className="flex items-start gap-3">
                        <span aria-hidden className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] ${MARK[s.state].cls}`}>{MARK[s.state].glyph}</span>
                        <div>
                            <p className={`text-xs ${s.state === "done" ? "text-terminal-text" : s.state === "current" ? "font-semibold text-terminal-gold" : "text-terminal-muted"}`}>
                                {s.label}<span className="sr-only"> ({s.state})</span>
                            </p>
                            {s.state === "current" && <p className="text-[11px] text-terminal-muted">{s.hint}</p>}
                        </div>
                    </li>
                ))}
            </ol>
            {current && action && (
                <div className="mt-4 border-t border-terminal-border pt-4">
                    {action.kind === "status" && enquiryId && canUpdate && (
                        <button className={btnPrimary} disabled={a.busy} onClick={() => a.run(`/api/admin/investments/enquiries/${enquiryId}/status`, { status: action.to, note: "" }, { success: "Status updated." })}>{a.busy ? "Saving…" : action.label}</button>
                    )}
                    {action.kind === "create_profile" && enquiryId && canCreateProfile && (
                        <button className={btnPrimary} disabled={a.busy} onClick={() => a.run(`/api/admin/investments/enquiries/${enquiryId}/profile`, {}, { onDone: (j) => a.router.push(`/admin/investments/investors/profiles/${j.profileId}`) })}>{a.busy ? "Creating…" : action.label}</button>
                    )}
                    {action.kind === "profile_step" && profileId && (
                        <Link href={`/admin/investments/investors/profiles/${profileId}#${action.anchor}`} className={`${btnPrimary} inline-block`}>{action.label} →</Link>
                    )}
                    {action.kind === "profile_step" && !profileId && <p className="text-[11px] text-terminal-muted">Next: {action.label}.</p>}
                    <Feedback error={a.error} notice={a.notice} />
                </div>
            )}
            {!current && steps.every((s) => s.state === "done") && <p className="mt-3 text-[11px] text-terminal-emerald">This investor can sign in. Their figures appear once the fund is operational and records are operational.</p>}
            {!current && steps.some((s) => s.state === "stopped") && <p className="mt-3 text-[11px] text-terminal-muted">This route has stopped (closed, not proceeding, rejected or suspended).</p>}
        </Section>
    );
}
