import Link from "next/link";
import ChartPlot from "@/components/markets/ChartPlot";
import { formatDay, formatValue, type Chart } from "@/lib/markets/model";

const COLORS = {
    mark: "rgb(var(--t-gold))",
    text: "rgb(var(--t-text))",
    muted: "rgb(var(--t-muted))",
    grid: "rgb(var(--t-border))",
    surface: "rgb(var(--t-surface))",
};

export function SourceLine({ name, url }: { name: string; url: string | null }) {
    return (
        <span>
            Source:{" "}
            {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{name}</a> : name}
        </span>
    );
}

export default function ChartCard({ chart, heading: Heading = "h2" }: { chart: Chart; heading?: "h1" | "h2" }) {
    return (
        <figure className="m-0 rounded-3xl border border-terminal-border bg-terminal-surface p-5 sm:p-8">
            <Heading className="text-xl font-semibold tracking-[-0.02em] text-terminal-text sm:text-2xl">{chart.title}</Heading>
            <p className="mt-3 max-w-3xl text-[15px] leading-7 text-terminal-muted">{chart.takeaway}</p>
            <div className="mt-6" role="img" aria-label={`${chart.title}. The figures are listed in the table below.`}>
                <ChartPlot chart={chart} colors={COLORS} width="100%" height={300} />
            </div>
            <details className="mt-4 text-sm text-terminal-muted">
                <summary className="cursor-pointer">Show the figures</summary>
                <table className="mt-3 w-full max-w-sm text-left">
                    <tbody>
                        {chart.points.map((p, i) => (
                            <tr key={i} className="border-b border-terminal-border">
                                <th scope="row" className="py-1.5 font-normal">{p.label}</th>
                                <td className="py-1.5 text-right tabular-nums text-terminal-text">{formatValue(p.value, chart.unit)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </details>
            <figcaption className="mt-5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-terminal-muted">
                <span><SourceLine name={chart.source_name} url={chart.source_url} />{chart.published_at ? ` · Published ${formatDay(chart.published_at)}` : ""}</span>
                <span className="flex gap-4">
                    <Link href={`/markets/chart/${chart.id}`} className="underline underline-offset-2">Link to this chart</Link>
                    <a href={`/markets/chart/${chart.id}/image`} className="underline underline-offset-2">Download image</a>
                </span>
            </figcaption>
        </figure>
    );
}
