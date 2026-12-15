import { createAdminClient } from "@/lib/supabase/admin";
import type { Chart, Indicator } from "@/lib/markets/model";

// SERVER ONLY. Public reads for the /markets pages. A missing table or database gives an empty page, not an error.

const toIndicator = (r: any): Indicator => ({ ...r, value: Number(r.value), previous_value: r.previous_value === null ? null : Number(r.previous_value) });

export async function getIndicators(): Promise<Indicator[]> {
    try {
        const { data, error } = await createAdminClient().from("market_indicators").select("*").order("position").order("label");
        if (error) throw new Error(error.message);
        return (data ?? []).map(toIndicator);
    } catch (err: any) {
        console.error("Rates could not be read (has migration 00040 been run?):", err?.message || err);
        return [];
    }
}

export async function getCharts(limit = 6): Promise<Chart[]> {
    try {
        const { data, error } = await createAdminClient().from("market_charts").select("*").eq("published", true).order("published_at", { ascending: false }).limit(limit);
        if (error) throw new Error(error.message);
        return (data ?? []) as Chart[];
    } catch (err: any) {
        console.error("Charts could not be read:", err?.message || err);
        return [];
    }
}

export async function getChart(id: string): Promise<Chart | null> {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    try {
        const { data } = await createAdminClient().from("market_charts").select("*").eq("id", id).eq("published", true).maybeSingle();
        return (data as Chart) ?? null;
    } catch {
        return null;
    }
}
