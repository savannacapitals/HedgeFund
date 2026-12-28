"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { adminApi, btnCls, dangerBtnCls, inputCls, primaryBtnCls } from "@/lib/admin/client";
import { createClient } from "@/lib/supabase/client";
import { CATEGORIES, CURRENCIES, KINDS, UNITS, nairobiToday } from "@/lib/investments/founderBooks";

const API = "/api/founder/books";
const card = "p-5 rounded-2xl bg-terminal-surface border border-terminal-border space-y-4";

function Field({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <label className="block">
            <span className="block text-xs text-terminal-muted mb-1">{title}</span>
            {children}
        </label>
    );
}

export default function BooksClient({ verified }: { verified: boolean }) {
    return (
        <div className="space-y-6">
            <AdminPageHeader title="Company books" description="Savanna's own money, kept apart from investors' money. Only you can see this." />
            {verified ? <Books /> : <TwoStep />}
        </div>
    );
}

/** The website does not otherwise ask for a second factor, so this page asks for the code itself. */
function TwoStep() {
    const router = useRouter();
    const [code, setCode] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

    async function confirm(e: React.FormEvent) {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        const auth = createClient().auth;
        const factors = await auth.mfa.listFactors();
        const factor = factors.data?.totp[0];
        if (factors.error || !factor) {
            setMessage(factors.error ? "Could not check your account. Try again." : "Two-step sign-in is not on yet. Turn it on in the Savanna Investor app, under Security settings.");
            setBusy(false);
            return;
        }
        const { error } = await auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() });
        setBusy(false);
        if (error) setMessage("That code was not accepted.");
        else router.refresh();
    }

    return (
        <form onSubmit={confirm} className={card + " max-w-sm"}>
            <Field title="6-digit code from your authenticator app">
                <input className={inputCls} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
            <button className={primaryBtnCls} disabled={busy || !/^\d{6}$/.test(code.trim())}>Open the books</button>
            {message && <p className="text-xs text-red-400" role="alert">{message}</p>}
        </form>
    );
}

const blankEntry = () => ({ date: nairobiToday(), direction: "out" as "in" | "out", category: CATEGORIES.out[0] as string, unit: "general", amount: "", currency: "KES", note: "" });
const blankBalance = () => ({ date: nairobiToday(), kind: "cash", unit: "general", amount: "", currency: "KES", note: "" });

