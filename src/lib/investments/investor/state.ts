/**
 * Pure (no server imports, unit-tested). Decides what an investor may be shown, from facts the DATABASE returned
 * under row-level security. The browser never supplies any of it.
 */
export interface ProfileRow { id: string; full_name: string; verification_status: string }
export type InvestorState =
    | { kind: "not_linked" }                                  // signed in, but no investor profile is linked to this login
    | { kind: "not_verified"; profile: ProfileRow }          // profile exists, verification not complete
    | { kind: "verified"; profile: ProfileRow };

export function deriveInvestorState(rows: ProfileRow[] | null | undefined): InvestorState {
    const list = rows || [];
    if (list.length === 0) return { kind: "not_linked" };
    const verified = list.find((r) => r.verification_status === "verified");
    if (verified) return { kind: "verified", profile: verified };
    return { kind: "not_verified", profile: list[0] };
}

export const VERIFICATION_COPY: Record<string, string> = {
    not_started: "Your verification has not started yet.",
    in_review: "Your verification is being reviewed.",
    info_requested: "We have asked you for more information.",
    rejected: "Your verification was not approved.",
    suspended: "Your profile is suspended.",
};

export interface Interest { fund_id: string; units: string }
export type HoldingView =
    | { kind: "none" }                                                                           // no operational holding: say so, show nothing
    | { kind: "holding"; fundId: string; units: string };

/** Only operational rows ever reach an investor (RLS); this is a second, explicit filter on the page side. */
export function holdingsView(rows: (Interest & { data_status?: string })[] | null | undefined): HoldingView[] {
    const ok = (rows || []).filter((r) => (r.data_status ?? "operational") === "operational" && Number(r.units) > 0);
    return ok.length === 0 ? [{ kind: "none" }] : ok.map((r) => ({ kind: "holding", fundId: r.fund_id, units: r.units }));
}

/** 0.01234567 -> "1.23%". Operates on the decimal string; no float arithmetic on money. */
export function fmtReturn(r: string | number | null | undefined): string {
    if (r === null || r === undefined || r === "") return "—";
    const s = String(r);
    if (!/^-?\d+(\.\d+)?$/.test(s)) return "—";
    const neg = s.startsWith("-");
    const [i, f = ""] = s.replace("-", "").split(".");
    const frac = (f + "0000").slice(0, 4); // percent with 2 dp = shift 2 digits
    const whole = (i + frac.slice(0, 2)).replace(/^0+(?=\d)/, "");
    const dec = frac.slice(2, 4);
    const out = `${whole}.${dec}%`;
    return neg && /[1-9]/.test(out) ? `-${out}` : out;
}
