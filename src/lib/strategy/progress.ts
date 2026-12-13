import type { MetricDef } from "./catalogue";

export type KpiState = "met" | "on_track" | "behind" | "unknown";

/** Allow a little slack against the straight-line pace so one slow day does not turn a KPI red. */
const PACE_SLACK = 0.85;

/**
 * Where a KPI stands.
 *  - higher is better: "met" once the target is reached; otherwise on track if the pace so far
 *    (for monthly totals) or the reading itself (for levels) is close enough, else behind.
 *  - lower is better: the target is a ceiling. At or under it is on track, over it is behind.
 */
export function kpiState(metric: Pick<MetricDef, "direction" | "kind">, actual: number | null, target: number, elapsed: number): KpiState {
    if (actual === null || !Number.isFinite(actual)) return "unknown";
    if (metric.direction === "lower") return actual <= target ? "on_track" : "behind";
    if (actual >= target) return "met";
    const frac = Math.min(1, Math.max(0, elapsed));
    const needed = metric.kind === "cumulative" ? target * frac * PACE_SLACK : target * PACE_SLACK * Math.max(frac, 0.5);
    return actual >= needed ? "on_track" : "behind";
}

/** Share of the month that has gone, 0 to 1 */
export function monthElapsed(dayOfMonth: number, daysInMonth: number) {
    return Math.min(1, Math.max(0, dayOfMonth / Math.max(1, daysInMonth)));
}
