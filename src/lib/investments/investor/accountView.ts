/**
 * What an investor's account shows. Once the fund publishes fees, only net-of-fee figures from published fee runs are shown
 * (gross value, fees to date, net value). Before the fund publishes any fees, the older gross view is used.
 * An investor never sees a gross figure that later drops: if fees are active but none are published for her yet, her value is "pending".
 */
export type AccountView =
    | { kind: "net"; tier: string; units: string; navPerUnit: string; navDate: string; currency: string; gross: string; fees: string; net: string; invested: string | null; gain: string | null }
    | { kind: "pending" }
    | { kind: "gross" };

export const TIER_LABELS: Record<string, string> = {
    emerging: "Savanna Emerging Investors",
    private_wealth: "Savanna Private Wealth",
    institutional: "Savanna Institutional",
};

type Row = Record<string, any>;

export function accountView(account: { active: boolean; latest: Row | null }): AccountView {
    if (account.latest) {
        const r = account.latest;
        const invested = r.invested != null ? String(r.invested) : null;
        const gain = invested != null ? (Number(r.net_value) - Number(invested)).toFixed(2) : null;
        return {
            kind: "net", tier: TIER_LABELS[String(r.tier)] || String(r.tier), units: String(r.units), navPerUnit: String(r.nav_per_unit), navDate: String(r.valuation_date),
            currency: String(r.currency), gross: String(r.gross_value), fees: String(r.fees_to_date), net: String(r.net_value), invested, gain,
        };
    }
    return account.active ? { kind: "pending" } : { kind: "gross" };
}
