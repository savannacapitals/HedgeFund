"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/** Top-right bell: shows how many contact messages are still new. Checks again every minute. */
export default function MessageBell() {
    const [unread, setUnread] = useState(0);

    useEffect(() => {
        let alive = true;
        const check = () =>
            fetch("/api/admin/messages/count", { cache: "no-store" })
                .then((r) => (r.ok ? r.json() : null))
                .then((j) => alive && j && setUnread(Number(j.unread) || 0))
                .catch(() => {});
        check();
        const t = setInterval(check, 60_000);
        const onFocus = () => check();
        window.addEventListener("focus", onFocus);
        return () => {
            alive = false;
            clearInterval(t);
            window.removeEventListener("focus", onFocus);
        };
    }, []);

    return (
        <Link href="/admin/messages" aria-label={unread ? `${unread} new messages` : "Messages"} className="relative flex h-9 w-9 items-center justify-center rounded-full border border-terminal-border text-terminal-muted transition-colors hover:text-terminal-text">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" aria-hidden="true">
                <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6.5H4c.5-1 2-2.5 2-6.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M10 19a2 2 0 0 0 4 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
            {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-none text-white tabular-nums">
                    {unread > 99 ? "99+" : unread}
                </span>
            )}
        </Link>
    );
}
