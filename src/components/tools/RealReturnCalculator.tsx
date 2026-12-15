"use client";

import { useId, useMemo, useState } from "react";
import { LIMITS, realReturn, type RealReturnProblem } from "@/lib/investments/calculations/real-return";

const CURRENCIES = ["KES", "USD", "EUR", "GBP"] as const;

const field = "mt-2 h-12 w-full rounded-xl border border-terminal-border bg-terminal-bg px-4 text-base text-terminal-text tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold";
const labelCls = "block text-sm font-medium text-terminal-text";
const hintCls = "mt-1 block text-xs leading-5 text-terminal-muted";

const PROBLEMS: Record<RealReturnProblem, string> = {
    amount: "Enter an amount above zero.",
    rate: `Enter a yearly rate between ${LIMITS.rate[0]} and ${LIMITS.rate[1]} percent.`,
    tax: `Enter a tax rate between ${LIMITS.tax[0]} and ${LIMITS.tax[1]} percent.`,
    inflation: `Enter inflation between ${LIMITS.inflation[0]} and ${LIMITS.inflation[1]} percent.`,
    years: `Enter a period between ${LIMITS.years[0]} and ${LIMITS.years[1]} years.`,
};

const num = (v: string) => {
    const n = Number(v.replace(/,/g, ""));
    return v.trim() === "" || !Number.isFinite(n) ? NaN : n;
};

export default function RealReturnCalculator() {
    const id = useId();
    const [currency, setCurrency] = useState<(typeof CURRENCIES)[number]>("KES");
    const [amount, setAmount] = useState("100000");
    const [rate, setRate] = useState("10");
    const [net, setNet] = useState(false);
    const [tax, setTax] = useState("15");
    const [inflation, setInflation] = useState("5");
    const [years, setYears] = useState("1");
    const [reinvest, setReinvest] = useState(true);

    const money = useMemo(() => new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 0 }), [currency]);
    const pct = (v: number) => `${v.toLocaleString("en", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}%`;

    const r = useMemo(
        () => realReturn({ amount: num(amount), ratePct: num(rate), rateIsNet: net, taxPct: net ? 0 : num(tax), inflationPct: num(inflation), years: num(years), reinvest }),
        [amount, rate, net, tax, inflation, years, reinvest],
    );

    const input = (key: string, label: string, value: string, set: (v: string) => void, hint?: string) => (
        <div>
            <label htmlFor={`${id}-${key}`} className={labelCls}>{label}</label>
            <input id={`${id}-${key}`} inputMode="decimal" className={field} value={value} onChange={(e) => set(e.target.value)} aria-describedby={hint ? `${id}-${key}-h` : undefined} />
            {hint && <span id={`${id}-${key}-h`} className={hintCls}>{hint}</span>}
        </div>
    );

    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <form onSubmit={(e) => e.preventDefault()} className="rounded-3xl border border-terminal-border bg-terminal-surface p-6 sm:p-8">
                <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                        <label htmlFor={`${id}-cur`} className={labelCls}>Currency</label>
                        <select id={`${id}-cur`} className={field} value={currency} onChange={(e) => setCurrency(e.target.value as (typeof CURRENCIES)[number])}>
                            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                        </select>
                    </div>
                    {input("amt", "Amount invested", amount, setAmount)}
                    {input("rate", "Yearly rate (%)", rate, setRate, "The rate quoted by the bank, fund or auction.")}
                    {input("years", "Years held", years, setYears)}
                    {input("inf", "Yearly inflation (%)", inflation, setInflation, "Your own estimate. Look up the latest figure from the Kenya National Bureau of Statistics.")}
                    {!net && input("tax", "Tax on interest (%)", tax, setTax, "An example. Check the current rate for your product with KRA or your provider.")}
                </div>
                <div className="mt-6 space-y-3 text-sm text-terminal-text">
                    <label className="flex items-start gap-3">
                        <input type="checkbox" className="mt-1 h-4 w-4" checked={net} onChange={(e) => setNet(e.target.checked)} />
                        <span>The quoted rate is already after tax<span className={hintCls}>Money market funds usually quote it this way. Ask your provider.</span></span>
                    </label>
                    <label className="flex items-start gap-3">
                        <input type="checkbox" className="mt-1 h-4 w-4" checked={reinvest} onChange={(e) => setReinvest(e.target.checked)} />
                        <span>Keep the interest invested each year<span className={hintCls}>Untick if the interest is paid out and spent.</span></span>
                    </label>
                </div>
            </form>

            <div className="rounded-3xl border border-terminal-border bg-terminal-surface p-6 sm:p-8" aria-live="polite">
                {r.ok === false ? (
                    <p role="alert" className="text-base text-terminal-muted">{PROBLEMS[r.problem]}</p>
                ) : (
                    <>
                        <p className="text-sm text-terminal-muted">Real return per year</p>
                        <p className={`mt-1 text-5xl font-semibold tracking-[-0.03em] tabular-nums ${r.realRatePct < 0 ? "text-red-400" : "text-terminal-text"}`}>{pct(r.realRatePct)}</p>
                        <p className="mt-3 text-[15px] leading-7 text-terminal-muted">
                            {r.losesPurchasingPower
                                ? `After tax and inflation, this would buy you less than it does today: ${money.format(Math.abs(r.realGain))} less over the period.`
                                : `After tax and inflation, your money would buy ${money.format(r.realGain)} more than it does today.`}
                        </p>
                        <dl className="mt-6 divide-y divide-terminal-border text-sm">
                            {[
                                ["Rate after tax", pct(r.afterTaxRatePct)],
                                ["Tax paid on the interest", money.format(r.taxPaid)],
                                ["Value at the end", money.format(r.finalAmount)],
                                ["Same value in today's money", money.format(r.finalInTodaysMoney)],
                            ].map(([k, v]) => (
                                <div key={k} className="flex justify-between gap-4 py-3"><dt className="text-terminal-muted">{k}</dt><dd className="tabular-nums text-terminal-text">{v}</dd></div>
                            ))}
                        </dl>
                        {r.breakEvenRatePct !== null && (
                            <p className="mt-5 text-sm leading-6 text-terminal-muted">To just keep up with {num(inflation)}% inflation after tax, the quoted rate would need to be at least <strong className="text-terminal-text">{pct(r.breakEvenRatePct)}</strong>.</p>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
