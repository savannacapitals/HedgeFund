"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi, btnCls, primaryBtnCls, shortDate } from "@/lib/admin/client";

// A leading =, +, - or @ would be run as a formula by a spreadsheet, so it is made plain text.
function cell(value: string) {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
}

export default function SubscribersPage() {
    const [rows, setRows] = useState<any[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        try {
            const j = await adminApi("/api/admin/subscribers");
            setRows(j.subscribers);
            setError(null);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    async function remove(id: string, email: string) {
        if (!window.confirm(`Remove ${email} from the list?`)) return;
        try {
            await adminApi("/api/admin/subscribers", { id, action: "remove" });
            await load();
        } catch (e: any) {
            setError(e.message);
        }
    }

    function download() {
        const lines = ["email,signed_up_utc,page", ...rows.map((r) => [r.email, r.created_at, r.page || ""].map(cell).join(","))];
        const url = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = "savanna-subscribers.csv";
        a.click();
        URL.revokeObjectURL(url);
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-terminal-border pb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-terminal-text">Subscribers</h2>
                    <p className="text-xs text-terminal-muted mt-2">People who signed up for research by email. {loading ? "" : `${rows.length} on the list.`}</p>
                </div>
                <button className={primaryBtnCls} onClick={download} disabled={!rows.length}>Download CSV</button>
            </div>
            {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{error}</div>}
            {loading ? <p className="text-xs text-terminal-muted">Loading…</p> : rows.length === 0 ? (
                <p className="text-xs text-terminal-muted">No signups yet.</p>
            ) : (
                <ul className="divide-y divide-terminal-border rounded-2xl border border-terminal-border bg-terminal-surface text-xs">
                    {rows.map((r) => (
                        <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                            <span className="min-w-0">
                                <span className="block break-all font-semibold text-terminal-text">{r.email}</span>
                                <span className="text-terminal-muted">{shortDate(r.created_at)}{r.page ? ` · from ${r.page}` : ""}</span>
                            </span>
                            <button className={btnCls} onClick={() => remove(r.id, r.email)}>Remove</button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
