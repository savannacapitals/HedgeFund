// Pure data helpers for the rates desk and charts. Safe to import from server and browser code.

export type Unit = "%" | "KES" | "";
export interface Point { label: string; value: number }
export interface Indicator {
    id: string; label: string; value: number; unit: Unit; as_of: string;
    previous_value: number | null; previous_as_of: string | null;
    source_name: string; source_url: string | null; comment: string | null; position: number;
}
export interface Chart {
    id: string; title: string; takeaway: string; kind: "bar" | "line"; unit: Unit; points: Point[];
    source_name: string; source_url: string | null; published: boolean; published_at: string | null;
}

const num = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 4 });

export function formatValue(value: number, unit: Unit) {
    if (unit === "%") return `${num.format(value)}%`;
    return unit === "KES" ? `KES ${num.format(value)}` : num.format(value);
}

export function formatDay(day: string | null) {
    if (!day) return "";
    return new Date(`${day.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "Up 0.25 points from 1 Dec 2026". Empty when there is no earlier reading. */
export function changeText(i: Pick<Indicator, "value" | "unit" | "previous_value" | "previous_as_of">) {
    if (i.previous_value === null || !i.previous_as_of) return "";
    const diff = Math.round((i.value - i.previous_value) * 10000) / 10000;
    const since = formatDay(i.previous_as_of);
    if (diff === 0) return `Unchanged since ${since}`;
    const size = i.unit === "%" ? `${num.format(Math.abs(diff))} points` : formatValue(Math.abs(diff), i.unit);
    return `${diff > 0 ? "Up" : "Down"} ${size} from ${since}`;
}

/** A plain number such as 12.5, -0.3 or 1,250. Anything else (including blanks) is null. */
export function parseNumber(raw: unknown): number | null {
    const s = String(raw ?? "").trim().replace(/%$/, "").trim();
    if (!/^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(s)) return null;
    const n = Number(s.replace(/,/g, ""));
    return Number.isFinite(n) && Math.abs(n) < 1e12 ? n : null;
}

/** One "label, value" pair per line. The value is whatever follows the first comma. */
export function parsePoints(text: string): { points: Point[]; error: string | null } {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const points: Point[] = [];
    for (const line of lines) {
        const at = line.indexOf(",");
        const label = line.slice(0, at).trim();
        const value = at < 0 ? null : parseNumber(line.slice(at + 1));
        if (at < 0 || !label || label.length > 20 || value === null) {
            return { points: [], error: `Check this line: "${line.slice(0, 40)}". Write it as label, value (label up to 20 characters).` };
        }
        points.push({ label, value });
    }
    if (points.length < 2 || points.length > 24) return { points: [], error: "A chart needs between 2 and 24 lines." };
    return { points, error: null };
}

/** Vertical range for a chart. Bars are measured from zero; a line may zoom in on its own range. */
export function domain(points: Point[], kind: "bar" | "line") {
    const values = points.map((p) => p.value);
    let min = Math.min(...values, ...(kind === "bar" ? [0] : []));
    let max = Math.max(...values, ...(kind === "bar" ? [0] : []));
    if (min === max) { min -= 1; max += 1; }
    const pad = (max - min) * 0.12;
    return { min: kind === "bar" && min === 0 ? 0 : min - pad, max: kind === "bar" && max === 0 ? 0 : max + pad };
}
