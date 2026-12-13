"use client";

import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin/client";
import { STATE_CLASS, STATE_LABEL, fmt } from "@/lib/strategy/ui";
import { DEPARTMENTS } from "@/lib/strategy/types";

export default function MyKpisPage() {
    const [kpis, setKpis] = useState<any[] | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        adminApi("/api/admin/strategy/mine").then((j) => setKpis(j.kpis)).catch((e) => setError(e.message));
    }, []);

    return (
        <div className="space-y-6">
            <div className="border-b border-terminal-border pb-6">
                <p className="text-xs text-terminal-gold mb-1">Administration · MY KPIs</p>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-terminal-text">My KPIs this month</h2>
                <p className="text-xs text-terminal-muted mt-2">Targets the administrator has given you. The figures update from the platform as the month goes on.</p>
            </div>
            {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{error}</div>}
            {kpis === null && !error && <p className="text-xs text-terminal-muted">Loading…</p>}
            {kpis?.length === 0 && <p className="text-xs text-terminal-muted">You have no KPIs for this month.</p>}
            <div className="grid gap-4 md:grid-cols-2">
                {kpis?.map((k) => (
                    <article key={k.id} className="rounded-2xl border border-terminal-border bg-terminal-surface p-5 text-xs">
                        <p className="text-terminal-muted">{DEPARTMENTS.find((d) => d.key === k.department)?.label}</p>
                        <h3 className="mt-1 text-sm font-semibold text-terminal-text">{k.label}</h3>
                        <p className="mt-3 text-2xl font-semibold tabular-nums text-terminal-text">{fmt(k.unit, k.actual)}</p>
                        <p className="mt-1 text-terminal-muted">{k.direction === "lower" ? "Stay at or under" : "Target"} {fmt(k.unit, k.target)}</p>
                        <span className={`mt-3 inline-block rounded-full border px-2 py-0.5 ${STATE_CLASS[k.state as keyof typeof STATE_CLASS]}`}>{STATE_LABEL[k.state as keyof typeof STATE_LABEL]}</span>
                        {k.note && <p className="mt-3 text-terminal-muted">{k.note}</p>}
                    </article>
                ))}
            </div>
        </div>
    );
}
