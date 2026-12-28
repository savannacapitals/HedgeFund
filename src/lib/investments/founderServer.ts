import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { InvestmentsApiError } from "@/lib/investments/api";
import { founderVerdict, tokenAal, type FounderVerdict } from "./founderAccess";
import { moneySummary, positionSummary, type BalanceRow, type EntryRow } from "./founderBooks";
import { feeSummary, fundSummary, lastTwelveMonths, salesSummary, type FeeRow, type NavRow, type OrderRow } from "./founderFinance";

/** SERVER ONLY. Who is asking, and whether they may see company figures. Null when nobody is signed in. */
export async function founderCheck(): Promise<{ userId: string; verdict: FounderVerdict } | null> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser(); // verified with Supabase
    if (!user) return null;
    const { data: { session } } = await supabase.auth.getSession(); // the same token getUser just verified
    const { data: profile } = await createAdminClient().from("profiles").select("role").eq("id", user.id).maybeSingle();
    const verdict = founderVerdict({
        founderEmail: process.env.FOUNDER_EMAIL,
        email: user.email,
        emailConfirmed: !!user.email_confirmed_at,
        role: profile?.role,
        aal: tokenAal(session?.access_token),
    });
    return { userId: user.id, verdict };
}

export async function founderAccess(): Promise<Exclude<FounderVerdict, "no">> {
    const found = await founderCheck();
    if (!found) throw new InvestmentsApiError("Please sign in.", 401);
    if (found.verdict === "no") throw new InvestmentsApiError("Not available.", 403);
    return found.verdict;
}

const PAGE = 1000; // Supabase returns at most this many rows at a time

async function all<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
    const rows: T[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await page(from, from + PAGE - 1);
        if (error) throw new Error(error.message);
        const got = (data as T[]) || [];
        rows.push(...got);
        if (got.length < PAGE) return rows;
    }
}

/** A part that cannot be read is reported as null, so it is never shown as zero. */
async function part<T>(label: string, read: () => Promise<T>): Promise<T | null> {
    try {
        return await read();
    } catch (err) {
        console.error(`Founder finance: ${label} failed:`, err instanceof Error ? err.message : err);
        return null;
    }
}

/** Only call after founderAccess() returned "ok". Operational (never simulated) and published records only. */
export async function founderFinance(now = new Date()) {
    const db = createAdminClient();
    const months = lastTwelveMonths(now);
    const since = new Date(Date.parse(`${months[0]}-01T00:00:00+03:00`)).toISOString();

    const [sales, fees, funds] = await Promise.all([
        part("sales", async () => salesSummary(
            await all<OrderRow>((a, b) => db.from("orders").select("total_amount::text, currency, kind, updated_at").eq("status", "confirmed").gte("updated_at", since).order("id").range(a, b)),
            months,
        )),
        part("fees", async () => feeSummary(
            (await all<FeeRow & { run: unknown }>((a, b) => db.from("investor_fee_charges")
                .select("management_fee::text, performance_fee::text, currency, valuation_date, run:investor_fee_runs!inner(status, data_status)")
                .eq("run.status", "published").eq("run.data_status", "operational").gte("valuation_date", `${months[0]}-01`).order("id").range(a, b))),
            months,
        )),
        part("funds", async () => {
            const navs = await all<NavRow>((a, b) => db.from("fund_nav_records")
                .select("fund_id, valuation_date, functional_currency, nav::text, nav_per_unit::text")
                .eq("status", "published").eq("data_status", "operational").order("id").range(a, b));
            const { data, error } = await db.from("funds").select("id, name");
            if (error) throw new Error(error.message);
            return fundSummary(navs, new Map((data || []).map((f) => [f.id as string, f.name as string])), months);
        }),
    ]);

    const books = await part("books", async () => {
        const [entries, balances] = await Promise.all([
            all<EntryRow>((a, b) => db.from("company_entries").select("entry_date, direction, category, unit, amount::text, currency")
                .is("voided_at", null).gte("entry_date", `${months[0]}-01`).order("id").range(a, b)),
            all<BalanceRow>((a, b) => db.from("company_balances").select("as_of, kind, unit, amount::text, currency")
                .is("voided_at", null).order("id").range(a, b)),
        ]);
        const wing = entries.filter((e) => e.unit === "investment");
        return {
            savanna: moneySummary(entries, sales, months),
            // Website sales belong to the rest of Savanna, so the wing's income is only what is recorded for it.
            wing: moneySummary(wing, [], months),
            savannaPosition: positionSummary(balances),
            wingPosition: positionSummary(balances.filter((x) => x.unit === "investment")),
        };
    });

    return { asOf: now.toISOString(), months, sales, fees, funds, books };
}
