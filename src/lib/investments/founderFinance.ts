/**
 * Pure (unit-tested). Turns recorded rows into the founder's finance summary.
 * Money arrives and leaves as decimal strings and is added as whole units of 0.0001, never as floating point.
 * Currencies are never mixed. Months are Nairobi months (UTC+3, no daylight saving).
 */
export interface OrderRow { total_amount: string; currency: string | null; kind: string | null; updated_at: string }
export interface FeeRow { management_fee: string; performance_fee: string; currency: string; valuation_date: string }
export interface NavRow { fund_id: string; valuation_date: string; functional_currency: string; nav: string; nav_per_unit: string | null }

export interface Totals { currency: string; thisMonth: string; lastMonth: string; last12: string; series: string[] }
export interface SalesSummary extends Totals { lines: { label: string; thisMonth: string; last12: string }[] }
export interface FundSummary { name: string; currency: string; nav: string; navPerUnit: string | null; date: string; history: { date: string; navPerUnit: string }[] }

const SCALE = 10000n;

export function toMinor(value: string): bigint {
    const m = /^(-)?(\d+)(?:\.(\d{1,4}))?$/.exec(value.trim());
    if (!m) throw new Error(`Not a decimal amount: ${value}`);
    const n = BigInt(m[2]) * SCALE + BigInt((m[3] || "").padEnd(4, "0"));
    return m[1] ? -n : n;
}

/** Two decimal places, rounded half away from zero. */
export function fromMinor(value: bigint): string {
    const abs = value < 0n ? -value : value;
    const cents = (abs + 50n) / 100n;
    return `${value < 0n && cents > 0n ? "-" : ""}${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`;
}

export const nairobiMonth = (iso: string) => new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 7);

/** The twelve months ending with the current one, oldest first, as YYYY-MM. */
export function lastTwelveMonths(now: Date): string[] {
    const [y, m] = nairobiMonth(now.toISOString()).split("-").map(Number);
    return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(y, m - 12 + i, 1)).toISOString().slice(0, 7));
}

function totals(entries: { currency: string; month: string; amount: bigint }[], months: string[]): Totals[] {
    const by = new Map<string, bigint[]>();
    for (const e of entries) {
        const i = months.indexOf(e.month);
        if (i < 0) continue;
        const series = by.get(e.currency) ?? months.map(() => 0n);
        series[i] += e.amount;
        by.set(e.currency, series);
    }
    return [...by.entries()]
        .sort(([a], [b]) => (a === "KES" ? -1 : b === "KES" ? 1 : a.localeCompare(b)))
        .map(([currency, s]) => ({
            currency,
            thisMonth: fromMinor(s[11]),
            lastMonth: fromMinor(s[10]),
            last12: fromMinor(s.reduce((a, b) => a + b, 0n)),
            series: s.map(fromMinor),
        }));
}

const LINES: Record<string, string> = {
    course: "Academy courses",
    community: "Community",
    tutoring: "Private tutoring",
    ai_membership: "AI membership",
    ai_assistance: "AI assistance",
};

export function salesSummary(orders: OrderRow[], months: string[]): SalesSummary[] {
    const entries = orders.map((o) => ({
        currency: (o.currency || "USD").toUpperCase(),
        month: nairobiMonth(o.updated_at),
        amount: toMinor(o.total_amount),
        label: LINES[o.kind || "course"] || "Other",
    }));
    return totals(entries, months).map((t) => {
        const own = entries.filter((e) => e.currency === t.currency);
        const lines = totals(own.map((e) => ({ ...e, currency: e.label })), months)
            .map((l) => ({ label: l.currency, thisMonth: l.thisMonth, last12: l.last12 }))
            .sort((a, b) => (toMinor(b.last12) > toMinor(a.last12) ? 1 : toMinor(b.last12) < toMinor(a.last12) ? -1 : a.label.localeCompare(b.label)));
        return { ...t, lines };
    });
}

export function feeSummary(fees: FeeRow[], months: string[]): Totals[] {
    return totals(
        fees.map((f) => ({ currency: f.currency, month: f.valuation_date.slice(0, 7), amount: toMinor(f.management_fee) + toMinor(f.performance_fee) })),
        months,
    );
}

/** Latest published value per fund, with its unit prices over the period. `navs` may be in any order. */
export function fundSummary(navs: NavRow[], names: Map<string, string>, months: string[]): FundSummary[] {
    const by = new Map<string, NavRow[]>();
    for (const n of navs) by.set(n.fund_id, [...(by.get(n.fund_id) ?? []), n]);
    return [...by.entries()]
        .map(([id, rows]) => {
            rows.sort((a, b) => a.valuation_date.localeCompare(b.valuation_date));
            const latest = rows[rows.length - 1];
            return {
                name: names.get(id) || "Fund",
                currency: latest.functional_currency,
                nav: fromMinor(toMinor(latest.nav)),
                navPerUnit: latest.nav_per_unit,
                date: latest.valuation_date,
                history: rows
                    .filter((r) => r.nav_per_unit !== null && r.valuation_date.slice(0, 7) >= months[0])
                    .map((r) => ({ date: r.valuation_date, navPerUnit: r.nav_per_unit as string })),
            };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
}
