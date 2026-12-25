/**
 * Reads what Supabase adds to the address after someone opens a confirmation link.
 * Success is only claimed when Supabase actually sent a sign-up session back; anything else is "unknown".
 */
export type ConfirmState = "confirmed" | "failed" | "unknown";

export function confirmState(hash: string, search: string): ConfirmState {
    const fragment = new URLSearchParams(hash.replace(/^#/, ""));
    const query = new URLSearchParams(search);
    if ([fragment, query].some((p) => p.has("error") || p.has("error_code"))) return "failed";
    return fragment.get("type") === "signup" && !!fragment.get("access_token") ? "confirmed" : "unknown";
}
