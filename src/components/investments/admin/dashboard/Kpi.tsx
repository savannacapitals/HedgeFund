import Link from "next/link";
import { lineGeometry } from "@/lib/investments/dashboard";

/** A headline number with an optional change badge and sparkline. Values are pre-formatted strings from exact decimals. */
export default function Kpi({ label, value, unit, sub, delta, spark, href, accent = "gold" }: {
    label: string; value: string; unit?: string; sub?: string; delta?: { text: string; positive: boolean | null } | null; spark?: (string | null)[]; href?: string; accent?: "gold" | "emerald" | "sky" | "violet";
}) {
    const color = { gold: "text-terminal-gold", emerald: "text-terminal-emerald", sky: "text-sky-400", violet: "text-violet-400" }[accent];
    const g = spark ? lineGeometry(spark, 120, 36, 3) : null;
    const body = (
        <div className="group relative h-full overflow-hidden rounded-xl border border-terminal-border bg-gradient-to-br from-terminal-surface to-terminal-bg p-4 transition hover:border-terminal-gold/50">
            <span className={`absolute inset-x-0 top-0 h-0.5 bg-current opacity-70 ${color}`} aria-hidden />
            <span className="block text-[10px] font-mono uppercase tracking-[.16em] text-terminal-muted">{label}</span>
            <div className="mt-2">
                <div className="min-w-0">
                    <span className="block whitespace-nowrap font-mono text-xl leading-tight tabular-nums text-terminal-text">{value}{unit ? <span className="ml-1 text-[11px] text-terminal-muted">{unit}</span> : null}</span>
                    {sub && <span className="mt-0.5 block text-[11px] leading-snug text-terminal-muted">{sub}</span>}
                </div>
                {g && (
                    <svg viewBox="0 0 120 36" className={`mt-3 h-8 w-full ${color}`} preserveAspectRatio="none" aria-hidden>
                        <path d={g.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                )}
            </div>
            {delta && (
                <span className={`mt-2 inline-block rounded-full px-2 py-0.5 font-mono text-[11px] ${delta.positive === null ? "bg-terminal-border/40 text-terminal-muted" : delta.positive ? "bg-terminal-emerald/10 text-terminal-emerald" : "bg-red-500/10 text-red-400"}`}>{delta.text}</span>
            )}
        </div>
    );
    return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}
