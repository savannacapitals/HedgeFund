import Link from "next/link";

/** Only shown when more than one fund exists. */
export default function FundPicker({ funds, current, base }: { funds: Record<string, any>[]; current: string; base: string }) {
    if (funds.length < 2) return null;
    return (
        <nav aria-label="Fund" className="flex flex-wrap gap-2 text-xs">
            {funds.map((f) => <Link key={f.id} href={`${base}?fund=${f.id}`} className={`rounded border px-3 py-1 ${f.id === current ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted hover:text-terminal-text"}`}>{f.name}</Link>)}
        </nav>
    );
}

export function SimulatedNote() {
    return <p className="rounded border border-terminal-gold/40 bg-terminal-gold/5 px-3 py-2 text-[11px] text-terminal-muted"><span className="font-mono uppercase tracking-wider text-terminal-gold">Simulated · </span>Everything recorded here is marked simulated and is never shown to investors until operational recording is switched on.</p>;
}
