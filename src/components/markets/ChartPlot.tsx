import { domain, formatValue, type Chart } from "@/lib/markets/model";

export interface PlotColors { mark: string; text: string; muted: string; grid: string; surface: string }

/**
 * The plot itself, drawn with inline styles only so that the web page and the
 * downloadable image (next/og) share one layout. Every div is a flex box, which next/og requires.
 */
export default function ChartPlot({ chart, colors, width, height, fontSize = 12 }: {
    chart: Pick<Chart, "kind" | "unit" | "points">;
    colors: PlotColors;
    width: number | string;
    height: number;
    fontSize?: number;
}) {
    const { points, kind, unit } = chart;
    const n = points.length;
    const { min, max } = domain(points, kind);
    const y = (v: number) => ((max - v) / (max - min)) * 100;
    const x = (i: number) => ((i + 0.5) / n) * 100;
    const everyLabel = Math.ceil(n / 8);
    const labelled = (i: number) => (n <= 8 ? true : i === 0 || i === n - 1);
    const base = y(Math.min(Math.max(0, min), max));
    const axis = Math.round(fontSize * 2.2);

    return (
        <div style={{ display: "flex", flexDirection: "column", width, color: colors.muted, fontSize }}>
            <div style={{ display: "flex", position: "relative", width: "100%", height: height - axis, marginTop: fontSize }}>
                <div style={{ display: "flex", position: "absolute", left: 0, right: 0, top: `${kind === "bar" ? base : 100}%`, height: 1, background: colors.grid }} />
                {kind === "line" && (
                    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" width={typeof width === "number" ? width : "100%"} height={height - axis} style={{ position: "absolute", left: 0, top: 0 }}>
                        <polyline fill="none" stroke={colors.mark} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" points={points.map((p, i) => `${x(i) * 10},${y(p.value) * 10}`).join(" ")} />
                    </svg>
                )}
                {points.map((p, i) => {
                    const top = Math.min(y(p.value), base);
                    const negative = p.value < 0;
                    return (
                        <div key={i} title={`${p.label}: ${formatValue(p.value, unit)}`} style={{ display: "flex", position: "absolute", left: `${(i / n) * 100}%`, width: `${100 / n}%`, top: 0, bottom: 0 }}>
                            {kind === "bar" ? (
                                <div style={{ display: "flex", position: "absolute", left: "20%", width: "60%", top: `${top}%`, height: `${Math.abs(y(p.value) - base)}%`, background: colors.mark, borderRadius: negative ? "0 0 4px 4px" : "4px 4px 0 0" }} />
                            ) : (
                                <div style={{ display: "flex", position: "absolute", left: "50%", top: `${y(p.value)}%`, width: 8, height: 8, marginLeft: -4, marginTop: -4, borderRadius: 4, background: colors.mark, border: `1px solid ${colors.surface}` }} />
                            )}
                            {labelled(i) && (
                                <div style={{ display: "flex", justifyContent: "center", position: "absolute", left: "-50%", width: "200%", top: `${y(p.value)}%`, marginTop: negative && kind === "bar" ? 4 : -fontSize * 1.8, color: colors.text, fontSize, whiteSpace: "nowrap" }}>
                                    {formatValue(p.value, unit)}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
            <div style={{ display: "flex", position: "relative", width: "100%", height: axis }}>
                {points.map((p, i) =>
                    i % everyLabel === 0 ? (
                        <div key={i} style={{ display: "flex", justifyContent: "center", position: "absolute", left: `${x(i) - (50 * everyLabel) / n}%`, width: `${(100 * everyLabel) / n}%`, top: fontSize * 0.8, textAlign: "center", overflow: "hidden" }}>
                            {p.label}
                        </div>
                    ) : null,
                )}
            </div>
        </div>
    );
}
