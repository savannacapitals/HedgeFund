import Link from "next/link";
import { Icon, type IconName } from "./icons";

export type StatTone = "emerald" | "sky" | "amber" | "violet" | "red" | "slate";

const T: Record<StatTone, { card: string; badge: string; value: string; bar: string }> = {
    emerald: { card: "border-emerald-500/30 bg-gradient-to-br from-emerald-500/15 to-terminal-surface", badge: "bg-emerald-500/20 text-emerald-600", value: "text-terminal-emerald", bar: "bg-emerald-500" },
    sky: { card: "border-sky-500/30 bg-gradient-to-br from-sky-500/15 to-terminal-surface", badge: "bg-sky-500/20 text-sky-600", value: "text-sky-600", bar: "bg-sky-500" },
    amber: { card: "border-amber-500/35 bg-gradient-to-br from-amber-500/15 to-terminal-surface", badge: "bg-amber-500/20 text-amber-600", value: "text-terminal-gold", bar: "bg-amber-500" },
    violet: { card: "border-violet-500/30 bg-gradient-to-br from-violet-500/15 to-terminal-surface", badge: "bg-violet-500/20 text-violet-600", value: "text-violet-600", bar: "bg-violet-500" },
    red: { card: "border-red-500/35 bg-gradient-to-br from-red-500/15 to-terminal-surface", badge: "bg-red-500/20 text-red-600", value: "text-red-600", bar: "bg-red-500" },
    slate: { card: "border-terminal-border bg-terminal-surface", badge: "bg-terminal-border/60 text-terminal-muted", value: "text-terminal-text", bar: "bg-terminal-border" },
};

/** A coloured headline card. `lines` holds one formatted amount per currency, so currencies are never added together. */
export default function StatCard({ label, icon, tone, lines, sub, href, size = "md" }: {
    label: string; icon: IconName; tone: StatTone; lines: string[]; sub?: string; href?: string; size?: "md" | "lg";
}) {
    const t = T[tone];
    const body = (
        <div className={`group relative h-full overflow-hidden rounded-2xl border p-5 shadow-sm shadow-black/10 transition duration-150 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/20 ${t.card}`}>
            <span className={`absolute inset-x-0 top-0 h-1 ${t.bar}`} aria-hidden />
            <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-terminal-muted">{label}</span>
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${t.badge}`}><Icon name={icon} className="h-5 w-5" /></span>
            </div>
            <div className={`mt-4 space-y-0.5 tabular-nums ${t.value}`}>
                {lines.length === 0 ? <span className="text-2xl text-terminal-muted">None yet</span> : lines.map((l) => <span key={l} className={`block font-semibold leading-tight ${size === "lg" ? "text-3xl" : "text-2xl"}`}>{l}</span>)}
            </div>
            {sub && <p className="mt-3 text-xs leading-5 text-terminal-muted">{sub}</p>}
            {href && <span className="absolute bottom-4 right-4 text-terminal-muted opacity-0 transition group-hover:opacity-100"><Icon name="arrow" className="h-4 w-4" /></span>}
        </div>
    );
    return href ? <Link href={href} className="block h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold">{body}</Link> : body;
}
