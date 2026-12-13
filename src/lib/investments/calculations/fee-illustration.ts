/**
 * Fee illustration. Pure arithmetic on the visitor's OWN assumptions; it is not a forecast and it does not
 * describe any Savanna fund or fee (Savanna's fees are not set). Used by the public fee calculator.
 *
 * Each year, on the opening value V:
 *   gross gain      = V x return
 *   management fee  = V x management rate
 *   performance fee = performance rate x max(0, gross gain - management fee)
 *   closing value   = V + gross gain - management fee - performance fee
 * Fees are taken at the end of each year. No high-water mark, hurdle, tax, subscription or other costs are modelled.
 */
export interface FeeInputs {
    amount: number;      // starting investment, > 0
    years: number;       // whole years, 1..MAX_YEARS
    returnPct: number;   // assumed gross annual return, in percent (may be negative)
    mgmtPct: number;     // management fee, percent of opening value per year, 0..MAX_RATE
    perfPct: number;     // performance fee, percent of gains net of the management fee, 0..MAX_RATE
}

export interface FeeYear {
    year: number;
    opening: number;
    grossGain: number;
    mgmtFee: number;
    perfFee: number;
    closing: number;
    closingNoFees: number;
}

export interface FeeResult {
    rows: FeeYear[];
    endWithFees: number;
    endWithoutFees: number;
    totalMgmt: number;
    totalPerf: number;
    totalFees: number;
    /** Share of the gross gain (end without fees minus start) taken by fees, 0..1; null when there is no gain. */
    shareOfGain: number | null;
    /** Annualised net return after fees, in percent. */
    netAnnualPct: number;
}

export const MAX_YEARS = 40;
export const MAX_RATE = 100;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
const finite = (n: number) => (Number.isFinite(n) ? n : 0);

export function illustrateFees(input: FeeInputs): FeeResult {
    const amount = Math.max(0, finite(input.amount));
    const years = Math.round(clamp(finite(input.years), 1, MAX_YEARS));
    const r = clamp(finite(input.returnPct), -100, 1000) / 100;
    const m = clamp(finite(input.mgmtPct), 0, MAX_RATE) / 100;
    const p = clamp(finite(input.perfPct), 0, MAX_RATE) / 100;

    const rows: FeeYear[] = [];
    let v = amount;
    let free = amount;
    let totalMgmt = 0;
    let totalPerf = 0;
    for (let y = 1; y <= years; y++) {
        const grossGain = v * r;
        const mgmtFee = v * m;
        const perfFee = p * Math.max(0, grossGain - mgmtFee);
        const closing = Math.max(0, v + grossGain - mgmtFee - perfFee);
        free = free * (1 + r);
        rows.push({ year: y, opening: v, grossGain, mgmtFee, perfFee, closing, closingNoFees: free });
        totalMgmt += mgmtFee;
        totalPerf += perfFee;
        v = closing;
    }
    const gain = free - amount;
    return {
        rows,
        endWithFees: v,
        endWithoutFees: free,
        totalMgmt,
        totalPerf,
        totalFees: totalMgmt + totalPerf,
        shareOfGain: gain > 0 ? (free - v) / gain : null,
        netAnnualPct: amount > 0 && v > 0 ? (Math.pow(v / amount, 1 / years) - 1) * 100 : amount > 0 ? -100 : 0,
    };
}
