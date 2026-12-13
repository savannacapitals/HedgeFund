"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi, btnCls, primaryBtnCls, shortDate } from "@/lib/admin/client";

const FILTERS = ["new", "read", "replied", "archived", "all"];

export default function MessagesPage() {
    const [filter, setFilter] = useState("new");
    const [messages, setMessages] = useState<any[]>([]);
    const [unread, setUnread] = useState(0);
    const [openId, setOpenId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        try {
            const j = await adminApi(`/api/admin/messages${filter !== "all" ? `?status=${filter}` : ""}`);
            setMessages(j.messages);
            setUnread(j.unread);
            setError(null);
        } catch (e: any) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [filter]);
    useEffect(() => { setLoading(true); load(); }, [load]);

    async function act(id: string, action: string) {
        try {
            await adminApi("/api/admin/messages", { id, action });
            await load();
        } catch (e: any) {
            setError(e.message);
        }
    }

    function open(m: any) {
        setOpenId(openId === m.id ? null : m.id);
        if (m.status === "new") act(m.id, "read");
    }

    return (
        <div className="space-y-6">
            <div className="border-b border-terminal-border pb-6">
                <p className="text-xs text-terminal-gold mb-1">Administration · MESSAGES</p>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-terminal-text">Messages</h2>
                <p className="text-xs text-terminal-muted mt-2">Sent from the Contact button on the public site. {unread > 0 ? `${unread} new.` : "No new messages."}</p>
            </div>
            {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">{error}</div>}

            <div className="flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                    <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-full text-xs border ${filter === f ? "bg-terminal-gold text-terminal-bg border-terminal-gold font-bold" : "border-terminal-border text-terminal-muted hover:text-terminal-text"}`}>
                        {f.toUpperCase()}
                    </button>
                ))}
            </div>

            {loading ? <p className="text-xs text-terminal-muted">Loading…</p> : messages.length === 0 ? (
                <p className="text-xs text-terminal-muted">No messages here.</p>
            ) : (
                <ul className="space-y-3">
                    {messages.map((m) => (
                        <li key={m.id} className="rounded-2xl border border-terminal-border bg-terminal-surface text-xs">
                            <button onClick={() => open(m)} className="flex w-full items-start justify-between gap-4 p-4 text-left" aria-expanded={openId === m.id}>
                                <span className="min-w-0">
                                    <span className="flex items-center gap-2">
                                        {m.status === "new" && <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-label="New" />}
                                        <span className="font-semibold text-terminal-text">{m.name}</span>
                                        <span className="truncate text-terminal-muted">{m.email}</span>
                                    </span>
                                    <span className={`mt-1 block text-terminal-muted ${openId === m.id ? "" : "line-clamp-1"}`}>{m.message}</span>
                                </span>
                                <span className="shrink-0 text-right text-terminal-muted">
                                    <span className="block">{shortDate(m.created_at)}</span>
                                    <span className="block">{m.status}</span>
                                </span>
                            </button>
                            {openId === m.id && (
                                <div className="border-t border-terminal-border p-4">
                                    <p className="whitespace-pre-wrap leading-5 text-terminal-text">{m.message}</p>
                                    <p className="mt-3 text-terminal-muted">
                                        {m.page ? `Sent from ${m.page}` : "Sent from the site"}
                                        {m.user_id ? " · signed-in account" : " · not signed in"}
                                    </p>
                                    <div className="mt-4 flex flex-wrap gap-2">
                                        <a className={primaryBtnCls} href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your message to Savanna Capitals")}`} onClick={() => act(m.id, "replied")}>Reply by email</a>
                                        {m.status !== "replied" && <button className={btnCls} onClick={() => act(m.id, "replied")}>Mark replied</button>}
                                        {m.status !== "new" && <button className={btnCls} onClick={() => act(m.id, "unread")}>Mark as new</button>}
                                        {m.status !== "archived" && <button className={btnCls} onClick={() => act(m.id, "archive")}>Archive</button>}
                                    </div>
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
