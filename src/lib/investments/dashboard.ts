/**
 * Pure (no server imports, unit-tested). Calculations for the admin fund dashboard.
 * Money, units and prices are decimal STRINGS and are summed and compared with BigInt, never with floating point.
 * Numbers are used only for pixel positions in charts. Nothing here invents data: empty input gives empty output.
 */

/** "1234.5678" -> 12345678n at the given scale (extra decimals are truncated, not rounded). null when not a plain decimal. */
export function toScaled(value: string | number | null | undefined, scale: number): bigint | null {
    if (value === null || value === undefined) return null;
    const s = String(value).trim();
    const m = /^(-?)(\d+)(?:\.(\d*))?$/.exec(s);
    if (!m) return null;
    const frac = (m[3] ?? "").padEnd(scale, "0").slice(0, scale);
    const n = BigInt(m[2] + frac);
    return m[1] === "-" ? -n : n;
}

export function fromScaled(n: bigint, scale: number): string {
    const neg = n < 0n;
    const digits = (neg ? -n : n).toString().padStart(scale + 1, "0");
    const whole = digits.slice(0, digits.length - scale);
    const frac = scale ? digits.slice(digits.length - scale) : "";
    return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

/** Exact sum of decimal strings; unparseable entries are skipped and counted. */
export function sumDecimals(values: (string | null | undefined)[], scale = 4): { total: string; skipped: number } {
    let t = 0n, skipped = 0;
    for (const v of values) { const n = toScaled(v, scale); if (n === null) skipped++; else t += n; }
    return { total: fromScaled(t, scale), skipped };
}

/** Percent change from prev to curr as a 2-decimal string ("1.25"), truncated toward zero. null if prev is not positive. */
export function percentChange(prev: string | null | undefined, curr: string | null | undefined): string | null {
    const p = toScaled(prev, 8), c = toScaled(curr, 8);
    if (p === null || c === null || p <= 0n) return null;
    const bp = ((c - p) * 10000n) / p;          // basis points, BigInt division truncates toward zero
    return fromScaled(bp, 2);
}

/** part / total as a percentage with one decimal ("12.3"), truncated. null when total is not positive. */
export function sharePercent(part: string | null | undefined, total: string | null | undefined, scale = 4): string | null {
    const a = toScaled(part, scale), b = toScaled(total, scale);
    if (a === null || b === null || b <= 0n) return null;
    return fromScaled((a * 1000n) / b, 1);
}

export interface CurrencyTotal { currency: string; total: string; count: number }
/** Sums per currency. Different currencies are never added together. */
export function sumByCurrency(rows: { currency?: string | null; amount?: string | null }[], scale = 2): CurrencyTotal[] {
    const m = new Map<string, { t: bigint; c: number }>();
    for (const r of rows) {
        const cur = (r.currency || "").toUpperCase(); const n = toScaled(r.amount, scale);
        if (!cur || n === null) continue;
        const e = m.get(cur) || { t: 0n, c: 0 }; e.t += n; e.c++; m.set(cur, e);
    }
    return [...m.entries()].map(([currency, e]) => ({ currency, total: fromScaled(e.t, scale), count: e.c })).sort((a, b) => a.currency.localeCompare(b.currency));
}

export interface NavPoint { date: string; nav: string; navPerUnit: string | null; units: string }
export function navPoints(rows: { valuation_date?: any; nav?: any; nav_per_unit?: any; units_outstanding?: any }[]): NavPoint[] {
    return rows.filter((r) => r.valuation_date && toScaled(r.nav, 4) !== null)
        .map((r) => ({ date: r.valuation_date, nav: String(r.nav), navPerUnit: r.nav_per_unit == null ? null : String(r.nav_per_unit), units: String(r.units_outstanding ?? "0") }))
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Which records a fund shows: the real ones once the fund is operational. A fund that has not been switched to
 * operational recording yet (a newly created one) still shows its own rehearsal records, so nothing it holds is hidden.
 */
export function chooseMode(recordingMode: string | null | undefined): "simulated" | "operational" {
    return recordingMode === "operational" ? "operational" : "simulated";
}

export interface AllocationSlice { type: string; value: string; percent: string | null; count: number }
export function allocationByType(lines: { instrument_id: string; value_functional?: string | null }[], types: Record<string, string>): AllocationSlice[] {
    const m = new Map<string, { t: bigint; c: number }>();
    for (const l of lines) {
        const n = toScaled(l.value_functional, 4); if (n === null) continue;
        const type = types[l.instrument_id] || "other"; const e = m.get(type) || { t: 0n, c: 0 }; e.t += n; e.c++; m.set(type, e);
    }
    const total = fromScaled([...m.values()].reduce((a, e) => a + e.t, 0n), 4);
    return [...m.entries()].sort((a, b) => (b[1].t > a[1].t ? 1 : b[1].t < a[1].t ? -1 : 0))
        .map(([type, e]) => ({ type, value: fromScaled(e.t, 4), percent: sharePercent(fromScaled(e.t, 4), total), count: e.c }));
}

/** Units per investor from register entries (exact), counting investors whose total is positive. */
export function holdersCount(entries: { investor_profile_id?: any; units?: any }[]): number {
    const m = new Map<string, bigint>();
    for (const e of entries) { const n = toScaled(e.units, 6); if (n === null) continue; m.set(e.investor_profile_id, (m.get(e.investor_profile_id) || 0n) + n); }
    return [...m.values()].filter((v) => v > 0n).length;
}

export interface Attention { key: string; label: string; count: number; href: string; tone: "warn" | "bad" }
/** Things waiting on a person. Only items with a count above zero are returned; unknown (null) counts are left out, not shown as zero. */
export function attentionItems(c: Record<string, number | null>): Attention[] {
    const spec: [string, string, string, "warn" | "bad"][] = [
        ["commitments", "Commitments awaiting approval", "/admin/investments/capital", "warn"],
        ["calls", "Capital calls awaiting approval", "/admin/investments/capital", "warn"],
        ["receipts", "Receipts awaiting confirmation", "/admin/investments/capital", "warn"],
        ["subscriptions", "Subscriptions awaiting approval or issue", "/admin/investments/capital", "warn"],
        ["journals", "Draft journals", "/admin/investments/accounting", "warn"],
        ["batches", "Valuation batches in progress", "/admin/investments/valuation", "warn"],
        ["navDrafts", "NAV drafts to publish", "/admin/investments/valuation", "warn"],
        ["verifications", "Verifications in review", "/admin/investments/investors?view=profiles&status=in_review", "warn"],
        ["documents", "Investor documents awaiting review", "/admin/investments/investors?view=profiles", "warn"],
        ["followUps", "Enquiry follow-ups due", "/admin/investments/investors?view=enquiries&quick=due", "bad"],
        ["complianceOverdue", "Compliance tasks overdue", "/admin/investments/compliance?f=attention", "bad"],
        ["complianceSignOff", "Compliance tasks awaiting sign-off", "/admin/investments/compliance?f=submitted", "warn"],
        ["riskOverdue", "Risk reviews overdue", "/admin/investments/risk?f=attention", "bad"],
    ];
    return spec.filter(([k]) => (c[k] ?? 0) > 0).map(([key, label, href, tone]) => ({ key, label, count: c[key] as number, href, tone }));
}

/** Pixel mapping for the line chart (display only). Returns null when fewer than two points can be drawn. */
export function lineGeometry(values: (string | null)[], width: number, height: number, pad = 8): { x: number; y: number }[] | null {
    const nums = values.map((v) => (v === null ? NaN : Number(v)));
    const ok = nums.filter((n) => Number.isFinite(n));
    if (nums.length < 2 || ok.length < 2) return null;
    const min = Math.min(...ok), max = Math.max(...ok), span = max - min || 1;
    return nums.map((n, i) => ({
        x: pad + (i * (width - 2 * pad)) / (nums.length - 1),
        y: Number.isFinite(n) ? height - pad - ((n - min) * (height - 2 * pad)) / span : height / 2,
    }));
}

/** Display only: cuts a decimal string to at most `places` decimals (never rounds) and groups thousands. Unreadable input gives an em dash. */
export function truncateDecimal(value: string | null | undefined, places: number): string {
    const m = /^(-?)(\d+)(?:\.(\d*))?$/.exec(String(value ?? "").trim());
    if (!m) return "—";
    const frac = (m[3] ?? "").slice(0, places).padEnd(Math.min(places, 2), "0");
    return `${m[1]}${m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${frac ? "." + frac : ""}`;
}
