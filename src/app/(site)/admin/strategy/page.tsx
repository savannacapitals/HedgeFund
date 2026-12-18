"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi, btnCls, inputCls, primaryBtnCls } from "@/lib/admin/client";
import { DEPARTMENTS } from "@/lib/strategy/types";
import { ROLE_LABEL, SEVERITY_CLASS, SEVERITY_LABEL, STATE_CLASS, STATE_LABEL, fmt } from "@/lib/strategy/ui";

type Draft = { metricKey: string; target: string; ownerId: string; note: string; adviceId: string | null };

export default function StrategyPage() {
    const [data, setData] = useState<any>(null);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [busy, setBusy] = useState(false);
    const [editing, setEditing] = useState<{ id: string; target: string } | null>(null);

    const load = useCallback(async () => {
        try {
            setData(await adminApi("/api/admin/strategy"));
            setError(null);
        } catch (e: any) {
            setError(e.message);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    const metricsByDept = useMemo(() => {
        const out: Record<string, any[]> = {};
        (data?.metrics ?? []).forEach((m: any) => { (out[m.department] ||= []).push(m); });
        return out;
    }, [data]);

    async function call(body: any, done: string) {
        setBusy(true); setError(null); setNotice(null);
        try {
            await adminApi("/api/admin/strategy", body);
            setNotice(done);
            setDraft(null); setEditing(null);
            await load();
        } catch (e: any) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    function openFromAdvice(a: any) {
        setDraft({ metricKey: a.kpi.metricKey, target: String(a.kpi.target), ownerId: "", note: "", adviceId: a.id });
    }

    const metricOf = (key: string) => (data?.metrics ?? []).find((m: any) => m.key === key);

    return (
        <div className="space-y-8">
            <div className="border-b border-terminal-border pb-6">
                <p className="text-xs text-terminal-gold mb-1">Administration · STRATEGY</p>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-terminal-text">Strategy advisor</h2>
                <p className="text-xs text-terminal-muted mt-2 max-w-3xl">
                    Reads how the platform is performing this month across Finance, Academy and Investor relations, says what to do differently, and lets you turn that advice into targets (KPIs) for your staff.
                    It uses the platform&apos;s own numbers only. It does not look at financial markets and it is not investment advice.
                </p>
            </div>

            {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{error}</div>}
            {notice && <div className="p-3 rounded-xl bg-terminal-emerald/10 border border-terminal-emerald/30 text-terminal-emerald text-xs">{notice}</div>}
            {!data && !error && <p className="text-xs text-terminal-muted">Reading the platform…</p>}

            {data?.kpiTableMissing && (
                <div className="p-3 rounded-xl border border-terminal-gold/40 text-terminal-gold text-xs">
                    KPIs cannot be saved yet: run migration 00036_department_kpis.sql in the Supabase SQL editor.
                </div>
            )}

            {data && (
                <>
                    <section>
                        <h3 className="text-sm font-semibold text-terminal-text mb-3">What to do differently</h3>
                        {data.advice.length === 0 ? (
                            <p className="text-xs text-terminal-muted">Nothing needs attention on the numbers that could be read.</p>
                        ) : (
                            <div className="grid gap-3 md:grid-cols-2">
                                {data.advice.map((a: any) => (
                                    <article key={a.id} className="rounded-2xl border border-terminal-border bg-terminal-surface p-5 text-xs">
                                        <p className={`font-semibold ${SEVERITY_CLASS[a.severity as keyof typeof SEVERITY_CLASS]}`}>
                                            {SEVERITY_LABEL[a.severity as keyof typeof SEVERITY_LABEL]} · {DEPARTMENTS.find((d) => d.key === a.department)?.label}
                                        </p>
                                        <h4 className="mt-2 text-sm font-semibold text-terminal-text">{a.title}</h4>
                                        <p className="mt-2 text-terminal-muted leading-5">{a.why}</p>
                                        <p className="mt-2 text-terminal-text leading-5"><span className="font-semibold">Do this: </span>{a.action}</p>
                                        {a.kpi && (
                                            <button className={`${btnCls} mt-4`} onClick={() => openFromAdvice(a)}>
                                                Set as a KPI
                                            </button>
                                        )}
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>

                    <section>
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-terminal-text">KPIs by department</h3>
                            <button className={primaryBtnCls} onClick={() => setDraft({ metricKey: data.metrics[0].key, target: "", ownerId: "", note: "", adviceId: null })}>
                                Add a KPI
                            </button>
                        </div>
                        <div className="grid gap-4 lg:grid-cols-3">
                            {DEPARTMENTS.map((d) => {
                                const list = data.kpis.filter((k: any) => k.department === d.key);
                                return (
                                    <div key={d.key} className="rounded-2xl border border-terminal-border bg-terminal-surface p-5 text-xs">
                                        <h4 className="text-sm font-semibold text-terminal-text">{d.label}</h4>
                                        {list.length === 0 && <p className="mt-3 text-terminal-muted">No KPIs yet.</p>}
                                        <ul className="mt-3 space-y-4">
                                            {list.map((k: any) => (
                                                <li key={k.id} className={`border-t border-terminal-border pt-3 ${k.status === "closed" || !k.current ? "opacity-60" : ""}`}>
                                                    <p className="font-medium text-terminal-text">{k.label}</p>
                                                    <p className="mt-1 text-terminal-muted">
                                                        {k.owner.name} · {ROLE_LABEL[k.owner.role] ?? k.owner.role}
                                                    </p>
                                                    <p className="mt-1 tabular-nums text-terminal-text">
                                                        {fmt(k.unit, k.actual)} <span className="text-terminal-muted">now</span> · {k.direction === "lower" ? "stay at or under" : "target"} {fmt(k.unit, k.target)}
                                                    </p>
                                                    <div className="mt-2 flex flex-wrap items-center gap-2">
                                                        {k.state && <span className={`rounded-full border px-2 py-0.5 ${STATE_CLASS[k.state as keyof typeof STATE_CLASS]}`}>{STATE_LABEL[k.state as keyof typeof STATE_LABEL]}</span>}
                                                        {k.status === "closed" && <span className="text-terminal-muted">Closed</span>}
                                                        {k.status === "active" && !k.current && <span className="text-terminal-muted">Month ended</span>}
                                                        {k.status === "active" && k.current && (
                                                            <>
                                                                {editing?.id === k.id ? (
                                                                    <>
                                                                        <input className={inputCls + " !w-24"} inputMode="decimal" value={editing.target} onChange={(e) => setEditing({ id: k.id, target: e.target.value })} aria-label="New target" />
                                                                        <button className={primaryBtnCls} disabled={busy} onClick={() => call({ action: "update", id: k.id, target: editing.target }, "Target changed.")}>Save</button>
                                                                    </>
                                                                ) : (
                                                                    <button className={btnCls} onClick={() => setEditing({ id: k.id, target: String(k.target) })}>Change target</button>
                                                                )}
                                                                <button className={btnCls} disabled={busy} onClick={() => call({ action: "close", id: k.id }, "KPI closed.")}>Close</button>
                                                            </>
                                                        )}
                                                    </div>
                                                    {k.note && <p className="mt-2 text-terminal-muted">{k.note}</p>}
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    <section>
                        <h3 className="text-sm font-semibold text-terminal-text mb-3">The numbers behind the advice</h3>
                        <div className="grid gap-4 lg:grid-cols-3">
                            {DEPARTMENTS.map((d) => (
                                <div key={d.key} className="rounded-2xl border border-terminal-border bg-terminal-surface p-5 text-xs">
                                    <h4 className="text-sm font-semibold text-terminal-text mb-3">{d.label}</h4>
                                    <dl className="space-y-2">
                                        {(metricsByDept[d.key] ?? []).map((m: any) => (
                                            <div key={m.key} className="flex items-baseline justify-between gap-3">
                                                <dt className="text-terminal-muted">{m.label}</dt>
                                                <dd className="tabular-nums text-terminal-text">{fmt(m.unit, m.current)}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                </div>
                            ))}
                        </div>
                        <p className="mt-3 text-xs text-terminal-muted">A dash means the number could not be read, so the advisor does not guess it. Revenue counts confirmed USD orders only.</p>
                    </section>
                </>
            )}

            {draft && data && (
                <div role="dialog" aria-modal="true" aria-label="Assign a KPI" className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-terminal-border bg-terminal-surface p-6 text-xs space-y-4">
                        <h3 className="text-sm font-semibold text-terminal-text">Give this KPI to a staff member</h3>
                        <label className="block">
                            <span className="text-terminal-muted">Measure</span>
                            <select className={inputCls} value={draft.metricKey} onChange={(e) => setDraft({ ...draft, metricKey: e.target.value })}>
                                {DEPARTMENTS.map((d) => (
                                    <optgroup key={d.key} label={d.label}>
                                        {(metricsByDept[d.key] ?? []).map((m: any) => <option key={m.key} value={m.key}>{m.label}</option>)}
                                    </optgroup>
                                ))}
                            </select>
                        </label>
                        <label className="block">
                            <span className="text-terminal-muted">
                                {metricOf(draft.metricKey)?.direction === "lower" ? "Ceiling (stay at or under)" : "Target for this month"}
                                {metricOf(draft.metricKey)?.unit === "usd" ? " in USD" : ""}
                            </span>
                            <input className={inputCls} inputMode="decimal" value={draft.target} onChange={(e) => setDraft({ ...draft, target: e.target.value })} />
                        </label>
                        <label className="block">
                            <span className="text-terminal-muted">Owner</span>
                            <select className={inputCls} value={draft.ownerId} onChange={(e) => setDraft({ ...draft, ownerId: e.target.value })}>
                                <option value="">Choose a staff member</option>
                                {data.staff.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {ROLE_LABEL[p.role] ?? p.role}</option>)}
                            </select>
                        </label>
                        <label className="block">
                            <span className="text-terminal-muted">Note for the owner (optional)</span>
                            <textarea className={inputCls} rows={3} maxLength={500} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
                        </label>
                        <div className="flex justify-end gap-2">
                            <button className={btnCls} onClick={() => setDraft(null)}>Cancel</button>
                            <button className={primaryBtnCls} disabled={busy || !draft.ownerId || draft.target === ""} onClick={() => call({ action: "assign", ...draft }, "KPI assigned. The owner can see it under My KPIs.")}>
                                {busy ? "Saving…" : "Assign"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
