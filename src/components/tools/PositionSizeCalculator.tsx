"use client";

import { useId, useMemo, useState } from "react";
import { MAX_RISK_PCT, sizePosition, type SizeProblem } from "@/lib/investments/calculations/position-size";

const CURRENCIES = ["USD", "KES", "EUR", "GBP"] as const;

const field = "mt-2 h-12 w-full rounded-xl border border-terminal-border bg-terminal-bg px-4 text-base text-terminal-text tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold";
const labelCls = "block text-sm font-medium text-terminal-text";
const hintCls = "mt-1 block text-xs leading-5 text-terminal-muted";

const PROBLEMS: Record<SizeProblem, string> = {
    account: "Enter an account size above zero.",
    risk: `Enter a risk between 0 and ${MAX_RISK_PCT} percent.`,
    prices: "Enter an entry price and a stop price above zero.",
    same: "The entry and the stop can't be the same price.",
};

const num = (v: string) => {
    const n = Number(v.replace(/,/g, ""));
    return v.trim() === "" || !Number.isFinite(n) ? NaN : n;
};

export default function PositionSizeCalculator() {
    const id = useId();
    const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>("USD");
    const [account, setAccount] = useState("10000");
    const [riskPct, setRiskPct] = useState("1");
    const [entry, setEntry] = useState("100");
    const [stop, setStop] = useState("95");
    const [fractions, setFractions] = useState(false);

    const money = useMemo(() => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }), [currency]);
    const plain = useMemo(() => new Intl.NumberFormat("en", { maximumFractionDigits: 4 }), []);

    const result = useMemo(
        () => sizePosition({ account: num(account), riskPct: num(riskPct), entry: num(entry), stop: num(stop), allowFractions: fractions }),
        [account, riskPct, entry, stop, fractions],
    );

    const stat = "rounded-2xl border border-terminal-border bg-terminal-surface p-5";

    // Price ladder: stop at the bottom/top, entry, then 1R, 2R, 3R.
    let ladder: React.ReactNode = null;
    if (result.ok) {
        const rows = [
            { label: "Stop", price: num(stop), tone: "danger" as const },
            { label: "Entry", price: num(entry), tone: "text" as const },
            ...result.levels.map((l) => ({ label: `${l.multiple}R`, price: l.price, tone: "gold" as const })),
        ];
        const lo = Math.min(...rows.map((r) => r.price));
        const hi = Math.max(...rows.map((r) => r.price));
        const W = 560, H = 230, padY = 22;
        const y = (p: number) => padY + (1 - (p - lo) / (hi - lo || 1)) * (H - 2 * padY);
        const color = (t: "danger" | "text" | "gold") => (t === "danger" ? "rgb(var(--t-danger))" : t === "gold" ? "rgb(var(--t-gold))" : "rgb(var(--t-text))");
        ladder = (
            <figure className="mt-6 rounded-3xl border border-terminal-border bg-terminal-surface p-5">
                <figcaption className="text-sm font-medium text-terminal-text">Price levels</figcaption>
                <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 h-auto w-full" role="img" aria-label={`Price ladder: stop at ${plain.format(num(stop))}, entry at ${plain.format(num(entry))}, and reward levels at ${result.levels.map((l) => `${l.multiple}R ${plain.format(l.price)}`).join(", ")}.`}>
                    <line x1="150" y1={padY} x2="150" y2={H - padY} stroke="rgb(var(--t-border))" strokeWidth="2" />
                    {rows.map((r) => (
                        <g key={r.label}>
                            <circle cx="150" cy={y(r.price)} r="6" fill={color(r.tone)} />
                            <line x1="162" y1={y(r.price)} x2="250" y2={y(r.price)} stroke={color(r.tone)} strokeWidth="1.5" strokeDasharray={r.tone === "gold" ? "4 4" : undefined} />
                            <text x="140" y={y(r.price) + 5} fontSize="14" fontWeight="600" textAnchor="end" fill="rgb(var(--t-text))">{r.label}</text>
                            <text x="262" y={y(r.price) + 5} fontSize="14" fill="rgb(var(--t-muted))">{plain.format(r.price)}</text>
                        </g>
                    ))}
                </svg>
                <p className="mt-1 text-xs leading-5 text-terminal-muted">1R, 2R and 3R are price levels where the gain would be 1, 2 or 3 times the amount risked. They are not predictions.</p>
            </figure>
        );
    }

    return (
        <div className="grid gap-8 lg:grid-cols-12">
            <form className="rounded-3xl border border-terminal-border bg-terminal-surface p-6 lg:col-span-5" onSubmit={(e) => e.preventDefault()} aria-label="Position size inputs">
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-terminal-text">Your numbers</h2>
                <p className="mt-1 text-sm leading-6 text-terminal-muted">Everything on this page is worked out from what you enter.</p>

                <div className="mt-6 grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                        <label htmlFor={`${id}-acc`} className={labelCls}>Account size</label>
                        <input id={`${id}-acc`} className={field} inputMode="decimal" value={account} onChange={(e) => setAccount(e.target.value)} />
                    </div>
                    <div>
                        <label htmlFor={`${id}-cur`} className={labelCls}>Currency</label>
                        <select id={`${id}-cur`} className={field} value={currency} onChange={(e) => setCurrency(e.target.value as (typeof CURRENCIES)[number])}>
                            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                </div>

                <div className="mt-5">
                    <label htmlFor={`${id}-risk`} className={labelCls}>Risk per trade (% of account)</label>
                    <input id={`${id}-risk`} className={field} inputMode="decimal" value={riskPct} onChange={(e) => setRiskPct(e.target.value)} aria-describedby={`${id}-risk-h`} />
                    <span id={`${id}-risk-h`} className={hintCls}>The most you are willing to lose if the stop is hit.</span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                    <div>
                        <label htmlFor={`${id}-entry`} className={labelCls}>Entry price</label>
                        <input id={`${id}-entry`} className={field} inputMode="decimal" value={entry} onChange={(e) => setEntry(e.target.value)} />
                    </div>
                    <div>
                        <label htmlFor={`${id}-stop`} className={labelCls}>Stop price</label>
                        <input id={`${id}-stop`} className={field} inputMode="decimal" value={stop} onChange={(e) => setStop(e.target.value)} aria-describedby={`${id}-stop-h`} />
                    </div>
                </div>
                <span id={`${id}-stop-h`} className={hintCls}>A stop below the entry is a buy (long). A stop above the entry is a sell (short).</span>

                <label className="mt-5 flex items-center gap-3 text-sm text-terminal-text">
                    <input type="checkbox" checked={fractions} onChange={(e) => setFractions(e.target.checked)} className="h-5 w-5 rounded accent-[rgb(var(--t-gold))]" />
                    Allow fractional units
                </label>
                <p className="mt-4 text-xs leading-5 text-terminal-muted">The starting values are examples so the page works on first load.</p>
            </form>

            <div className="lg:col-span-7">
                <div aria-live="polite">
                    {!result.ok ? (
                        <p role="alert" className="rounded-2xl border border-terminal-border bg-terminal-surface p-5 text-sm text-terminal-text">{PROBLEMS[(result as { problem: SizeProblem }).problem]}</p>
                    ) : (
                        <>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className={stat}>
                                    <p className="text-sm text-terminal-muted">Position size</p>
                                    <p className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{plain.format(result.units)} units</p>
                                    <p className="mt-1 text-xs text-terminal-muted">{result.direction === "long" ? "Buy (long)" : "Sell (short)"} · worth {money.format(result.positionValue)}</p>
                                </div>
                                <div className={stat}>
                                    <p className="text-sm text-terminal-muted">Loss if the stop is hit</p>
                                    <p className="mt-2 text-3xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{money.format(result.actualLoss)}</p>
                                    <p className="mt-1 text-xs text-terminal-muted">{result.actualLossPct.toFixed(2)}% of the account</p>
                                </div>
                                <div className={stat}>
                                    <p className="text-sm text-terminal-muted">Risk per unit</p>
                                    <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{plain.format(result.riskPerUnit)}</p>
                                    <p className="mt-1 text-xs text-terminal-muted">distance between entry and stop</p>
                                </div>
                                <div className={stat}>
                                    <p className="text-sm text-terminal-muted">Share of account used</p>
                                    <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-terminal-text tabular-nums">{result.positionPctOfAccount.toFixed(1)}%</p>
                                    <p className="mt-1 text-xs text-terminal-muted">{result.units === 0 ? "risk per unit is larger than your risk amount" : result.needsLeverage ? "more than the account, so it needs borrowed money" : "of your account value"}</p>
                                </div>
                            </div>
                            {result.needsLeverage && (
                                <p role="note" className="mt-4 rounded-2xl border border-terminal-border bg-terminal-surface p-4 text-sm leading-6 text-terminal-muted">
                                    <strong className="font-semibold text-terminal-text">Check this one.</strong> This size costs more than your account, so it would need leverage. Leverage increases losses as well as gains, and a stop does not guarantee you exit at that price.
                                </p>
                            )}
                            {ladder}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
