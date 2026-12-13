"use client";

import { useId, useMemo, useState } from "react";
import { MAX_RATE, MAX_YEARS, illustrateFees } from "@/lib/investments/calculations/fee-illustration";

const CURRENCIES = ["USD", "KES", "EUR", "GBP"] as const;

const field = "mt-2 h-12 w-full rounded-xl border border-terminal-border bg-terminal-bg px-4 text-base text-terminal-text tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold";
const labelCls = "block text-sm font-medium text-terminal-text";
const hintCls = "mt-1 block text-xs leading-5 text-terminal-muted";

function num(v: string) {
    const n = Number(v.replace(/,/g, ""));
    return Number.isFinite(n) ? n : 0;
}

export default function FeeCalculator() {
    const id = useId();
    const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>("USD");
    const [amount, setAmount] = useState("100000");
    const [years, setYears] = useState("10");
    const [returnPct, setReturnPct] = useState("6");
    const [mgmtPct, setMgmtPct] = useState("1");
    const [perfPct, setPerfPct] = useState("10");
    const [showTable, setShowTable] = useState(false);

    const money = useMemo(() => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }), [currency]);
    const pct = (n: number) => `${n.toFixed(2)}%`;

    const result = useMemo(
        () => illustrateFees({ amount: num(amount), years: num(years), returnPct: num(returnPct), mgmtPct: num(mgmtPct), perfPct: num(perfPct) }),
        [amount, years, returnPct, mgmtPct, perfPct],
    );

    // Chart geometry
    const W = 640, H = 240, PAD = { l: 8, r: 8, t: 12, b: 28 };
    const pts = [{ year: 0, withFees: num(amount), without: num(amount) }, ...result.rows.map((r) => ({ year: r.year, withFees: r.closing, without: r.closingNoFees }))];
    const maxV = Math.max(1, ...pts.map((p) => Math.max(p.withFees, p.without)));
    const x = (yr: number) => PAD.l + (yr / Math.max(1, result.rows.length)) * (W - PAD.l - PAD.r);
    const y = (v: number) => PAD.t + (1 - v / maxV) * (H - PAD.t - PAD.b);
    const line = (key: "withFees" | "without") => pts.map((p, i) => `${i ? "L" : "M"}${x(p.year).toFixed(1)},${y(p[key]).toFixed(1)}`).join(" ");

    const stat = "rounded-2xl border border-terminal-border bg-terminal-surface p-5";

    return (
        <div className="grid gap-8 lg:grid-cols-12">
            <form className="rounded-3xl border border-terminal-border bg-terminal-surface p-6 lg:col-span-5" onSubmit={(e) => e.preventDefault()} aria-label="Fee assumptions">
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-terminal-text">Your assumptions</h2>
                <p className="mt-1 text-sm leading-6 text-terminal-muted">Change any value. Everything on this page is worked out from what you enter.</p>

                <div className="mt-6 grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                        <label htmlFor={`${id}-amount`} className={labelCls}>Amount invested</label>
                        <input id={`${id}-amount`} className={field} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                    </div>
                    <div>
                        <label htmlFor={`${id}-cur`} className={labelCls}>Currency</label>
                        <select id={`${id}-cur`} className={field} value={currency} onChange={(e) => setCurrency(e.target.value as (typeof CURRENCIES)[number])}>
                            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                </div>

                <div className="mt-5">
                    <label htmlFor={`${id}-years`} className={labelCls}>Years invested</label>
                    <input id={`${id}-years`} className={field} inputMode="numeric" value={years} onChange={(e) => setYears(e.target.value)} aria-describedby={`${id}-years-h`} />
                    <span id={`${id}-years-h`} className={hintCls}>Whole years, 1 to {MAX_YEARS}.</span>
                </div>

                <div className="mt-5">
                    <label htmlFor={`${id}-ret`} className={labelCls}>Assumed annual return before fees (%)</label>
                    <input id={`${id}-ret`} className={field} inputMode="decimal" value={returnPct} onChange={(e) => setReturnPct(e.target.value)} aria-describedby={`${id}-ret-h`} />
                    <span id={`${id}-ret-h`} className={hintCls}>Your own assumption, not a forecast. Use a negative number to test a loss.</span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                    <div>
                        <label htmlFor={`${id}-m`} className={labelCls}>Management fee (% a year)</label>
                        <input id={`${id}-m`} className={field} inputMode="decimal" value={mgmtPct} onChange={(e) => setMgmtPct(e.target.value)} aria-describedby={`${id}-m-h`} />
                        <span id={`${id}-m-h`} className={hintCls}>Of the value at the start of each year.</span>
                    </div>
                    <div>
                        <label htmlFor={`${id}-p`} className={labelCls}>Performance fee (%)</label>
                        <input id={`${id}-p`} className={field} inputMode="decimal" value={perfPct} onChange={(e) => setPerfPct(e.target.value)} aria-describedby={`${id}-p-h`} />
                        <span id={`${id}-p-h`} className={hintCls}>Of each year&apos;s gain after the management fee.</span>
                    </div>
                </div>
                <p className="mt-4 text-xs leading-5 text-terminal-muted">Fee rates can be 0 to {MAX_RATE}. The starting values are placeholders so the page works on first load. They are not Savanna&apos;s fees.</p>
            </form>

            <div className="lg:col-span-7">
                <div aria-live="polite" className="grid gap-4 sm:grid-cols-2">
                    <div className={stat}>
                        <p className="text-sm text-terminal-muted">Value after fees</p>
                        <p className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{money.format(result.endWithFees)}</p>
                        <p className="mt-1 text-xs text-terminal-muted">after {result.rows.length} {result.rows.length === 1 ? "year" : "years"} · net {pct(result.netAnnualPct)} a year</p>
                    </div>
                    <div className={stat}>
                        <p className="text-sm text-terminal-muted">Value with no fees</p>
                        <p className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{money.format(result.endWithoutFees)}</p>
                        <p className="mt-1 text-xs text-terminal-muted">same return, nothing deducted</p>
                    </div>
                    <div className={stat}>
                        <p className="text-sm text-terminal-muted">Total fees paid</p>
                        <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{money.format(result.totalFees)}</p>
                        <p className="mt-1 text-xs text-terminal-muted">management {money.format(result.totalMgmt)} · performance {money.format(result.totalPerf)}</p>
                    </div>
                    <div className={stat}>
                        <p className="text-sm text-terminal-muted">Cost of fees on growth</p>
                        <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{money.format(result.endWithoutFees - result.endWithFees)}</p>
                        <p className="mt-1 text-xs text-terminal-muted">{result.shareOfGain === null ? "no gain to share" : `${(result.shareOfGain * 100).toFixed(0)}% of the growth before fees`}</p>
                    </div>
                </div>

                <figure className="mt-6 rounded-3xl border border-terminal-border bg-terminal-surface p-5">
                    <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-terminal-muted">
                        <span className="font-medium text-terminal-text">Value over time</span>
                        <span className="inline-flex items-center gap-2"><svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke="rgb(var(--t-gold))" strokeWidth="3" /></svg>After fees</span>
                        <span className="inline-flex items-center gap-2"><svg width="22" height="8" aria-hidden="true"><line x1="0" y1="4" x2="22" y2="4" stroke="rgb(var(--t-muted))" strokeWidth="2" strokeDasharray="4 3" /></svg>No fees</span>
                    </figcaption>
                    <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label={`Chart: after ${result.rows.length} years the value is ${money.format(result.endWithFees)} after fees and ${money.format(result.endWithoutFees)} with no fees.`}>
                        <line x1={PAD.l} y1={H - PAD.b} x2={W - PAD.r} y2={H - PAD.b} stroke="rgb(var(--t-border))" />
                        <path d={line("without")} fill="none" stroke="rgb(var(--t-muted))" strokeWidth="2" strokeDasharray="5 4" />
                        <path d={line("withFees")} fill="none" stroke="rgb(var(--t-gold))" strokeWidth="3" strokeLinejoin="round" />
                        <text x={PAD.l} y={H - 8} fontSize="12" fill="rgb(var(--t-muted))">Start</text>
                        <text x={W - PAD.r} y={H - 8} fontSize="12" textAnchor="end" fill="rgb(var(--t-muted))">Year {result.rows.length}</text>
                    </svg>
                </figure>

                <div className="mt-4">
                    <button type="button" onClick={() => setShowTable((s) => !s)} aria-expanded={showTable} className="inline-flex h-11 items-center rounded-full border border-terminal-border px-5 text-sm font-medium text-terminal-text transition-colors hover:bg-terminal-text/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold">
                        {showTable ? "Hide year-by-year table" : "Show year-by-year table"}
                    </button>
                    {showTable && (
                        <div className="mt-4 overflow-x-auto rounded-2xl border border-terminal-border">
                            <table className="w-full min-w-[620px] text-left text-sm tabular-nums">
                                <caption className="sr-only">Year-by-year fee illustration</caption>
                                <thead className="bg-terminal-surface text-terminal-muted">
                                    <tr>
                                        {["Year", "Start of year", "Growth", "Management fee", "Performance fee", "End of year"].map((h) => (
                                            <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-terminal-border text-terminal-text">
                                    {result.rows.map((r) => (
                                        <tr key={r.year}>
                                            <th scope="row" className="px-4 py-2.5 font-medium">{r.year}</th>
                                            <td className="px-4 py-2.5">{money.format(r.opening)}</td>
                                            <td className="px-4 py-2.5">{money.format(r.grossGain)}</td>
                                            <td className="px-4 py-2.5">{money.format(r.mgmtFee)}</td>
                                            <td className="px-4 py-2.5">{money.format(r.perfFee)}</td>
                                            <td className="px-4 py-2.5 font-medium">{money.format(r.closing)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
