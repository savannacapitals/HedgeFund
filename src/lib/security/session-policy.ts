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
