"use client";

import { ACTIONS, type ActionKey } from "@/lib/investments/actions";
import { Feedback, btn, btnDanger, btnPrimary, useAction } from "../ui";

/**
 * One-click action for a table row (approve, post, publish, ...). Calls the single guarded route.
 * `prompt` asks for a note or reason first. The database still decides whether the signed-in person is allowed:
 * the button is only a convenience.
 */
export default function ActionButton({
    action, body, label, tone = "default", prompt, confirm,
}: {
    action: ActionKey; body: Record<string, unknown>; label: string; tone?: "default" | "primary" | "danger";
    prompt?: { field: string; question: string; required?: boolean }; confirm?: string;
}) {
    const a = useAction();
    const cls = tone === "primary" ? btnPrimary : tone === "danger" ? btnDanger : btn;
    return (
        <span className="inline-flex flex-col">
            <button
                type="button"
                className={cls}
                disabled={a.busy}
                onClick={async () => {
                    const payload = { ...body };
                    if (prompt) {
                        const v = window.prompt(prompt.question);
                        if (v === null) return;
                        if (prompt.required && !v.trim()) { a.setError("A reason is required."); return; }
                        payload[prompt.field] = v;
                    }
                    await a.run(`/api/admin/investments/fa/${action}`, payload, { confirm, success: ACTIONS[action].success });
                }}
            >
                {a.busy ? "Working…" : label}
            </button>
            <Feedback error={a.error} notice={a.notice} />
        </span>
    );
}
