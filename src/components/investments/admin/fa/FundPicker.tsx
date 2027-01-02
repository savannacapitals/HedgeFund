import Link from "next/link";
import { listFunds } from "@/lib/investments/services/reportService";

/** Only shown when more than one fund exists. */
export default function FundPicker({ funds, current, base }: { funds: Record<string, any>[]; current: string; base: string }) {
    if (funds.length < 2) return null;
    return (
        <nav aria-label="Fund" className="flex flex-wrap gap-2 text-xs">
            {funds.map((f) => <Link key={f.id} href={`${base}?fund=${f.id}`} className={`rounded border px-3 py-1 ${f.id === current ? "border-terminal-gold text-terminal-gold" : "border-terminal-border text-terminal-muted hover:text-terminal-text"}`}>{f.name}</Link>)}
        </nav>
    );
}

/** Silent when every fund is recording real data. Warns only for a fund that is not operational yet. */
export async function FundModeNote() {
    const { data } = await listFunds();
    const not = (data || []).filter((f: any) => f.recording_mode !== "operational");
    if (not.length === 0) return null;
    return <p className="rounded border border-terminal-gold/40 bg-terminal-gold/5 px-3 py-2 text-[11px] text-terminal-muted"><span className="font-semibold text-terminal-gold">Not operational yet. </span>{not.map((f: any) => f.name).join(", ")} {not.length === 1 ? "is" : "are"} not recording real data, so what you record there is rehearsal data and investors will not see it. Switch it to operational recording under Funds &amp; FX.</p>;
}
