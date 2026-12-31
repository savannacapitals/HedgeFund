import Link from "next/link";
import { notFound } from "next/navigation";
import { NoAccess } from "@/components/investments/admin/NoAccess";
import { Pill, Section } from "@/components/investments/admin/ui";
import ActionForm from "@/components/investments/admin/fa/ActionForm";
import { can } from "@/lib/investments/permissions/investmentPermissions";
import { listMessageThreads, listThreadMessages, pageAccess, threadInvestorNames } from "@/lib/investments/services/reportService";
import { fmtDateTime, short } from "@/lib/investments/format";
import { MESSAGE_OFFICES, officeLabel } from "@/lib/investments/messages";

export const dynamic = "force-dynamic";

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ thread?: string; show?: string }> }) {
    const p = await pageAccess("messages_investor_relations");
    if (!p) return notFound();
    const mine = MESSAGE_OFFICES.filter((o) => can(p.access, `messages_${o}` as any, "read"));
    if (mine.length === 0) return <NoAccess what="investor messages" />;
    const sp = await searchParams;
    const [threads, names] = await Promise.all([listMessageThreads(), threadInvestorNames()]);
    const who = (id: string) => names[id] || short(id);
    const waiting = (t: any) => t.last_sender === "investor" && t.status !== "closed";
    const showClosed = sp.show === "all";
    const rows = threads.data.filter((t) => showClosed || t.status !== "closed");
    const open = threads.data.find((t) => t.id === sp.thread) || null;
    const messages = open ? await listThreadMessages(open.id) : null;
    const canReply = open ? can(p.access, `messages_${open.office}` as any, "reply") : false;

    return (
        <div className="space-y-6">
            <p className="text-xs text-terminal-muted">Investors write to one of three offices, and you see the offices your role covers: {mine.map(officeLabel).join(", ")}. Replies reach the investor in the app and in their portal on the website, and they get a phone notification that never carries the message. Never ask an investor for a password, PIN, one-time code or card number.</p>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
                <Section title={showClosed ? "All conversations" : "Open conversations"} aside={<Link href={showClosed ? "/admin/investments/messages" : "/admin/investments/messages?show=all"} className="text-xs text-terminal-gold">{showClosed ? "Hide closed" : "Show closed"}</Link>}>
                    {rows.length === 0 ? <p className="text-sm text-terminal-muted">No conversations yet.</p> : (
                        <ul className="divide-y divide-terminal-border">
                            {rows.map((t) => (
                                <li key={t.id}>
                                    <Link href={`/admin/investments/messages?thread=${t.id}${showClosed ? "&show=all" : ""}`} className={`block px-1 py-3 hover:bg-terminal-bg/40 ${open?.id === t.id ? "bg-terminal-bg/40" : ""}`}>
                                        <div className="flex items-center justify-between gap-3">
                                            <span className="truncate text-sm font-medium text-terminal-text">{t.subject}</span>
                                            {waiting(t) ? <Pill tone="warn">Needs a reply</Pill> : t.status === "closed" ? <Pill>Closed</Pill> : <Pill tone="good">Answered</Pill>}
                                        </div>
                                        <p className="mt-0.5 text-xs text-terminal-muted">{who(t.investor_profile_id)} · {officeLabel(t.office)} · {fmtDateTime(t.last_message_at)}</p>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>

                <Section title={open ? open.subject : "Conversation"}>
                    {!open || !messages ? <p className="text-sm text-terminal-muted">Choose a conversation to read it.</p> : (
                        <div className="space-y-4">
                            <p className="text-xs text-terminal-muted">{who(open.investor_profile_id)} · {officeLabel(open.office)} · started {fmtDateTime(open.created_at)}</p>
                            <ul className="space-y-3">
                                {messages.data.map((m) => (
                                    <li key={m.id} className={`rounded border px-3 py-2 text-sm ${m.sender_kind === "staff" ? "border-terminal-gold/40 bg-terminal-gold/5" : "border-terminal-border"}`}>
                                        <p className="mb-1 text-xs text-terminal-muted">{m.sender_kind === "staff" ? "Savanna Capitals" : who(open.investor_profile_id)} · {fmtDateTime(m.created_at)}</p>
                                        <p className="whitespace-pre-wrap break-words text-terminal-text">{m.body}</p>
                                    </li>
                                ))}
                            </ul>
                            {canReply && open.status !== "closed" && <ActionForm action="reply_to_thread" hidden={{ threadId: open.id }} submitLabel="Send reply" />}
                            {canReply && (
                                <ActionForm action="set_thread_status" hidden={{ threadId: open.id, status: open.status === "closed" ? "open" : "closed" }} submitLabel={open.status === "closed" ? "Reopen conversation" : "Close conversation"} confirm={open.status === "closed" ? undefined : "Close this conversation? The investor can start a new one."} />
                            )}
                        </div>
                    )}
                </Section>
            </div>
        </div>
    );
}
