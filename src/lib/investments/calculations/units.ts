import { Decimal, MoneyError, compare, divideTruncated, formatDecimal, isPositive, parseDecimal } from "./money";

/** Units are held to 6 decimal places and are always TRUNCATED, never rounded up. Mirrors issue_units() in 00025. */
export const UNIT_PLACES = 6;

/** units = subscription amount / unit price, truncated to 6 places. Returns zero when the amount is too small to buy any. */
export function unitsForSubscription(amount: string, unitPrice: string): Decimal {
    const a = parseDecimal(amount), p = parseDecimal(unitPrice);
    if (!isPositive(a) || !isPositive(p)) throw new MoneyError("Amount and unit price must be positive.");
    return divideTruncated(a, p, UNIT_PLACES);
}

/** An investor's share of all units, as a percentage truncated to 4 places. Display only. */
export function ownershipPercent(units: string, totalUnits: string): string {
    const u = parseDecimal(units), t = parseDecimal(totalUnits);
    if (!isPositive(t)) throw new MoneyError("Total units must be positive.");
    if (compare(u, t) > 0) throw new MoneyError("Holding cannot exceed total units.");
    return formatDecimal(divideTruncated({ units: u.units * BigInt(100), scale: u.scale }, t, 4), 4);
}
