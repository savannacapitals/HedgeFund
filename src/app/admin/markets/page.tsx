"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { adminApi, btnCls, dangerBtnCls, inputCls, primaryBtnCls } from "@/lib/admin/client";
import { formatDay, formatValue } from "@/lib/markets/model";

const EMPTY_FIGURE = { id: "", label: "", value: "", unit: "%", as_of: "", source_name: "", source_url: "", comment: "", position: "0" };
const EMPTY_CHART = { id: "", title: "", takeaway: "", kind: "bar", unit: "%", points: "", source_name: "", source_url: "", published: false };

function Field({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
    return (
        <label className={`block text-xs text-terminal-muted ${wide ? "sm:col-span-2" : ""}`}>
            <span className="mb-1 block">{label}</span>
            {children}
        </label>
    );
}

export default function MarketsAdminPage() {
    const [data, setData] = useState<{ indicators: any[]; charts: any[] }>({ indicators: [], charts: [] });
    const [figure, setFigure] = useState<any>(EMPTY_FIGURE);
    const [chart, setChart] = useState<any>(EMPTY_CHART);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            setData(await adminApi("/api/admin/markets"));
        } catch (e: any) {
            setError(e.message);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    async function send(body: any, done: string, after?: () => void) {
        setBusy(true);
        setError("");
        setMessage("");
        try {
            await adminApi("/api/admin/markets", body);
            after?.();
            setMessage(done);
            await load();
        } catch (e: any) {
            setError(e.message);
        } finally {
            setBusy(false);
        }
    }

    const saveFigure = (e: FormEvent) => { e.preventDefault(); send({ ...figure, action: "saveIndicator" }, "Figure saved.", () => setFigure(EMPTY_FIGURE)); };
    const saveChart = (e: FormEvent) => { e.preventDefault(); send({ ...chart, action: "saveChart" }, chart.published ? "Chart published." : "Draft saved.", () => setChart(EMPTY_CHART)); };
    const f = (key: string) => ({ value: figure[key], onChange: (e: any) => setFigure({ ...figure, [key]: e.target.value }), className: inputCls });
    const c = (key: string) => ({ value: chart[key], onChange: (e: any) => setChart({ ...chart, [key]: e.target.value }), className: inputCls });
    const units = [<option key="p" value="%">Percent</option>, <option key="k" value="KES">Kenya shillings</option>, <option key="n" value="">Plain number</option>];

    return (
        <div className="space-y-10">
            <div className="border-b border-terminal-border pb-6">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-terminal-text">Markets</h2>
                <p className="text-xs text-terminal-muted mt-2">Figures and charts shown on the public Markets page. Enter only what you have checked against the source.</p>
            </div>
            <div aria-live="polite">
                {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{error}</div>}
                {message && <p className="text-xs text-terminal-emerald">{message}</p>}
            </div>

            <section className="space-y-4">
                <h3 className="font-semibold text-terminal-text">Rates desk</h3>
                <ul className="space-y-2">
                    {data.indicators.map((i) => (
                        <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-terminal-border bg-terminal-surface p-3 text-xs">
                            <span><strong className="text-terminal-text">{i.label}</strong> · {formatValue(Number(i.value), i.unit)} · as of {formatDay(i.as_of)}</span>
                            <span className="flex gap-2">
                                <button className={btnCls} onClick={() => setFigure({ ...i, value: String(i.value), position: String(i.position), source_url: i.source_url || "", comment: i.comment || "" })}>Update</button>
                                <button className={dangerBtnCls} disabled={busy} onClick={() => window.confirm(`Remove ${i.label}?`) && send({ action: "deleteIndicator", id: i.id }, "Figure removed.")}>Remove</button>
                            </span>
                        </li>
                    ))}
                </ul>
                <form onSubmit={saveFigure} className="grid gap-3 rounded-2xl border border-terminal-border p-4 sm:grid-cols-2">
                    <p className="text-xs font-semibold text-terminal-text sm:col-span-2">{figure.id ? `Updating ${figure.label}. Change the date for a new reading, so the old one shows as the previous figure.` : "Add a figure"}</p>
                    <Field label="Name"><input required maxLength={80} placeholder="91-day Treasury bill" {...f("label")} /></Field>
                    <Field label="Value"><input required inputMode="decimal" {...f("value")} /></Field>
                    <Field label="Unit"><select {...f("unit")}>{units}</select></Field>
                    <Field label="Date of this figure"><input required type="date" {...f("as_of")} /></Field>
                    <Field label="Source"><input required maxLength={100} placeholder="Central Bank of Kenya" {...f("source_name")} /></Field>
                    <Field label="Source link (optional)"><input type="url" maxLength={500} {...f("source_url")} /></Field>
                    <Field label="What changed and why it matters (optional)" wide><textarea rows={2} maxLength={400} {...f("comment")} /></Field>
                    <Field label="Order on the page (lowest first)"><input inputMode="numeric" {...f("position")} /></Field>
                    <div className="flex items-end gap-2">
                        <button type="submit" className={primaryBtnCls} disabled={busy}>Save figure</button>
                        {figure.id && <button type="button" className={btnCls} onClick={() => setFigure(EMPTY_FIGURE)}>Cancel</button>}
                    </div>
                </form>
            </section>

            <section className="space-y-4">
                <h3 className="font-semibold text-terminal-text">Chart of the week</h3>
                <ul className="space-y-2">
                    {data.charts.map((x) => (
                        <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-terminal-border bg-terminal-surface p-3 text-xs">
                            <span><strong className="text-terminal-text">{x.title}</strong> · {x.published ? "Published" : "Draft"}</span>
                            <span className="flex gap-2">
                                <button className={btnCls} onClick={() => setChart({ ...x, source_url: x.source_url || "", points: x.points.map((p: any) => `${p.label}, ${p.value}`).join("\n") })}>Edit</button>
                                <button className={dangerBtnCls} disabled={busy} onClick={() => window.confirm(`Delete "${x.title}"?`) && send({ action: "deleteChart", id: x.id }, "Chart deleted.")}>Delete</button>
                            </span>
                        </li>
                    ))}
                </ul>
                <form onSubmit={saveChart} className="grid gap-3 rounded-2xl border border-terminal-border p-4 sm:grid-cols-2">
                    <p className="text-xs font-semibold text-terminal-text sm:col-span-2">{chart.id ? "Edit chart" : "New chart"}</p>
                    <Field label="Title" wide><input required minLength={5} maxLength={110} {...c("title")} /></Field>
                    <Field label="Takeaway: what should the reader notice?" wide><textarea required rows={2} minLength={5} maxLength={400} {...c("takeaway")} /></Field>
                    <Field label="Type"><select {...c("kind")}><option value="bar">Bars (compare items)</option><option value="line">Line (change over time)</option></select></Field>
                    <Field label="Unit"><select {...c("unit")}>{units}</select></Field>
                    <Field label="Data: one line each, as label, value (2 to 24 lines)" wide><textarea required rows={7} placeholder={"Jan, value\nFeb, value"} {...c("points")} /></Field>
                    <Field label="Source"><input required maxLength={100} {...c("source_name")} /></Field>
                    <Field label="Source link (optional)"><input type="url" maxLength={500} {...c("source_url")} /></Field>
                    <label className="flex items-center gap-2 text-xs text-terminal-text sm:col-span-2">
                        <input type="checkbox" checked={chart.published} onChange={(e) => setChart({ ...chart, published: e.target.checked })} />
                        Show on the public site
                    </label>
                    <div className="flex gap-2">
                        <button type="submit" className={primaryBtnCls} disabled={busy}>Save chart</button>
                        {chart.id && <button type="button" className={btnCls} onClick={() => setChart(EMPTY_CHART)}>Cancel</button>}
                    </div>
                </form>
            </section>
        </div>
    );
}
