import { Decimal, MoneyError, add, divideTruncated, isPositive, multiply, parseDecimal, roundTo, sub } from "./money";

/**
 * Performance arithmetic. Pure and exact (BigInt decimals, no floats). Mirrors fund_period_return() in 00027.
 *
 * What is provided
 *   periodReturn  - NAV-per-unit return between two published dates: end/start - 1, truncated to 8 places.
 *                   Because NAV per unit already absorbs subscriptions, this is a time-weighted style unit-price return.
 *   chainLink     - links sub-period returns: (1+r1)(1+r2)... - 1, computed exactly, truncated to 8 places at the end.
 *   simpleGain    - value minus amount invested. It is a money amount, NOT a return rate.
 *
 * What is deliberately NOT provided: annualisation (needs fractional powers, i.e. floating point, and an agreed
 * day-count convention), money-weighted return/IRR, benchmark comparison, fee-adjusted returns. Add them only
 * with an approved methodology; showing an unaudited annualised figure to investors is a compliance risk.
 */
export const RETURN_PLACES = 8;

export function periodReturn(startNavPerUnit: string, endNavPerUnit: string): Decimal {
    const s = parseDecimal(startNavPerUnit), e = parseDecimal(endNavPerUnit);
    if (!isPositive(s)) throw new MoneyError("The starting NAV per unit must be positive.");
    if (e.units < BigInt(0)) throw new MoneyError("NAV per unit cannot be negative.");
    return divideTruncated(sub(e, s), s, RETURN_PLACES);   // (e - s) / s equals e/s - 1 exactly
}

export function chainLink(returns: readonly string[]): Decimal {
    if (!returns.length) throw new MoneyError("At least one period return is needed.");
    let growth: Decimal = { units: BigInt(1), scale: 0 };
    for (const r of returns) {
        const f = add({ units: BigInt(1), scale: 0 }, parseDecimal(r));
        if (f.units < BigInt(0)) throw new MoneyError("A period return cannot be below -100%.");
        growth = multiply(growth, f);
    }
    const total = sub(growth, { units: BigInt(1), scale: 0 });
    // truncate toward zero at 8 places (same rule as the database)
    return roundTo(total, RETURN_PLACES, "down");
}

export function simpleGain(value: string, invested: string, minorUnit: number): Decimal {
    return roundTo(sub(parseDecimal(value), parseDecimal(invested)), minorUnit, "half_away");
}
