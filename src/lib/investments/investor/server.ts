import { createClient } from "@/lib/supabase/server";
import { deriveInvestorState, type InvestorState } from "./state";

/**
 * SERVER ONLY. Every investor page calls this first. The (dashboard) layout is a client component and is not a security
 * boundary, so nothing here trusts it: the session is verified with Supabase and the profile is read under RLS.
 */
export type InvestorSession = { status: "anonymous" } | { status: "unavailable" } | ({ status: "ok"; userId: string } & { state: InvestorState });

export async function getInvestorSession(): Promise<InvestorSession> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { status: "anonymous" };
    const { data, error } = await supabase.from("investor_profiles").select("id, full_name, verification_status").eq("user_id", user.id);
    if (error) return { status: "unavailable" };
    return { status: "ok", userId: user.id, state: deriveInvestorState(data as any) };
}

type Row = Record<string, any>;
const today = () => new Date().toISOString().slice(0, 10);

/** Operational units per fund (RLS already restricts to operational rows of the signed-in, verified investor). */
export async function myInterests(): Promise<{ fund_id: string; units: string; data_status?: string }[]> {
    const supabase = await createClient();
    const { data } = await supabase.from("fund_interests").select("fund_id, units::text, data_status").eq("data_status", "operational");
    return (data as any[]) || [];
}
export async function myRegister(): Promise<Row[]> {
    const supabase = await createClient();
    const { data } = await supabase.from("unit_register_entries").select("id, fund_id, units::text, unit_price::text, amount::text, currency, data_status, created_at").eq("data_status", "operational").order("id", { ascending: false }).limit(200);
    return (data as Row[]) || [];
}
export async function myHoldingValue(investorId: string, fundId: string, asOf = today()): Promise<Row | null> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("investor_holding_valuation", { p_investor: investorId, p_fund: fundId, p_as_of: asOf, p_data_status: "operational" });
    if (error) return null;
    return ((data as Row[]) || [])[0] || null;
}
/** Net-of-fee account history from published fee runs. `active` is true once the fund publishes fees; then only net values are shown. */
export async function myAccount(investorId: string, fundId: string): Promise<{ active: boolean; periods: Row[]; latest: Row | null }> {
    const supabase = await createClient();
    const [a, p] = await Promise.all([
        supabase.rpc("fund_fees_active", { p_fund: fundId, p_data_status: "operational" }),
        supabase.rpc("investor_account_periods", { p_investor: investorId, p_fund: fundId, p_data_status: "operational" }),
    ]);
    const periods = (p.error ? [] : ((p.data as Row[]) || []));
    return { active: !a.error && a.data === true, periods, latest: periods.length ? periods[periods.length - 1] : null };
}
export async function myNavSeries(fundId: string): Promise<Row[]> {
    const supabase = await createClient();
    const { data } = await supabase.rpc("fund_nav_series", { p_fund: fundId, p_from: "2000-01-01", p_to: today(), p_data_status: "operational" });
    return (data as Row[]) || [];
}
export async function myPeriodReturn(fundId: string, from: string, to: string): Promise<Row | null> {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("fund_period_return", { p_fund: fundId, p_from: from, p_to: to, p_data_status: "operational" });
    if (error) return null;
    return ((data as Row[]) || [])[0] || null;
}
export async function myDocuments(): Promise<Row[]> {
    const supabase = await createClient();
    const { data } = await supabase.from("investor_documents").select("id, document_type, title, original_filename, size_bytes, uploaded_at").eq("visibility", "investor_visible").eq("status", "accepted").order("uploaded_at", { ascending: false }).limit(200);
    return (data as Row[]) || [];
}

/** The investor's own category (decides which documents are required). */
export async function myCategory(userId: string): Promise<string | null> {
    const supabase = await createClient();
    const { data } = await supabase.from("investor_profiles").select("investor_category").eq("user_id", userId).order("created_at").limit(1);
    return ((data as Row[] | null)?.[0]?.investor_category as string) || null;
}

/** Documents THIS investor sent (RLS: own uploads only; storage paths are not readable). Works before verification. */
export async function myUploads(userId: string): Promise<Row[]> {
    const supabase = await createClient();
    const { data } = await supabase.from("investor_documents").select("id, document_type, title, original_filename, size_bytes, status, review_note, uploaded_at").eq("uploaded_by", userId).order("uploaded_at", { ascending: false }).limit(200);
    return (data as Row[]) || [];
}
