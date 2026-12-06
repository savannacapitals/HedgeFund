"use client";

import { btn, input, label } from "../ui";

export interface Opt { value: string; label: string }
export interface JournalRow { accountId: string; side: "debit" | "credit"; amount: string; currency: string; fxRateId: string }
export interface ValuationRow { instrumentId: string; unitPrice: string; priceDate: string; priceSource: string; fxRateId: string }

export const emptyJournalRow = (currency = "KES"): JournalRow => ({ accountId: "", side: "debit", amount: "", currency, fxRateId: "" });
export const emptyValuationRow = (): ValuationRow => ({ instrumentId: "", unitPrice: "", priceDate: "", priceSource: "", fxRateId: "" });

export function JournalLinesEditor({ rows, onChange, accounts, currencies, fxRates }: { rows: JournalRow[]; onChange: (r: JournalRow[]) => void; accounts: Opt[]; currencies: string[]; fxRates: Opt[] }) {
    const set = (i: number, patch: Partial<JournalRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    return (
        <div className="grid gap-2">
            <p className="text-[11px] text-terminal-muted">Debits must equal credits in the fund&apos;s functional currency. A foreign-currency line needs an approved FX rate for that currency. Functional amounts are calculated by the database.</p>
            {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-2 gap-2 rounded border border-terminal-border p-2 sm:grid-cols-12">
                    <div className="col-span-2 sm:col-span-4"><label className={label}>Account</label>
                        <select className={input} value={r.accountId} onChange={(e) => set(i, { accountId: e.target.value })} required><option value="">Choose…</option>{accounts.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</select></div>
                    <div className="sm:col-span-2"><label className={label}>Side</label>
                        <select className={input} value={r.side} onChange={(e) => set(i, { side: e.target.value as "debit" | "credit" })}><option value="debit">Debit</option><option value="credit">Credit</option></select></div>
                    <div className="sm:col-span-2"><label className={label}>Amount</label>
                        <input className={input} inputMode="decimal" value={r.amount} onChange={(e) => set(i, { amount: e.target.value.trim() })} placeholder="0.00" required /></div>
                    <div className="sm:col-span-1"><label className={label}>Cur.</label>
                        <select className={input} value={r.currency} onChange={(e) => set(i, { currency: e.target.value })}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></div>
                    <div className="col-span-2 sm:col-span-3"><label className={label}>FX rate (if not functional)</label>
                        <select className={input} value={r.fxRateId} onChange={(e) => set(i, { fxRateId: e.target.value })}><option value="">None</option>{fxRates.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</select></div>
                    {rows.length > 2 && <div className="col-span-2 sm:col-span-12"><button type="button" className={btn} onClick={() => onChange(rows.filter((_, j) => j !== i))}>Remove line {i + 1}</button></div>}
                </div>
            ))}
            <div><button type="button" className={btn} onClick={() => onChange([...rows, emptyJournalRow(rows[rows.length - 1]?.currency)])} disabled={rows.length >= 200}>Add line</button></div>
        </div>
    );
}

export function ValuationLinesEditor({ rows, onChange, instruments, fxRates }: { rows: ValuationRow[]; onChange: (r: ValuationRow[]) => void; instruments: Opt[]; fxRates: Opt[] }) {
    const set = (i: number, patch: Partial<ValuationRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
    return (
        <div className="grid gap-2">
            <p className="text-[11px] text-terminal-muted">Enter prices only. Quantities come from approved holdings and values are calculated by the database. Every holding with a quantity must be priced before review.</p>
            {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-2 gap-2 rounded border border-terminal-border p-2 sm:grid-cols-12">
                    <div className="col-span-2 sm:col-span-3"><label className={label}>Instrument</label>
                        <select className={input} value={r.instrumentId} onChange={(e) => set(i, { instrumentId: e.target.value })} required><option value="">Choose…</option>{instruments.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</select></div>
                    <div className="sm:col-span-2"><label className={label}>Unit price</label>
                        <input className={input} inputMode="decimal" value={r.unitPrice} onChange={(e) => set(i, { unitPrice: e.target.value.trim() })} required /></div>
                    <div className="sm:col-span-2"><label className={label}>Price date</label>
                        <input type="date" className={input} value={r.priceDate} onChange={(e) => set(i, { priceDate: e.target.value })} required /></div>
                    <div className="col-span-2 sm:col-span-2"><label className={label}>Source</label>
                        <input className={input} maxLength={120} value={r.priceSource} onChange={(e) => set(i, { priceSource: e.target.value })} required /></div>
                    <div className="col-span-2 sm:col-span-3"><label className={label}>FX rate (if not functional)</label>
                        <select className={input} value={r.fxRateId} onChange={(e) => set(i, { fxRateId: e.target.value })}><option value="">None</option>{fxRates.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}</select></div>
                    {rows.length > 1 && <div className="col-span-2 sm:col-span-12"><button type="button" className={btn} onClick={() => onChange(rows.filter((_, j) => j !== i))}>Remove line {i + 1}</button></div>}
                </div>
            ))}
            <div><button type="button" className={btn} onClick={() => onChange([...rows, emptyValuationRow()])} disabled={rows.length >= 500}>Add line</button></div>
        </div>
    );
}
