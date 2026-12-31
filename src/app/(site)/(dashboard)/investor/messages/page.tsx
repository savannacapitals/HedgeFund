import Link from "next/link";
import { redirect } from "next/navigation";
import { NewConversation, ReplyForm } from "@/components/investor/MessageForms";
import { getInvestorSession } from "@/lib/investments/investor/server";
import { THREAD_STATUS_LABEL, officeLabel, unreadForInvestor } from "@/lib/investments/messages";
import { fmtDateTime } from "@/lib/investments/format";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Open to every investor profile linked to this login, including one still being verified. */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ thread?: string; new?: string }> }) {
    const s = await getInvestorSession();
    if (s.status === "anonymous") redirect("/login");
    if (s.status === "unavailable") return <p className="text-sm text-terminal-muted">We could not load your messages. Please try again shortly.</p>;
    if (s.state.kind === "not_linked") return <p className="text-sm text-terminal-muted">This login is not linked to an investor profile yet, so there is nobody to write to. Investor access is by invitation.</p>;
    const investorId = s.state.profile.id;
    const sp = await searchParams;
    const supabase = await createClient();
    const { data: threads } = await supabase.from("message_threads").select("id, office, subject, status, last_sender, last_message_at, investor_read_at").order("last_message_at", { ascending: false }).limit(100);
    const list = (threads as any[]) || [];
    const open = list.find((t) => t.id === sp.thread) || null;
    let messages: any[] = [];
    if (open) {
        const { data } = await supabase.from("thread_messages").select("id, sender_kind, body, created_at").eq("thread_id", open.id).order("id", { ascending: true }).limit(300);
        messages = (data as any[]) || [];
        if (unreadForInvestor(open)) await supabase.rpc("mark_thread_read", { p_thread: open.id });
    }
    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Messages</h1>
                <Link href="/investor/messages?new=1" className="rounded border border-terminal-border px-3 py-1.5 text-sm text-terminal-text hover:border-terminal-emerald">New message</Link>
            </div>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
                <ul className="divide-y divide-terminal-border rounded-xl border border-terminal-border bg-terminal-surface">
                    {list.length === 0 && <li className="p-4 text-sm text-terminal-muted">No messages yet. Start one with the office that can help.</li>}
                    {list.map((t) => (
                        <li key={t.id}>
                            <Link href={`/investor/messages?thread=${t.id}`} className={`block p-4 hover:bg-terminal-bg/40 ${open?.id === t.id ? "bg-terminal-bg/40" : ""}`}>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="truncate text-sm font-medium text-terminal-text">{t.subject}</span>
                                    {unreadForInvestor(t) && open?.id !== t.id && <span className="rounded-full bg-terminal-emerald px-2 text-xs font-semibold text-terminal-bg">New reply</span>}
                                </div>
                                <p className="mt-0.5 text-xs text-terminal-muted">{officeLabel(t.office)} · {THREAD_STATUS_LABEL[t.status] ?? t.status} · {fmtDateTime(t.last_message_at)}</p>
                            </Link>
                        </li>
                    ))}
                </ul>
                <div className="rounded-xl border border-terminal-border bg-terminal-surface p-5">
                    {open ? (
                        <div className="space-y-4">
                            <div>
                                <h2 className="text-lg font-semibold text-terminal-text">{open.subject}</h2>
                                <p className="text-xs text-terminal-muted">{officeLabel(open.office)} · {THREAD_STATUS_LABEL[open.status] ?? open.status}</p>
                            </div>
                            <ul className="space-y-3">
                                {messages.map((m) => (
                                    <li key={m.id} className={`rounded border px-3 py-2 text-sm ${m.sender_kind === "staff" ? "border-terminal-emerald/40 bg-terminal-emerald/5" : "border-terminal-border"}`}>
                                        <p className="mb-1 text-xs text-terminal-muted">{m.sender_kind === "staff" ? `Savanna Capitals, ${officeLabel(open.office)}` : "You"} · {fmtDateTime(m.created_at)}</p>
                                        <p className="whitespace-pre-wrap break-words text-terminal-text">{m.body}</p>
                                    </li>
                                ))}
                            </ul>
                            {open.status === "closed" ? <p className="text-sm text-terminal-muted">This conversation is closed. Start a new message if you need more help.</p> : <ReplyForm threadId={open.id} />}
                        </div>
                    ) : sp.new || list.length === 0 ? (
                        <NewConversation investorId={investorId} />
                    ) : (
                        <p className="text-sm text-terminal-muted">Choose a conversation to read it, or start a new message.</p>
                    )}
                </div>
            </div>
        </div>
    );
}
