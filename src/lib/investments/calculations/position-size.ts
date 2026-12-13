/**
 * Position sizing: how many units to hold so that, if the stop level is hit, the loss equals a chosen share of the account.
 * Pure arithmetic on the visitor's own inputs. Educational; it says nothing about where a market will go.
 *
 *   risk amount   = account x risk %
 *   risk per unit = |entry - stop|
 *   units         = risk amount / risk per unit   (rounded down to whole units unless fractions are allowed)
 * Fees, spreads, slippage and gaps through the stop are not included.
 */
export interface SizeInputs {
    account: number;
    riskPct: number;
    entry: number;
    stop: number;
    allowFractions: boolean;
}

export type SizeProblem = "account" | "risk" | "prices" | "same";

export interface Level { multiple: number; price: number; gain: number }

export interface SizeResult {
    ok: true;
    direction: "long" | "short";
    riskAmount: number;
    riskPerUnit: number;
    units: number;
    positionValue: number;
    positionPctOfAccount: number;
    /** What is actually lost if the stop is hit, after rounding units down. */
    actualLoss: number;
    actualLossPct: number;
    /** True when the position costs more than the account, so it would need borrowed money (leverage). */
    needsLeverage: boolean;
    levels: Level[];
}

export type SizeOutcome = SizeResult | { ok: false; problem: SizeProblem };

export const MAX_RISK_PCT = 100;

export function sizePosition(i: SizeInputs): SizeOutcome {
    const f = Number.isFinite;
    if (!f(i.account) || i.account <= 0) return { ok: false, problem: "account" };
    if (!f(i.riskPct) || i.riskPct <= 0 || i.riskPct > MAX_RISK_PCT) return { ok: false, problem: "risk" };
    if (!f(i.entry) || !f(i.stop) || i.entry <= 0 || i.stop <= 0) return { ok: false, problem: "prices" };
    if (i.entry === i.stop) return { ok: false, problem: "same" };

    const direction = i.stop < i.entry ? "long" : "short";
    const riskAmount = (i.account * i.riskPct) / 100;
    const riskPerUnit = Math.abs(i.entry - i.stop);
    const raw = riskAmount / riskPerUnit;
    const units = i.allowFractions ? raw : Math.floor(raw);
    const sign = direction === "long" ? 1 : -1;
    const actualLoss = units * riskPerUnit;
    const positionValue = units * i.entry;
    return {
        ok: true,
        direction,
        riskAmount,
        riskPerUnit,
        units,
        positionValue,
        positionPctOfAccount: (positionValue / i.account) * 100,
        actualLoss,
        actualLossPct: (actualLoss / i.account) * 100,
        needsLeverage: positionValue > i.account,
        levels: [1, 2, 3].map((m) => ({ multiple: m, price: i.entry + sign * m * riskPerUnit, gain: units * riskPerUnit * m })),
    };
}
