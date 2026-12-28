/**
 * Pure (unit-tested), safe for server and browser. The company's own books: what may be recorded, and the totals.
 * A month with no costs recorded has no surplus: it is unknown, not equal to income.
 */
import { fromMinor, toMinor, type Totals } from "./founderFinance";

export const CATEGORIES = {
    out: ["Salaries", "Rent and utilities", "Software and hosting", "Marketing", "Professional and regulatory fees", "Taxes", "Travel", "Bank and payment charges", "Other costs"],
    in: ["Investment fees received", "Consulting and services", "Interest", "Other income"],
} as const;
export const UNITS = { general: "Rest of Savanna", investment: "Investment wing" } as const;
export const KINDS = { cash: "Cash held", owed_to_us: "Owed to Savanna", we_owe: "Savanna owes" } as const;
export const CURRENCIES = ["KES", "USD"] as const;

export interface EntryRow { entry_date: string; direction: "in" | "out"; category: string; unit: "general" | "investment"; amount: string; currency: string }
export interface BalanceRow { as_of: string; kind: keyof typeof KINDS; unit: "general" | "investment"; amount: string; currency: string }

/** Either a value or the reason it was refused. (This project compiles without strict mode, so no tagged union.) */
export interface Parsed<T> { value: T | null; error: string | null }
const no = <T>(error: string): Parsed<T> => ({ value: null, error });
const yes = <T>(value: T): Parsed<T> => ({ value, error: null });

type Common = { date: string; unit: "general" | "investment"; amount: string; currency: "KES" | "USD"; note: string | null };

function common(b: Record<string, unknown>, today: string, zeroAllowed: boolean): Parsed<Common> {
    const date = String(b.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date || date < "2000-01-01") return no("Enter a valid date.");
    if (date > today) return no("The date cannot be in the future.");
    const unit = b.unit === "investment" || b.unit === "general" ? b.unit : null;
    if (!unit) return no("Choose the investment wing or the rest of Savanna.");
    const currency = b.currency === "KES" || b.currency === "USD" ? b.currency : null;
    if (!currency) return no("Choose KES or USD.");
    const amount = String(b.amount ?? "").replace(/,/g, "").trim();
    if (!/^\d{1,11}(\.\d{1,2})?$/.test(amount) || (!zeroAllowed && toMinor(amount) === 0n)) return no("Enter the amount as a number, with at most two decimal places.");
    const note = String(b.note ?? "").trim();
    if (note.length > 300) return no("Keep the note under 300 characters.");
    return yes({ date, unit, amount, currency, note: note || null });
}

export function parseEntry(b: Record<string, unknown>, today: string): Parsed<Common & { direction: "in" | "out"; category: string }> {
    const direction = b.direction === "in" || b.direction === "out" ? b.direction : null;
    if (!direction) return no("Choose money in or money out.");
    const category = String(b.category ?? "");
    if (!(CATEGORIES[direction] as readonly string[]).includes(category)) return no("Choose a category.");
    const c = common(b, today, false);
    return c.value ? yes({ ...c.value, direction, category }) : no(c.error);
}

export function parseBalance(b: Record<string, unknown>, today: string): Parsed<Common & { kind: keyof typeof KINDS }> {
    const kind = b.kind === "cash" || b.kind === "owed_to_us" || b.kind === "we_owe" ? b.kind : null;
    if (!kind) return no("Choose what the balance is.");
    const c = common(b, today, true);
    return c.value ? yes({ ...c.value, kind }) : no(c.error);
}

export interface Money {
    currency: string;
    otherIn: { thisMonth: string; lastMonth: string };
    out: { thisMonth: string | null; lastMonth: string | null; last12: string | null };
    surplus: { thisMonth: string | null; lastMonth: string | null };
    /** How many of the twelve months have any cost recorded. */
    monthsRecorded: number;
    costs: { label: string; last12: string }[];
}
export interface Position { currency: string; kind: keyof typeof KINDS; amount: string; date: string }

/** `sales` is null when the website orders could not be read; surplus is then unknown. */
export function moneySummary(entries: EntryRow[], sales: Totals[] | null, months: string[]): Money[] {
    const inRange = entries.map((e) => ({ ...e, i: months.indexOf(e.entry_date.slice(0, 7)), minor: toMinor(e.amount) })).filter((e) => e.i >= 0);
    const currencies = [...new Set([...inRange.map((e) => e.currency), ...(sales ?? []).map((s) => s.currency)])]
        .sort((a, b) => (a === "KES" ? -1 : b === "KES" ? 1 : a.localeCompare(b)));
    return currencies.map((currency) => {
        const own = inRange.filter((e) => e.currency === currency);
        const month = (direction: "in" | "out", i: number) => own.filter((e) => e.direction === direction && e.i === i);
        const sum = (rows: { minor: bigint }[]) => rows.reduce((a, e) => a + e.minor, 0n);
        const sale = sales?.find((s) => s.currency === currency);
        const costs = own.filter((e) => e.direction === "out");
        const out = (i: number) => (month("out", i).length ? fromMinor(sum(month("out", i))) : null);
        const surplus = (i: number) =>
            sales === null || !month("out", i).length ? null : fromMinor((sale ? toMinor(sale.series[i]) : 0n) + sum(month("in", i)) - sum(month("out", i)));
        return {
            currency,
            otherIn: { thisMonth: fromMinor(sum(month("in", 11))), lastMonth: fromMinor(sum(month("in", 10))) },
            out: { thisMonth: out(11), lastMonth: out(10), last12: costs.length ? fromMinor(sum(costs)) : null },
            surplus: { thisMonth: surplus(11), lastMonth: surplus(10) },
            monthsRecorded: new Set(costs.map((e) => e.i)).size,
            costs: [...new Set(costs.map((e) => e.category))]
                .map((label) => ({ label, minor: sum(costs.filter((e) => e.category === label)) }))
                .sort((a, b) => (b.minor > a.minor ? 1 : b.minor < a.minor ? -1 : a.label.localeCompare(b.label)))
                .map((c) => ({ label: c.label, last12: fromMinor(c.minor) })),
        };
    });
}

/**
 * The latest recorded balance of each kind, for each part of the company, added together per currency.
 * The date shown is the oldest of those used, so a stale figure cannot pass as current.
 */
export function positionSummary(balances: BalanceRow[]): Position[] {
    const latest = new Map<string, BalanceRow>();
    for (const b of balances) {
        const key = `${b.currency}|${b.kind}|${b.unit}`;
        const seen = latest.get(key);
        if (!seen || b.as_of > seen.as_of) latest.set(key, b);
    }
    const by = new Map<string, { currency: string; kind: BalanceRow["kind"]; minor: bigint; date: string }>();
    for (const b of latest.values()) {
        const key = `${b.currency}|${b.kind}`;
        const t = by.get(key);
        by.set(key, { currency: b.currency, kind: b.kind, minor: (t?.minor ?? 0n) + toMinor(b.amount), date: !t || b.as_of < t.date ? b.as_of : t.date });
    }
    const order = Object.keys(KINDS);
    return [...by.values()]
        .sort((a, b) => (a.currency === b.currency ? order.indexOf(a.kind) - order.indexOf(b.kind) : a.currency === "KES" ? -1 : b.currency === "KES" ? 1 : a.currency.localeCompare(b.currency)))
        .map((t) => ({ currency: t.currency, kind: t.kind, amount: fromMinor(t.minor), date: t.date }));
}

export const nairobiToday = (now = new Date()) => new Date(now.getTime() + 3 * 3600_000).toISOString().slice(0, 10);