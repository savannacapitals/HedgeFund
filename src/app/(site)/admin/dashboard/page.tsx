import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaffAccess } from "@/lib/auth/staff";
import { ADMIN_AREA_ROLES, canAccess } from "@/lib/auth/roles";
import { getAdminMetrics, monthOverMonth, type RevenueLine } from "@/lib/admin/metrics";
import LiveRefresh from "@/components/LiveRefresh";
import { Card } from "@/components/ui/Card";
import { Icon, type IconName } from "@/components/investments/admin/icons";
import StatCard from "@/components/investments/admin/StatCard";

// Always read fresh figures. Never cache this page.
export const dynamic = "force-dynamic";

const nf = new Intl.NumberFormat("en-US");
const num = (n: number | null) => (n === null ? "—" : nf.format(n));
const money = (amount: number, currency: string) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: 2 }).format(amount);

/** Prefer USD then KES then others; always list both USD and KES when showing platform totals. */
function formatLines(lines: RevenueLine[], ensureCurrencies: string[] = ["USD", "KES"]) {
    const map = new Map(lines.map((l) => [l.currency.toUpperCase(), l.amount]));
    for (const c of ensureCurrencies) {
        if (!map.has(c)) map.set(c, 0);
    }
    const ordered = [
        ...ensureCurrencies.filter((c) => map.has(c)),
        ...[...map.keys()].filter((c) => !ensureCurrencies.includes(c)).sort(),
    ];
    return ordered.map((c) => ({ currency: c, amount: map.get(c) ?? 0 }));
}

