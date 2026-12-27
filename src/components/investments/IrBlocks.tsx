import type { Block } from "@/lib/investments/ir/types";

/** Renders an investor-relations document body. `print` uses the white A4 styling for PDFs; otherwise the site theme. */
export default function IrBlocks({ blocks, print = false }: { blocks: Block[]; print?: boolean }) {
    const c = print
        ? { h2: "ir-h2", h3: "ir-h3", p: "ir-p", li: "ir-li", callout: "ir-callout", th: "ir-th", td: "ir-td", table: "ir-table", stat: "ir-stat", src: "ir-src" }
        : {
              h2: "mt-10 text-xl font-medium tracking-[-0.01em] text-terminal-text",
              h3: "mt-6 text-base font-medium text-terminal-text",
              p: "mt-4 text-sm leading-7 text-terminal-muted",
              li: "text-sm leading-7 text-terminal-muted",
              callout: "mt-6 border-l-2 border-terminal-gold bg-terminal-surface p-4 text-sm leading-6 text-terminal-muted",
              th: "border-b border-terminal-border px-3 py-2 text-left text-xs font-semibold text-terminal-text",
              td: "border-b border-terminal-border px-3 py-2 align-top text-sm leading-6 text-terminal-muted",
              table: "w-full border-collapse",
              stat: "",
              src: "mt-3 list-disc space-y-1 pl-5 text-xs leading-6 text-terminal-muted",
          };
    return (
        <div>
            {blocks.map((b, i) => {
                switch (b.t) {
                    case "h2": return <h2 key={i} className={c.h2}>{b.text}</h2>;
                    case "h3": return <h3 key={i} className={c.h3}>{b.text}</h3>;
                    case "p": return <p key={i} className={c.p}>{b.text}</p>;
                    case "ul": return <ul key={i} className="mt-4 list-disc space-y-2 pl-5">{b.items.map((t) => <li key={t} className={c.li}>{t}</li>)}</ul>;
                    case "ol": return <ol key={i} className="mt-4 list-decimal space-y-2 pl-5">{b.items.map((t) => <li key={t} className={c.li}>{t}</li>)}</ol>;
                    case "callout": return <p key={i} role="note" className={c.callout}>{b.text}</p>;
                    case "stats":
                        return (
                            <dl key={i} className={print ? "ir-stats" : "mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"}>
                                {b.items.map((s) => (
                                    <div key={s.label} className={print ? c.stat : "rounded-md border border-terminal-border bg-terminal-surface p-4"}>
                                        <dt className={print ? "ir-stat-v" : "text-2xl font-medium tracking-[-0.02em] text-terminal-gold"}>{s.value}</dt>
                                        <dd className={print ? "ir-stat-l" : "mt-2 text-xs leading-5 text-terminal-muted"}>{s.label}</dd>
                                    </div>
                                ))}
                            </dl>
                        );
                    case "table": {
                        const hasHead = b.head.some(Boolean);
                        return (
                            <div key={i} className={print ? "" : "mt-6 overflow-x-auto"}>
                                <table className={c.table}>
                                    {hasHead && <thead><tr>{b.head.map((h, j) => <th key={j} scope="col" className={c.th}>{h}</th>)}</tr></thead>}
                                    <tbody>
                                        {b.rows.map((r, j) => (
                                            <tr key={j}>{r.map((cell, k) => (k === 0 && !hasHead
                                                ? <th key={k} scope="row" className={c.th}>{cell}</th>
                                                : <td key={k} className={c.td}>{cell}</td>))}</tr>
                                        ))}
                                    </tbody>
                                </table>
                                {b.note && <p className={c.p}>{b.note}</p>}
                            </div>
                        );
                    }
                    case "sources":
                        return (
                            <div key={i}>
                                <h2 className={c.h2}>Sources</h2>
                                <ul className={c.src}>
                                    {b.items.map((s) => <li key={s.url}><a href={s.url} rel="noopener noreferrer" className={print ? "" : "underline hover:text-terminal-text"}>{s.title}</a></li>)}
                                </ul>
                            </div>
                        );
                }
            })}
        </div>
    );
}
