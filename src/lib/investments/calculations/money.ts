/**
 * Exact decimal arithmetic for money. No floating point is used anywhere: a value is a BigInt of
 * "units of 10^-scale". Amounts cross the API as decimal STRINGS, never JSON numbers.
 *
 * Rounding modes (always explicit, never implied):
 *   half_away  - round to nearest, ties away from zero. Matches PostgreSQL round(numeric, n); used for FX translation.
 *   down       - truncate toward zero. Used for unit issuance, so an investor is never credited a fraction too many.
 */
export type RoundingMode = "half_away" | "down";

export interface Decimal {
    /** value = units / 10^scale */
    units: bigint;
    scale: number;
}

export class MoneyError extends Error {
    constructor(message: string) { super(message); this.name = "MoneyError"; }
}

const TEN = BigInt(10);
const pow10 = (n: number): bigint => TEN ** BigInt(n);

/** Parses a plain decimal string such as "1234.50" or "-0.001". Exponent notation and blanks are rejected. */
export function parseDecimal(input: string): Decimal {
    if (typeof input !== "string" || !/^-?[0-9]+(\.[0-9]+)?$/.test(input)) throw new MoneyError(`Not a plain decimal string: ${JSON.stringify(input)}`);
    const neg = input.startsWith("-");
    const [i, f = ""] = (neg ? input.slice(1) : input).split(".");
    const units = BigInt(i + f) * (neg ? BigInt(-1) : BigInt(1));
    return { units, scale: f.length };
}

export function formatDecimal(d: Decimal, minScale = 0): string {
    const neg = d.units < BigInt(0);
    const abs = neg ? -d.units : d.units;
    let s = abs.toString().padStart(d.scale + 1, "0");
    let out = d.scale > 0 ? `${s.slice(0, s.length - d.scale)}.${s.slice(s.length - d.scale)}` : s;
    if (minScale > d.scale) out += (d.scale === 0 ? "." : "") + "0".repeat(minScale - d.scale);
    return (neg && abs !== BigInt(0) ? "-" : "") + out;
}

function align(a: Decimal, b: Decimal): [bigint, bigint, number] {
    const s = Math.max(a.scale, b.scale);
    return [a.units * pow10(s - a.scale), b.units * pow10(s - b.scale), s];
}
export const add = (a: Decimal, b: Decimal): Decimal => { const [x, y, scale] = align(a, b); return { units: x + y, scale }; };
export const sub = (a: Decimal, b: Decimal): Decimal => { const [x, y, scale] = align(a, b); return { units: x - y, scale }; };
export const multiply = (a: Decimal, b: Decimal): Decimal => ({ units: a.units * b.units, scale: a.scale + b.scale });
export function compare(a: Decimal, b: Decimal): -1 | 0 | 1 { const [x, y] = align(a, b); return x < y ? -1 : x > y ? 1 : 0; }
export const isZero = (a: Decimal): boolean => a.units === BigInt(0);
export const isPositive = (a: Decimal): boolean => a.units > BigInt(0);

/** Rounds to `places` decimal places. */
export function roundTo(d: Decimal, places: number, mode: RoundingMode): Decimal {
    if (!Number.isInteger(places) || places < 0) throw new MoneyError("places must be a non-negative integer");
    if (d.scale <= places) return { units: d.units * pow10(places - d.scale), scale: places };
    const drop = pow10(d.scale - places);
    const neg = d.units < BigInt(0);
    const abs = neg ? -d.units : d.units;
    let q = abs / drop;
    const r = abs % drop;
    if (mode === "half_away" && r * BigInt(2) >= drop) q += BigInt(1);
    return { units: neg ? -q : q, scale: places };
}

/** a / b truncated toward zero at `places` decimals. */
export function divideTruncated(a: Decimal, b: Decimal, places: number): Decimal {
    if (isZero(b)) throw new MoneyError("Division by zero");
    // (a.units / 10^as) / (b.units / 10^bs) = a.units * 10^bs / (b.units * 10^as); scale to `places`
    const num = a.units * pow10(b.scale + places);
    const den = b.units * pow10(a.scale);
    return { units: num / den, scale: places };   // BigInt division truncates toward zero
}

export function decimalPlaces(d: Decimal): number {
    let u = d.units < BigInt(0) ? -d.units : d.units;
    let s = d.scale;
    while (s > 0 && u % TEN === BigInt(0)) { u /= TEN; s--; }
    return s;
}

/**
 * Mirror of the database's investment_parse_amount(): a plain positive decimal, at most 18 integer
 * digits and 6 decimals, and no more decimals than the currency's minor unit.
 */
export function parseAmount(input: unknown, minorUnit: number, label = "amount"): Decimal {
    if (typeof input !== "string" || !/^[0-9]{1,18}(\.[0-9]{1,6})?$/.test(input)) throw new MoneyError(`The ${label} must be a plain decimal number.`);
    const d = parseDecimal(input);
    if (!isPositive(d)) throw new MoneyError(`The ${label} must be greater than zero.`);
    if (decimalPlaces(d) > minorUnit) throw new MoneyError(`At most ${minorUnit} decimal places are allowed.`);
    return d;
}
