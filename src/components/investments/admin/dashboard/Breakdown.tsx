const PALETTE = ["#c9a227", "#34d399", "#38bdf8", "#a78bfa", "#fb7185", "#94a3b8", "#f59e0b", "#2dd4bf"];

/** Stacked bar + legend. `weight` is for drawing only; `value` and `percent` are exact strings shown to the reader. */
export function StackedBar({ slices, empty }: { slices: { name: string; weight: number; value: string; percent: string | null; note?: string }[]; empty: string }) {
    const total = slices.reduce((a, s) => a + s.weight, 0);
    if (slices.length === 0 || total <= 0) return <p className="rounded border border-dashed border-terminal-border px-4 py-10 text-center text-xs text-terminal-muted">{empty}</p>;
    return (
        <div>
            <div className="flex h-4 w-full overflow-hidden rounded-full bg-terminal-border/40" role="img" aria-label={slices.map((s) => `${s.name} ${s.percent ?? ""}%`).join(", ")}>
                {slices.map((s, i) => <span key={s.name} style={{ width: `${(s.weight / total) * 100}%`, background: PALETTE[i % PALETTE.length] }} />)}
            </div>
            <ul className="mt-4 space-y-2">
                {slices.map((s, i) => (
                    <li key={s.name} className="flex items-center justify-between gap-3 text-xs">
                        <span className="flex min-w-0 flex-wrap items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} /><span className="text-terminal-text">{s.name}</span>{s.note && <span className="text-terminal-muted">{s.note}</span>}</span>
                        <span className="shrink-0 font-mono tabular-nums text-terminal-muted">{s.value}{s.percent !== null && <span className="ml-2 text-terminal-text">{s.percent}%</span>}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** Horizontal count bars (counts are whole numbers, so plain numbers are fine). */
export function CountBars({ rows, empty }: { rows: { label: string; count: number; href?: string; tone?: "gold" | "emerald" | "red" | "slate" }[]; empty: string }) {
    const max = Math.max(0, ...rows.map((r) => r.count));
    if (rows.length === 0 || max === 0) return <p className="rounded border border-dashed border-terminal-border px-4 py-8 text-center text-xs text-terminal-muted">{empty}</p>;
    const bar = { gold: "bg-terminal-gold", emerald: "bg-terminal-emerald", red: "bg-red-400", slate: "bg-slate-400" };
    return (
        <ul className="space-y-2.5">
            {rows.map((r) => {
                const inner = (
                    <>
                        <span className="flex justify-between text-xs"><span className="text-terminal-text">{r.label}</span><span className="font-mono tabular-nums text-terminal-muted">{r.count}</span></span>
                        <span className="mt-1 block h-2 overflow-hidden rounded-full bg-terminal-border/40"><span className={`block h-full rounded-full ${bar[r.tone || "gold"]}`} style={{ width: `${Math.max(r.count ? 4 : 0, (r.count / max) * 100)}%` }} /></span>
                    </>
                );
                return <li key={r.label}>{r.href ? <a href={r.href} className="block hover:opacity-90">{inner}</a> : inner}</li>;
            })}
        </ul>
    );
}
