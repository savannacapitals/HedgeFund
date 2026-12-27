import { type ReactNode } from "react";

export interface Col<T> { h: string; render: (row: T) => ReactNode; align?: "right"; wide?: boolean }

/** Server-safe table. Numbers are shown from the database's text values, never converted through floats. */
export default function Table<T>({ cols, rows, empty = "Nothing here yet.", keyOf }: { cols: Col<T>[]; rows: T[]; empty?: string; keyOf: (r: T) => string }) {
    if (!rows.length) return <p className="text-xs text-terminal-muted">{empty}</p>;
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-xs">
                <thead>
                    <tr>{cols.map((c) => <th key={c.h} scope="col" className={`border-b border-terminal-border px-3 py-2.5 text-xs font-medium text-terminal-muted ${c.align === "right" ? "text-right" : "text-left"}`}>{c.h}</th>)}</tr>
                </thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={keyOf(r)} className="border-b border-terminal-border/50 align-top transition-colors hover:bg-terminal-bg/40">
                            {cols.map((c) => <td key={c.h} className={`px-3 py-2.5 text-terminal-text ${c.align === "right" ? "text-right font-mono tabular-nums" : ""}`}>{c.render(r)}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
