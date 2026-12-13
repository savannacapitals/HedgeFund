/** Staff may work from several devices at once; the one-device rule is for member (learner) accounts. */
export const STAFF_ROLES_EXEMPT = ["researcher", "editor", "administrator", "finance_operator"] as const;

export function shouldEnforceSingleSession(role: string | null | undefined): boolean {
    return !(STAFF_ROLES_EXEMPT as readonly string[]).includes(role ?? "");
}

/** How long after the visitor presses "Sign out" a sign-out event still counts as their own choice (covers other open tabs). */
export const MANUAL_SIGNOUT_WINDOW_MS = 15_000;

export function wasManualSignOut(flagValue: string | null, now = Date.now()): boolean {
    const t = Number(flagValue);
    return Number.isFinite(t) && t > 0 && now - t >= 0 && now - t < MANUAL_SIGNOUT_WINDOW_MS;
}

/** How many devices a member account may be signed in on at once. */
export const MAX_MEMBER_SESSIONS = 2;

/** Reads the session id out of a Supabase access token (a JWT). Only used after the user has been verified with Supabase. */
export function sessionIdFromAccessToken(token: string | null | undefined): string | null {
    if (!token) return null;
    try {
        const payload = token.split(".")[1];
        if (!payload) return null;
        const json = JSON.parse(Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
        const id = json?.session_id;
        return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
    } catch {
        return null;
    }
}
