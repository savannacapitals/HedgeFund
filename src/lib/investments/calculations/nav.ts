import { Decimal, MoneyError, add, divideTruncated, isPositive, isZero, multiply, parseAmount, parseDecimal, roundTo, sub } from "./money";

/**
 * NAV and valuation arithmetic. Pure functions that MIRROR migration 00026/00027. The database computes the
 * authoritative values; these exist for previews, reports and cross-checks, and the same vectors are asserted
 * against PostgreSQL in scripts/db-tests/phase4.mjs.
 *
 *   NAV = (ledger assets excluding accounts flagged excluded_from_nav + approved portfolio valuation) - ledger liabilities
 *   NAV per unit = NAV / units outstanding, TRUNCATED to 6 places (null when there are no units)
 */
export const NAV_PER_UNIT_PLACES = 6;

export interface HoldingValue { original: Decimal; functional: Decimal }

/**
 * Value of one holding. The functional value is rounded ONCE from unrounded inputs (quantity x price x rate),
 * not from the rounded original-currency value, so rounding never compounds. Half away from zero.
 */
export function valueHolding(quantity: string, unitPrice: string, rate: string, originalMinor: number, functionalMinor: number): HoldingValue {
    const q = parseDecimal(quantity), p = parseDecimal(unitPrice), r = parseDecimal(rate);
    if (q.units < BigInt(0) || p.units < BigInt(0)) throw new MoneyError("Quantity and price cannot be negative.");
    if (!isPositive(r)) throw new MoneyError("The rate must be positive.");
    const gross = multiply(q, p);
    return { original: roundTo(gross, originalMinor, "half_away"), functional: roundTo(multiply(gross, r), functionalMinor, "half_away") };
}

export interface NavInput { ledgerAssets: string; investmentsValue: string; ledgerLiabilities: string; unitsOutstanding: string }
export interface NavResult { totalAssets: Decimal; totalLiabilities: Decimal; nav: Decimal; unitsOutstanding: Decimal; navPerUnit: Decimal | null }

export function computeNav(i: NavInput): NavResult {
    const units = parseDecimal(i.unitsOutstanding);
    if (units.units < BigInt(0)) throw new MoneyError("Units cannot be negative.");
    const totalAssets = add(parseDecimal(i.ledgerAssets), parseDecimal(i.investmentsValue));
    const totalLiabilities = parseDecimal(i.ledgerLiabilities);
    const nav = sub(totalAssets, totalLiabilities);
    return { totalAssets, totalLiabilities, nav, unitsOutstanding: units, navPerUnit: isZero(units) ? null : divideTruncated(nav, units, NAV_PER_UNIT_PLACES) };
}

/** Investor holding value = units x NAV per unit, rounded half away from zero to the currency's minor unit. */
export function holdingValue(units: string, navPerUnit: string, minorUnit: number): Decimal {
    return roundTo(multiply(parseDecimal(units), parseDecimal(navPerUnit)), minorUnit, "half_away");
}

/** Convenience re-export so callers validate amounts the same way the database does. */
export const validateAmount = parseAmount;