function ago(iso: string | null) {
    if (!iso) return "never";
    const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.round(s / 60)}m ago`;
    if (s < 86400) return `${Math.round(s / 3600)}h ago`;
    return `${Math.round(s / 86400)}d ago`;
}

export default async function AdminDashboardPage() {
    const access = await getStaffAccess(ADMIN_AREA_ROLES);
    if (access.status === "anonymous") redirect("/login");
    if (access.status === "forbidden") redirect("/");

    const role = access.role;
    const showMoney = canAccess(role, "orders");
    const showAudit = role === "administrator";
    const m = await getAdminMetrics({ money: showMoney, audit: showAudit });

    const growth = monthOverMonth(m.users.newThisMonth, m.users.newLastMonth);
    const growthDown = growth?.startsWith("-");

    const totals = showMoney && m.revenue.ok ? formatLines(m.revenue.lines) : [];
    const usdTotal = totals.find((l) => l.currency === "USD")?.amount ?? 0;
    const kesTotal = totals.find((l) => l.currency === "KES")?.amount ?? 0;

    const paymentsLive = m.payments.networks.length > 0;
    const scanStale =
        paymentsLive &&
        (!m.payments.lastScanAt || Date.now() - new Date(m.payments.lastScanAt).getTime() > 60 * 60 * 1000);

    const BUCKET_TONE = ["border-emerald-500/30 bg-emerald-500/[0.07]", "border-sky-500/30 bg-sky-500/[0.07]", "border-violet-500/30 bg-violet-500/[0.07]", "border-amber-500/30 bg-amber-500/[0.07]"];
    const quick: { section: Parameters<typeof canAccess>[1]; href: string; label: string; hint: string; icon: IconName; tone: string }[] = [
        { section: "users", href: "/admin/users", label: "Users and roles", hint: "Invite, change roles", icon: "users", tone: "bg-sky-500/15 text-sky-600" },
        { section: "academy", href: "/admin/academy", label: "Academy", hint: "Courses and learners", icon: "cap", tone: "bg-violet-500/15 text-violet-600" },
        { section: "content", href: "/admin/content", label: "Research and editorial", hint: "Write and review", icon: "pen", tone: "bg-amber-500/15 text-amber-600" },
        { section: "orders", href: "/admin/orders", label: "Orders and payments", hint: "Confirm and reconcile", icon: "receipt", tone: "bg-emerald-500/15 text-emerald-600" },
    ];

    return (
        <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <p className="text-sm font-medium text-terminal-gold mb-1">Control centre</p>
                    <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-terminal-text">Platform overview</h2>
                    <p className="mt-1 text-sm text-terminal-muted">A live snapshot of users, the Academy, research and revenue.</p>
                </div>
                <LiveRefresh generatedAt={m.generatedAt} />
            </div>

            <div className={`grid grid-cols-1 sm:grid-cols-2 ${showMoney ? "xl:grid-cols-4" : "xl:grid-cols-3"} gap-4`}>
                <StatCard tone="sky" icon="users" label="Total users" lines={[num(m.users.total)]} sub={`${growth ?? "Growth unavailable"} · ${num(m.users.newThisMonth)} new this month`} href="/admin/users" />
                <StatCard tone="violet" icon="cap" label="Active enrolments" lines={[num(m.enrolments.active)]} sub={`${num(m.enrolments.completed)} completed`} href="/admin/academy" />
                {showMoney && (
                    <StatCard tone="emerald" icon="cash" label={`Revenue · ${m.revenue.monthLabel || "this month"}`} lines={[!m.revenue.ok ? "—" : money(usdTotal, "USD")]}
                        sub={m.revenue.ok ? `${money(kesTotal, "KES")} · ${num(m.revenue.confirmedOrders)} confirmed orders` : "Revenue unavailable"} href="/admin/orders" />
                )}
                <StatCard tone="amber" icon="pen" label="Published research" lines={[num(m.articles.published)]} sub={`${num(m.articles.drafts)} drafts · ${num(m.articles.inReview)} awaiting review`} href="/admin/content" />
            </div>

            {showMoney && m.revenue.ok && (
                <Card>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                        <div>
                            <h3 className="text-base font-semibold text-terminal-text">Revenue by product</h3>
                            <p className="text-xs text-terminal-muted mt-0.5">Confirmed orders this month. USD and KES are always shown.</p>
                        </div>
                        <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-terminal-gold hover:underline">Open orders <Icon name="arrow" className="h-4 w-4" /></Link>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {(m.revenue.buckets.length ? m.revenue.buckets : [{ key: "academy", label: "Academy", orderCount: 0, lines: [] as RevenueLine[] }]).map((bucket, bi) => {
                            const lines = formatLines(bucket.lines);
                            return (
                                <div key={bucket.key} className={`rounded-2xl border p-5 ${BUCKET_TONE[bi % BUCKET_TONE.length]}`}>
                                    <div className="flex items-center justify-between gap-2 mb-4">
                                        <span className="text-sm font-semibold text-terminal-text">{bucket.label}</span>
                                        <span className="rounded-full bg-terminal-bg/60 px-2.5 py-0.5 text-xs text-terminal-muted">{bucket.orderCount} order{bucket.orderCount === 1 ? "" : "s"}</span>
                                    </div>
                                    <div className="space-y-2">
                                        {lines.map((l) => (
                                            <div key={l.currency} className="tabular-nums flex items-baseline justify-between">
                                                <span className="text-xs text-terminal-muted">{l.currency}</span>
                                                <span className={l.amount > 0 ? "text-lg font-semibold text-terminal-text" : "text-lg text-terminal-muted"}>{money(l.amount, l.currency)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="mt-5 pt-4 border-t border-terminal-border flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
                        <span className="font-medium text-terminal-muted">Platform total</span>
                        {totals.map((l) => (
                            <span key={l.currency} className="text-terminal-text"><span className="text-terminal-muted mr-2">{l.currency}</span><span className="font-semibold tabular-nums">{money(l.amount, l.currency)}</span></span>
                        ))}
                    </div>
                </Card>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <Card className="lg:col-span-2">
                    <div className="flex items-center justify-between mb-5">
                        <h3 className="text-base font-semibold text-terminal-text">Payments and operations</h3>
                        <span className="inline-flex items-center gap-1.5 text-xs text-terminal-muted"><span className="h-2 w-2 rounded-full bg-emerald-500" />Live</span>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                        {[
                            { k: "Open payments", v: num(m.payments.openPayments), bad: false },
                            { k: "Unmatched transfers", v: num(m.payments.unmatchedTransfers), bad: (m.payments.unmatchedTransfers ?? 0) > 0 },
                            { k: "Scan errors", v: num(m.payments.scanErrors), bad: (m.payments.scanErrors ?? 0) > 0 },
                            { k: "Networks live", v: m.payments.networks.length ? m.payments.networks.join(", ") : "—", bad: false },
                            ...(paymentsLive ? [{ k: "Last payment scan", v: ago(m.payments.lastScanAt), bad: scanStale }] : []),
                        ].map((r) => (
                            <div key={r.k} className={`flex items-center justify-between rounded-xl border px-4 py-3 ${r.bad ? "border-red-500/35 bg-red-500/10" : "border-terminal-border bg-terminal-bg/40"}`}>
                                <dt className="text-terminal-muted">{r.k}</dt>
                                <dd className={`tabular-nums font-semibold ${r.bad ? "text-red-600" : "text-terminal-text"}`}>{r.v}</dd>
                            </div>
                        ))}
                    </dl>
                </Card>

                <Card>
                    <h3 className="text-base font-semibold text-terminal-text mb-4">Quick actions</h3>
                    <div className="flex flex-col gap-2">
                        {quick.filter((q) => canAccess(role, q.section)).map((q) => (
                            <Link key={q.href} href={q.href} className="group flex items-center gap-3 rounded-xl border border-terminal-border px-3 py-2.5 hover:border-terminal-gold/50 hover:bg-terminal-bg/40 transition-colors">
                                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${q.tone}`}><Icon name={q.icon} className="h-[18px] w-[18px]" /></span>
                                <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-terminal-text">{q.label}</span><span className="block text-xs text-terminal-muted">{q.hint}</span></span>
                                <Icon name="arrow" className="h-4 w-4 text-terminal-muted opacity-0 transition group-hover:opacity-100" />
                            </Link>
                        ))}
                    </div>
                </Card>
            </div>

            {showAudit && (
                <Card padding="none">
                    <div className="px-5 py-4 border-b border-terminal-border flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-terminal-text">Audit log</h3>
                        <span className="rounded-full bg-terminal-gold/15 px-2.5 py-0.5 text-xs font-medium text-terminal-gold">Append-only · latest 10</span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="text-xs text-terminal-muted">
                                <tr>
                                    {["ID", "Actor", "Action", "Target", "Time"].map((h) => <th key={h} className="px-5 py-3 font-medium">{h}</th>)}
                                    <th className="px-5 py-3 font-medium text-right">IP</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-terminal-border">
                                {m.audit.rows.map((log) => (
                                    <tr key={log.id} className="hover:bg-terminal-surface/60">
                                        <td className="px-5 py-3 font-mono text-xs text-terminal-gold">{log.id.slice(0, 8)}</td>
                                        <td className="px-5 py-3">{log.actor}</td>
                                        <td className="px-5 py-3 font-medium text-terminal-text">{log.action}</td>
                                        <td className="px-5 py-3 text-terminal-muted">{log.target}</td>
                                        <td className="px-5 py-3 text-terminal-muted">{log.timestamp}</td>
                                        <td className="px-5 py-3 text-right text-terminal-muted">{log.ipAddress}</td>
                                    </tr>
                                ))}
                                {m.audit.rows.length === 0 && (
                                    <tr><td colSpan={6} className="px-5 py-10 text-center text-terminal-muted">{m.audit.ok ? "No audit events recorded yet." : "Audit log could not be loaded."}</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}
        </div>
    );
}
