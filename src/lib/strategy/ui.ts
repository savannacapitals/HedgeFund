import type { KpiState } from "./progress";

export const STATE_LABEL: Record<KpiState, string> = { met: "Target met", on_track: "On track", behind: "Behind", unknown: "No reading" };
export const STATE_CLASS: Record<KpiState, string> = {
    met: "text-terminal-emerald border-terminal-emerald/40",
    on_track: "text-terminal-emerald border-terminal-emerald/40",
    behind: "text-red-400 border-red-400/40",
    unknown: "text-terminal-muted border-terminal-border",
};
export const SEVERITY_LABEL = { act: "Act now", watch: "Keep an eye on", good: "Going well" } as const;
export const SEVERITY_CLASS = { act: "text-red-400", watch: "text-terminal-gold", good: "text-terminal-emerald" } as const;
export const ROLE_LABEL: Record<string, string> = { administrator: "Administrator", editor: "Editor", researcher: "Researcher", finance_operator: "Finance operator" };

export function fmt(unit: string, v: number | null | undefined) {
    if (v === null || v === undefined) return "—";
    return unit === "usd" ? `$${Math.round(v).toLocaleString("en-US")}` : String(Math.round(v * 100) / 100);
}
