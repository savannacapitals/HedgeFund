"use client";

import { useState } from "react";
import { ACTIONS, type ActionKey, type Field } from "@/lib/investments/actions";
import { Feedback, btnPrimary, input, label, useAction } from "../ui";
import { JournalLinesEditor, ValuationLinesEditor, emptyJournalRow, emptyValuationRow, type JournalRow, type Opt, type ValuationRow } from "./LinesEditor";

export interface FormContext { accounts?: Opt[]; instruments?: Opt[]; fxRates?: Opt[]; currencies?: string[] }

/**
 * A form generated from the action's declared fields. `hidden` pre-fills fields (such as the fund) and hides them;
 * `selects` turns an id field into a dropdown. Values are sent as strings so no float ever enters the request.
 */
export default function ActionForm({
    action, hidden = {}, selects = {}, defaults = {}, context = {}, submitLabel, confirm, className = "",
}: {
    action: ActionKey; hidden?: Record<string, unknown>; selects?: Record<string, Opt[]>; defaults?: Record<string, string>; context?: FormContext; submitLabel?: string; confirm?: string; className?: string;
}) {
    const spec = ACTIONS[action];
    const a = useAction();
    const fields = (spec.fields as readonly Field[]).filter((f) => !(f.name in hidden));
    const [values, setValues] = useState<Record<string, any>>(() => {
        const v: Record<string, any> = { ...defaults };
        for (const f of fields) {
            if (f.kind === "journal_lines") v[f.name] = [emptyJournalRow(), { ...emptyJournalRow(), side: "credit" }];
            if (f.kind === "valuation_lines") v[f.name] = [emptyValuationRow()];
            if (f.kind === "bool" && v[f.name] === undefined) v[f.name] = "true";
        }
        return v;
    });
    const set = (name: string, val: any) => setValues((s) => ({ ...s, [name]: val }));

    return (
        <form
            className={`grid gap-3 ${className}`}
            onSubmit={async (e) => {
                e.preventDefault();
                if (confirm && !window.confirm(confirm)) return;
                const body: Record<string, unknown> = { ...hidden };
                for (const f of fields) body[f.name] = f.kind === "bool" ? values[f.name] === "true" : values[f.name];
                const ok = await a.run(`/api/admin/investments/fa/${action}`, body, { success: spec.success });
                if (ok) setValues((s) => { const n = { ...s }; for (const f of fields) if (!["journal_lines", "valuation_lines"].includes(f.kind)) n[f.name] = defaults[f.name] ?? (f.kind === "bool" ? "true" : ""); return n; });
            }}
        >
            <div className="grid gap-3 sm:grid-cols-2">
                {fields.map((f) => {
                    const id = `${action}-${f.name}`;
                    const wide = f.multiline || f.kind === "journal_lines" || f.kind === "valuation_lines";
                    return (
                        <div key={f.name} className={wide ? "sm:col-span-2" : ""}>
                            <label htmlFor={id} className={label}>{f.label}{f.required ? "" : " (optional)"}</label>
                            {f.kind === "journal_lines" ? (
                                <JournalLinesEditor rows={values[f.name] as JournalRow[]} onChange={(r) => set(f.name, r)} accounts={context.accounts || []} currencies={context.currencies || ["KES"]} fxRates={context.fxRates || []} />
                            ) : f.kind === "valuation_lines" ? (
                                <ValuationLinesEditor rows={values[f.name] as ValuationRow[]} onChange={(r) => set(f.name, r)} instruments={context.instruments || []} fxRates={context.fxRates || []} />
                            ) : f.kind === "enum" ? (
                                <select id={id} className={input} value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} required={f.required}>
                                    <option value="">Choose…</option>{f.options!.map((o) => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
                                </select>
                            ) : f.kind === "bool" ? (
                                <select id={id} className={input} value={values[f.name] ?? "true"} onChange={(e) => set(f.name, e.target.value)}><option value="true">Yes</option><option value="false">No</option></select>
                            ) : selects[f.name] ? (
                                <select id={id} className={input} value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} required={f.required}>
                                    <option value="">{f.required ? "Choose…" : "None"}</option>{selects[f.name].map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                            ) : f.multiline ? (
                                <textarea id={id} rows={3} maxLength={f.max} className={input} value={values[f.name] ?? ""} onChange={(e) => set(f.name, e.target.value)} required={f.required} />
                            ) : (
                                <input
                                    id={id} className={input} value={values[f.name] ?? ""} required={f.required}
                                    type={f.kind === "date" ? "date" : "text"}
                                    inputMode={f.kind === "amount" || f.kind === "rate" || f.kind === "int" ? "decimal" : undefined}
                                    maxLength={f.kind === "text" ? f.max : undefined}
                                    autoComplete="off"
                                    onChange={(e) => set(f.name, f.kind === "amount" || f.kind === "rate" ? e.target.value.trim() : f.kind === "text" && f.max === 3 ? e.target.value.toUpperCase() : e.target.value)}
                                />
                            )}
                            {f.help && <p className="mt-1 text-[10px] text-terminal-muted">{f.help}</p>}
                        </div>
                    );
                })}
            </div>
            <div><button className={btnPrimary} disabled={a.busy}>{a.busy ? "Saving…" : submitLabel || spec.label}</button></div>
            <Feedback error={a.error} notice={a.notice} />
        </form>
    );
}
