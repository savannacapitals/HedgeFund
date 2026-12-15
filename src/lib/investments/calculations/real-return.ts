// Pure maths for the real return calculator. No fees, spreads or timing; it works only from the numbers typed in.

export type RealReturnProblem = "amount" | "rate" | "tax" | "inflation" | "years";

export interface RealReturnInput {
    amount: number;
    ratePct: number;
    /** True when the quoted rate is already after tax (money market funds usually quote it that way). */
    rateIsNet: boolean;
    taxPct: number;
    inflationPct: number;
    years: number;
    /** True when each year's interest is kept invested; false when it is paid out and not reinvested. */
    reinvest: boolean;
}

export interface RealReturnResult {
    ok: true;
    afterTaxRatePct: number;
    /** What the yearly rate is worth after prices rise. Negative means you can buy less. */
    realRatePct: number;
    taxPaid: number;
    finalAmount: number;
    /** The final amount expressed in today's money. */
    finalInTodaysMoney: number;
    realGain: number;
    /** The quoted rate needed to just keep up with inflation after tax. Null when the quoted rate is already net of tax. */
    breakEvenRatePct: number | null;
    losesPurchasingPower: boolean;
}

export const LIMITS = { rate: [-50, 100], tax: [0, 60], inflation: [-20, 100], years: [0.1, 50] } as const;

const between = (v: number, [lo, hi]: readonly [number, number] | readonly number[]) => Number.isFinite(v) && v >= lo && v <= hi;

export function realReturn(i: RealReturnInput): RealReturnResult | { ok: false; problem: RealReturnProblem } {
    if (!(Number.isFinite(i.amount) && i.amount > 0 && i.amount < 1e13)) return { ok: false, problem: "amount" };
    if (!between(i.ratePct, LIMITS.rate)) return { ok: false, problem: "rate" };
    if (!between(i.taxPct, LIMITS.tax)) return { ok: false, problem: "tax" };
    if (!between(i.inflationPct, LIMITS.inflation)) return { ok: false, problem: "inflation" };
    if (!between(i.years, LIMITS.years)) return { ok: false, problem: "years" };

    const gross = i.ratePct / 100;
    const t = i.rateIsNet ? 0 : i.taxPct / 100;
    const inflation = i.inflationPct / 100;
    // Tax is taken from each year's interest, so a loss is not taxed.
    const net = gross > 0 ? gross * (1 - t) : gross;
    const grossFinal = i.reinvest ? i.amount * (1 + gross) ** i.years : i.amount * (1 + gross * i.years);
    const finalAmount = i.reinvest ? i.amount * (1 + net) ** i.years : i.amount * (1 + net * i.years);
    const finalInTodaysMoney = finalAmount / (1 + inflation) ** i.years;
    const real = (1 + net) / (1 + inflation) - 1;

    return {
        ok: true,
        afterTaxRatePct: net * 100,
        realRatePct: real * 100,
        taxPaid: i.rateIsNet ? 0 : Math.max(0, grossFinal - finalAmount),
        finalAmount,
        finalInTodaysMoney,
        realGain: finalInTodaysMoney - i.amount,
        breakEvenRatePct: i.rateIsNet ? null : (inflation > 0 ? (inflation / (1 - t)) * 100 : i.inflationPct),
        losesPurchasingPower: finalInTodaysMoney < i.amount - 1e-9,
    };
}
