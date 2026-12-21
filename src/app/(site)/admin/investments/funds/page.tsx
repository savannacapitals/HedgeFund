import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionButton from "@/components/investments/admin/fa/ActionButton";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import Table from "@/components/investments/admin/fa/Table";
import { SimulatedNote } from "@/components/investments/admin/fa/FundPicker";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listCurrencies, listFundSettings, listFunds, listFxRates, pageAccess } from "@/lib/investments/services/reportService";
import { fmtDecimal, short } from "@/lib/investments/format";

export const dynamic = "force-dynamic";

export default async function FundsPage() {
    const p = await pageAccess("funds");
    if (!p) return notFound();
    if (!p.allowed) return <NoAccess what="funds" />;
    const [funds, settings, currencies, rates] = await Promise.all([listFunds(), listFundSettings(), listCurrencies(), can(p.access, "fx_rates" as any, "read") ? listFxRates() : Promise.resolve({ data: [] as any[], error: false })]);
    const func = (id: string) => settings.data.find((s) => s.fund_id === id && !s.effective_to)?.functional_currency || "—";
    const codes = currencies.data.map((c) => ({ value: c.code, label: c.code }));
    return (
        <div className="space-y-6">
            <SimulatedNote />
            <Section title="Funds">
                <Table keyOf={(r) => r.id} rows={funds.data} empty="No fund has been created yet."
                    cols={[
                        { h: "Name", render: (r) => <span className="font-semibold">{r.name}</span> },
                        { h: "Status", render: (r) => <Pill tone={r.status === "active" ? "good" : "warn"}>{r.status}</Pill> },
                        { h: "Records", render: (r) => r.recording_mode === "operational" ? <Pill tone="good">Operational since {r.recording_started_on}</Pill> : <Pill tone="warn">Simulated</Pill> },
                        { h: "Functional currency", render: (r) => func(r.id) },
                        { h: "FX max age", render: (r) => `${r.fx_max_age_days} d` },
                        { h: "Price max age", render: (r) => `${r.price_max_age_days} d` },
                        ...(can(p.access, "funds" as any, "activate") ? [{ h: "Activate", render: (r: any) => r.status === "proposed" ? (
                            <details><summary className="cursor-pointer text-terminal-gold">Activate</summary>
                                <div className="mt-2 grid max-w-xs gap-2">
                                    <p className="text-xs text-terminal-muted">Activating allows operational records for this fund. It cannot be undone from the app. Choose the date the fund became active.</p>
                                    <ActionForm action="activate_fund" hidden={{ fundId: r.id }} submitLabel="Activate fund" confirm={`Activate ${r.name}? This cannot be undone from the app.`} />
                                </div>
                            </details>) : (r.activated_on ? <span className="text-xs text-terminal-muted">Active since {r.activated_on}</span> : null) }] : []),
                        ...(can(p.access, "funds" as any, "activate") ? [{ h: "Real records", render: (r: any) => r.status === "active" && r.recording_mode !== "operational" ? (
                            <details><summary className="cursor-pointer text-terminal-gold">Start</summary>
                                <div className="mt-2 grid max-w-xs gap-2">
                                    <p className="text-xs text-terminal-muted">From the effective date, everything recorded for this fund is real and can reach verified investors once approved and published. Earlier simulated records stay hidden and are never converted. This cannot be undone from the app.</p>
                                    <ActionForm action="start_operational_recording" hidden={{ fundId: r.id }} submitLabel="Start operational recording" confirm={`Start operational recording for ${r.name}? New records will be real. This cannot be undone from the app.`} />
                                </div>
                            </details>) : null }] : []),
                        ...(can(p.access, "funds" as any, "manage") ? [{ h: "Limits", render: (r: any) => (
                            <details><summary className="cursor-pointer text-terminal-gold">Edit</summary>
                                <div className="mt-2 grid gap-2"><ActionForm action="set_fund_fx_max_age" hidden={{ fundId: r.id }} defaults={{ days: String(r.fx_max_age_days) }} submitLabel="Save FX age" />
                                    <ActionForm action="set_fund_price_max_age" hidden={{ fundId: r.id }} defaults={{ days: String(r.price_max_age_days) }} submitLabel="Save price age" /></div>
                            </details>) }] : []),
                    ]} />
                <p className="mt-3 text-xs text-terminal-muted">A fund is created as <b>proposed</b>. An administrator then activates it once, with an effective date, and later starts operational recording. Records stay simulated and hidden from investors until recording is started. Both steps are audited and cannot be undone from the app.</p>
            </Section>
            {can(p.access, "funds" as any, "create") && <Section title="Create a fund"><ActionForm action="create_fund" defaults={{ functionalCurrency: "KES" }} /></Section>}

            <Section title="Currencies">
                <Table keyOf={(r) => r.code} rows={currencies.data} cols={[{ h: "Code", render: (r) => r.code }, { h: "Name", render: (r) => r.name }, { h: "Decimals", render: (r) => r.minor_unit }, { h: "Active", render: (r) => (r.is_active ? "yes" : "no") }]} />
                {can(p.access, "currencies" as any, "manage") && <div className="mt-4"><ActionForm action="create_currency" /></div>}
            </Section>

            {can(p.access, "fx_rates" as any, "read") && (
                <Section title="FX rates">
                    <p className="mb-3 text-xs text-terminal-muted">Rates are insert-only. A correction is a new version. A different person from the one who entered a rate must approve it. 1 base = rate quote.</p>
                    <Table keyOf={(r) => r.id} rows={rates.data} empty="No rates yet."
                        cols={[
                            { h: "Pair", render: (r) => `${r.base_currency}/${r.quote_currency}` },
                            { h: "Rate", align: "right", render: (r) => fmtDecimal(r.rate) },
                            { h: "Date", render: (r) => r.effective_date },
                            { h: "Type", render: (r) => r.rate_type },
                            { h: "Source", render: (r) => r.source },
                            { h: "Ver.", render: (r) => r.version },
                            { h: "Status", render: (r) => <Pill tone={r.approval_status === "approved" ? "good" : r.approval_status === "rejected" ? "bad" : "warn"}>{r.approval_status}</Pill> },
                            { h: "Entered by", render: (r) => short(r.created_by) },
                            { h: "", render: (r) => r.approval_status === "draft" && can(p.access, "fx_rates" as any, "approve") && r.created_by !== p.userId ? (
                                <span className="flex gap-2"><ActionButton action="decide_fx_rate" body={{ rateId: r.id, approve: true }} label="Approve" tone="primary" />
                                    <ActionButton action="decide_fx_rate" body={{ rateId: r.id, approve: false }} label="Reject" tone="danger" prompt={{ field: "note", question: "Reason for rejecting:", required: true }} /></span>
                            ) : null },
                        ]} />
                    {can(p.access, "fx_rates" as any, "create") && <div className="mt-4"><ActionForm action="create_fx_rate" defaults={{ rateType: "spot" }} selects={{ base: codes, quote: codes }} /></div>}
                </Section>
            )}
        </div>
    );
}
