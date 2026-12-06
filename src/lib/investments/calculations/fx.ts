import { Decimal, MoneyError, add, compare, formatDecimal, isZero, multiply, parseAmount, parseDecimal, roundTo, sub } from "./money";

/**
 * FX selection and translation. Pure functions that MIRROR the database (get_fx_rate and
 * journal_build_lines in migrations 00023/00024). The database is still the authority: the
 * ledger never accepts a rate or a translated amount from the client. These functions exist for
 * previews, reports and cross-checks, and a test compares them with the real SQL.
 *
 * Quote convention: a rate "base/quote = R" means 1 unit of BASE currency = R units of QUOTE currency
 * (USD/KES = 130 means 1 USD = 130 KES). Translating an amount of BASE into QUOTE multiplies by R.
 * Only DIRECT pairs are used. There is no inversion and no triangulation.
 */
export interface FxRateRecord {
    id: string;
    base: string;
    quote: string;
    rate: string;               // decimal string
    effectiveDate: string;      // YYYY-MM-DD
    source: string;
    rateType: "spot" | "closing" | "average" | "budget";
    version: number;
    approvalStatus: "draft" | "approved" | "rejected";
    dataStatus?: "simulated" | "operational";
}

export class FxError extends Error {
    constructor(message: string, readonly code: "ambiguous" | "invalid") { super(message); this.name = "FxError"; }
}

const dayNumber = (iso: string): number => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) throw new FxError(`Invalid date: ${iso}`, "invalid");
    const [y, m, d] = iso.split("-").map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
};

/** Returns the approved rate to use, or null when none is current enough. Throws when sources conflict. */
export function selectRate(
    rates: readonly FxRateRecord[], base: string, quote: string, date: string, rateType: FxRateRecord["rateType"],
    maxAgeDays = 0, source?: string,
): FxRateRecord | null {
    const target = dayNumber(date);
    const eligible = rates.filter((r) =>
        r.base === base && r.quote === quote && r.rateType === rateType && r.approvalStatus === "approved" &&
        dayNumber(r.effectiveDate) <= target && dayNumber(r.effectiveDate) >= target - Math.max(maxAgeDays, 0) &&
        (source === undefined || r.source === source));
    if (!eligible.length) return null;
    const latest = Math.max(...eligible.map((r) => dayNumber(r.effectiveDate)));
    const onDay = eligible.filter((r) => dayNumber(r.effectiveDate) === latest);
    if (new Set(onDay.map((r) => r.source)).size > 1) throw new FxError(`Several approved sources exist for ${base} to ${quote}. Specify the source.`, "ambiguous");
    return onDay.reduce((best, r) => (r.version > best.version ? r : best));
}

/** Functional amount = original x rate, rounded half away from zero to the functional currency's minor unit. */
export function translate(amount: string, rate: string, functionalMinorUnit: number): Decimal {
    const a = parseDecimal(amount), r = parseDecimal(rate);
    if (isZero(r) || r.units < BigInt(0)) throw new MoneyError("The rate must be positive.");
    return roundTo(multiply(a, r), functionalMinorUnit, "half_away");
}

export type FxOutcome = "gain" | "loss" | "none";
export interface Revaluation { revalued: Decimal; difference: Decimal; outcome: FxOutcome }

/**
 * Revalues a foreign-currency monetary balance at a closing rate.
 *   revalued   = foreign balance x closing rate (rounded to the minor unit)
 *   difference = revalued - carrying functional amount
 * Sign convention (documented because it is easy to get backwards):
 *   asset:     a positive difference is a GAIN (the foreign balance is worth more KES), negative is a LOSS
 *   liability: a positive difference is a LOSS (you owe more KES), negative is a GAIN
 * This is a calculation only. Phase 3 does not post revaluation journals automatically.
 */
export function revalue(foreignBalance: string, carryingFunctional: string, closingRate: string, functionalMinorUnit: number, kind: "asset" | "liability"): Revaluation {
    const revalued = translate(foreignBalance, closingRate, functionalMinorUnit);
    const difference = sub(revalued, roundTo(parseDecimal(carryingFunctional), functionalMinorUnit, "half_away"));
    const c = compare(difference, { units: BigInt(0), scale: 0 });
    const outcome: FxOutcome = c === 0 ? "none" : (c > 0) === (kind === "asset") ? "gain" : "loss";
    return { revalued, difference, outcome };
}

export interface PreviewLine { side: "debit" | "credit"; amount: string; currency: string; rate?: FxRateRecord }
export interface JournalPreview {
    lines: { side: "debit" | "credit"; original: string; currency: string; rate: string; functional: string }[];
    debits: string; credits: string; difference: string; balanced: boolean;
}

/**
 * What the server will compute for a draft: translated amounts and the balance check. A line in the
 * functional currency uses rate 1 and needs no rate record; any other currency needs an APPROVED rate for
 * exactly that pair, dated on or before the posting date and within the allowed age.
 */
export function previewJournal(
    lines: readonly PreviewLine[], functionalCurrency: string, functionalMinorUnit: number,
    postingDate: string, maxAgeDays: number, currencyMinorUnits: Record<string, number>,
): JournalPreview {
    if (lines.length < 2) throw new FxError("A journal needs at least two lines.", "invalid");
    const posting = dayNumber(postingDate);
    let debits: Decimal = { units: BigInt(0), scale: 0 }, credits: Decimal = { units: BigInt(0), scale: 0 };
    const out: JournalPreview["lines"] = [];
    for (const l of lines) {
        const minor = currencyMinorUnits[l.currency];
        if (minor === undefined) throw new FxError(`Unknown currency ${l.currency}.`, "invalid");
        const amt = parseAmount(l.amount, minor);
        let rate = "1", functional: Decimal = roundTo(amt, functionalMinorUnit, "half_away");
        if (l.currency !== functionalCurrency) {
            const r = l.rate;
            if (!r || r.approvalStatus !== "approved") throw new FxError("An approved FX rate is required.", "invalid");
            if (r.base !== l.currency || r.quote !== functionalCurrency) throw new FxError("The FX rate is for a different currency pair.", "invalid");
            if (r.rateType === "budget") throw new FxError("Budget rates cannot be used for postings.", "invalid");
            const d = dayNumber(r.effectiveDate);
            if (d > posting) throw new FxError("The FX rate is dated after the posting date.", "invalid");
            if (d < posting - maxAgeDays) throw new FxError("The FX rate is stale.", "invalid");
            rate = r.rate; functional = translate(l.amount, r.rate, functionalMinorUnit);
        }
        if (isZero(functional)) throw new FxError("The amount rounds to zero.", "invalid");
        if (l.side === "debit") debits = add(debits, functional); else credits = add(credits, functional);
        out.push({ side: l.side, original: l.amount, currency: l.currency, rate, functional: formatDecimal(functional, functionalMinorUnit) });
    }
    const diff = sub(debits, credits);
    return {
        lines: out, debits: formatDecimal(debits, functionalMinorUnit), credits: formatDecimal(credits, functionalMinorUnit),
        difference: formatDecimal(diff, functionalMinorUnit), balanced: isZero(diff),
    };
}
