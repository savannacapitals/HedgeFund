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

/** Says plainly whether what is recorded here is simulated or real, per fund. */
export async function SimulatedNote() {
    const { data } = await listFunds();
    const live = (data || []).filter((f: any) => f.recording_mode === "operational");
    if (live.length === 0) {
        return <p className="rounded border border-terminal-gold/40 bg-terminal-gold/5 px-3 py-2 text-[11px] text-terminal-muted"><span className="font-semibold text-terminal-gold">Simulated. </span>Everything recorded here is marked simulated and is never shown to investors until operational recording is started for a fund.</p>;
    }
    const others = (data || []).length > live.length;
    return <p className="rounded border border-terminal-emerald/40 bg-terminal-emerald/5 px-3 py-2 text-[11px] text-terminal-muted"><span className="font-semibold text-terminal-emerald">Real records. </span>Operational recording is on for {live.map((f: any) => f.name).join(", ")}. What you record for it is real and can reach verified investors once approved and published.{others ? " Other funds stay simulated." : ""}</p>;
}