function Books() {
    const [data, setData] = useState<{ entries: any[]; balances: any[] } | null>(null);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [busy, setBusy] = useState(false);
    const [entry, setEntry] = useState(blankEntry);
    const [balance, setBalance] = useState(blankBalance);
    const [cancelling, setCancelling] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            setData(await adminApi(API));
        } catch (e: any) {
            setError(e.message);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    async function send(body: object, done: string) {
        setBusy(true);
        setError("");
        setNotice("");
        try {
            await adminApi(API, body);
            setNotice(done);
            await load();
            return true;
        } catch (e: any) {
            setError(e.message);
            return false;
        } finally {
            setBusy(false);
        }
    }

    const unitOptions = Object.entries(UNITS).map(([v, l]) => <option key={v} value={v}>{l}</option>);
    const currencyOptions = CURRENCIES.map((c) => <option key={c}>{c}</option>);
    const row = (table: "entries" | "balances", r: any, title: string, detail: string) => (
        <li key={r.id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className={"flex-1 min-w-[12rem] " + (r.voided_at ? "line-through text-terminal-muted" : "")}>
                <div className="text-sm">{title}</div>
                <div className="text-xs text-terminal-muted">{detail}{r.note ? `. ${r.note}` : ""}</div>
            </div>
            <div className={"text-sm tabular-nums " + (r.voided_at ? "line-through text-terminal-muted" : "")}>{r.currency} {String(r.amount).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}</div>
            {r.voided_at ? (
                <span className="text-xs text-terminal-muted">Cancelled</span>
            ) : cancelling === r.id ? (
                <span className="flex gap-2">
                    <button className={dangerBtnCls} disabled={busy} onClick={async () => { await send({ action: "cancel", table, id: r.id }, "Record cancelled."); setCancelling(null); }}>Confirm cancel</button>
                    <button className={btnCls} onClick={() => setCancelling(null)}>Keep</button>
                </span>
            ) : (
                <button className={btnCls} onClick={() => setCancelling(r.id)}>Cancel record</button>
            )}
        </li>
    );

    return (
        <>
            {error && <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{error}</div>}
            {notice && <div role="status" className="p-3 rounded-xl bg-terminal-emerald/10 border border-terminal-emerald/30 text-terminal-emerald text-xs">{notice}</div>}

            <form className={card} onSubmit={async (e) => { e.preventDefault(); if (await send({ action: "entry", ...entry }, "Saved.")) setEntry((v) => ({ ...v, amount: "", note: "" })); }}>
                <h3 className="font-semibold text-sm">Money in or out</h3>
                <p className="text-xs text-terminal-muted leading-relaxed">Website sales are counted already, so do not enter them again. Loans and money you put into the company are not income.</p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Field title="Direction">
                        <select className={inputCls} value={entry.direction} onChange={(e) => { const d = e.target.value as "in" | "out"; setEntry((v) => ({ ...v, direction: d, category: CATEGORIES[d][0] })); }}>
                            <option value="out">Money out</option>
                            <option value="in">Money in</option>
                        </select>
                    </Field>
                    <Field title="Category">
                        <select className={inputCls} value={entry.category} onChange={(e) => setEntry((v) => ({ ...v, category: e.target.value }))}>
                            {CATEGORIES[entry.direction].map((c) => <option key={c}>{c}</option>)}
                        </select>
                    </Field>
                    <Field title="Part of the company"><select className={inputCls} value={entry.unit} onChange={(e) => setEntry((v) => ({ ...v, unit: e.target.value }))}>{unitOptions}</select></Field>
                    <Field title="Date"><input type="date" className={inputCls} max={nairobiToday()} value={entry.date} onChange={(e) => setEntry((v) => ({ ...v, date: e.target.value }))} /></Field>
                    <Field title="Currency"><select className={inputCls} value={entry.currency} onChange={(e) => setEntry((v) => ({ ...v, currency: e.target.value }))}>{currencyOptions}</select></Field>
                    <Field title="Amount"><input className={inputCls} inputMode="decimal" value={entry.amount} onChange={(e) => setEntry((v) => ({ ...v, amount: e.target.value }))} /></Field>
                    <div className="sm:col-span-2"><Field title="Note (optional)"><input className={inputCls} maxLength={300} value={entry.note} onChange={(e) => setEntry((v) => ({ ...v, note: e.target.value }))} /></Field></div>
                </div>
                <button className={primaryBtnCls} disabled={busy || !entry.amount.trim()}>Save</button>
            </form>

            <form className={card} onSubmit={async (e) => { e.preventDefault(); if (await send({ action: "balance", ...balance }, "Saved.")) setBalance((v) => ({ ...v, amount: "", note: "" })); }}>
                <h3 className="font-semibold text-sm">Balances at month end</h3>
                <p className="text-xs text-terminal-muted leading-relaxed">Enter one total for each, not each account. If you owe nothing, enter 0 so the figure stays current.</p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <Field title="Balance"><select className={inputCls} value={balance.kind} onChange={(e) => setBalance((v) => ({ ...v, kind: e.target.value }))}>{Object.entries(KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
                    <Field title="Part of the company"><select className={inputCls} value={balance.unit} onChange={(e) => setBalance((v) => ({ ...v, unit: e.target.value }))}>{unitOptions}</select></Field>
                    <Field title="As at"><input type="date" className={inputCls} max={nairobiToday()} value={balance.date} onChange={(e) => setBalance((v) => ({ ...v, date: e.target.value }))} /></Field>
                    <Field title="Currency"><select className={inputCls} value={balance.currency} onChange={(e) => setBalance((v) => ({ ...v, currency: e.target.value }))}>{currencyOptions}</select></Field>
                    <Field title="Amount"><input className={inputCls} inputMode="decimal" value={balance.amount} onChange={(e) => setBalance((v) => ({ ...v, amount: e.target.value }))} /></Field>
                    <div className="sm:col-span-2 lg:col-span-3"><Field title="Note (optional)"><input className={inputCls} maxLength={300} value={balance.note} onChange={(e) => setBalance((v) => ({ ...v, note: e.target.value }))} /></Field></div>
                </div>
                <button className={primaryBtnCls} disabled={busy || !balance.amount.trim()}>Save</button>
            </form>

            {data && (
                <>
                    <section className={card}>
                        <h3 className="font-semibold text-sm">Recent entries</h3>
                        {data.entries.length === 0 ? <p className="text-xs text-terminal-muted">Nothing recorded yet.</p> : (
                            <ul className="divide-y divide-terminal-border">{data.entries.map((r) => row("entries", r, `${r.category} (${r.direction === "out" ? "money out" : "money in"})`, `${r.entry_date}, ${UNITS[r.unit as keyof typeof UNITS]}`))}</ul>
                        )}
                    </section>
                    <section className={card}>
                        <h3 className="font-semibold text-sm">Recorded balances</h3>
                        {data.balances.length === 0 ? <p className="text-xs text-terminal-muted">Nothing recorded yet.</p> : (
                            <ul className="divide-y divide-terminal-border">{data.balances.map((r) => row("balances", r, KINDS[r.kind as keyof typeof KINDS], `As at ${r.as_of}, ${UNITS[r.unit as keyof typeof UNITS]}`))}</ul>
                        )}
                    </section>
                </>
            )}
        </>
    );
}
