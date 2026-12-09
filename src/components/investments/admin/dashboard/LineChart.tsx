"use client";

import { useId, useState } from "react";
import { lineGeometry } from "@/lib/investments/dashboard";

export interface ChartPoint { date: string; value: string | null; label: string; sub?: string }

/**
 * Responsive line chart with an area fill and a hover/touch read-out. Values arrive as decimal strings and are
 * printed exactly as given (`label`); numbers are used only to place the line on screen.
 */
export default function LineChart({ points, title, unit }: { points: ChartPoint[]; title: string; unit?: string }) {
    const id = useId();
    const [hover, setHover] = useState<number | null>(null);
    const W = 640, H = 220;
    const geo = lineGeometry(points.map((p) => p.value), W, H, 16);
    if (!geo) {
        return <p className="rounded border border-dashed border-terminal-border px-4 py-10 text-center text-xs text-terminal-muted">A trend needs at least two published values. Nothing is estimated in between.</p>;
    }
    const line = geo.map((g, i) => `${i ? "L" : "M"}${g.x.toFixed(1)},${g.y.toFixed(1)}`).join(" ");
    const area = `${line} L${geo[geo.length - 1].x.toFixed(1)},${H - 16} L${geo[0].x.toFixed(1)},${H - 16} Z`;
    const at = hover ?? geo.length - 1;
    const p = points[at], g = geo[at];

    function move(e: React.PointerEvent<SVGSVGElement>) {
        const r = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - r.left) / r.width) * W;
        let best = 0, d = Infinity;
        geo!.forEach((q, i) => { const dd = Math.abs(q.x - x); if (dd < d) { d = dd; best = i; } });
        setHover(best);
    }

    return (
        <figure className="text-terminal-gold">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <figcaption className="text-[10px] font-mono uppercase tracking-[.16em] text-terminal-muted">{title}</figcaption>
                <div className="text-right" aria-live="polite">
                    <span className="font-mono text-lg tabular-nums text-terminal-text">{p.label}{unit ? <span className="ml-1 text-[11px] text-terminal-muted">{unit}</span> : null}</span>
                    <span className="block text-[10px] font-mono text-terminal-muted">{p.date}{p.sub ? ` · ${p.sub}` : ""}</span>
                </div>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: ${points.length} published values from ${points[0].date} to ${points[points.length - 1].date}`}
                className="h-auto w-full touch-pan-y" onPointerMove={move} onPointerLeave={() => setHover(null)}>
                <defs>
                    <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="currentColor" stopOpacity="0.28" /><stop offset="100%" stopColor="currentColor" stopOpacity="0" /></linearGradient>
                </defs>
                {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="16" x2={W - 16} y1={16 + f * (H - 32)} y2={16 + f * (H - 32)} className="stroke-terminal-border" strokeDasharray="3 5" />)}
                <path d={area} fill={`url(#${id}-fill)`} />
                <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                <line x1={g.x} x2={g.x} y1="10" y2={H - 12} className="stroke-terminal-muted" strokeOpacity="0.5" />
                <circle cx={g.x} cy={g.y} r="5" className="fill-terminal-bg" stroke="currentColor" strokeWidth="2" />
            </svg>
            <table className="sr-only"><caption>{title}</caption><tbody>{points.map((q) => <tr key={q.date}><th scope="row">{q.date}</th><td>{q.label}</td></tr>)}</tbody></table>
        </figure>
    );
}
