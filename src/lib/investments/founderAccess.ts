/**
 * Pure (unit-tested). Who may see the company's finances: one named person, who must also be an administrator and
 * must have passed two-step sign-in in this session. With no FOUNDER_EMAIL set, nobody may.
 */
export type FounderVerdict = "ok" | "two_step" | "no";

export function founderVerdict(f: { founderEmail: string | undefined; email: string | null | undefined; emailConfirmed: boolean; role: string | null | undefined; aal: string | null }): FounderVerdict {
    const wanted = f.founderEmail?.trim().toLowerCase();
    if (!wanted || !f.emailConfirmed || f.email?.trim().toLowerCase() !== wanted || f.role !== "administrator") return "no";
    return f.aal === "aal2" ? "ok" : "two_step";
}

/** The assurance level inside a Supabase access token. Only call this for a token Supabase has already verified. */
export function tokenAal(token: string | null | undefined): string | null {
    try {
        const body = JSON.parse(Buffer.from((token || "").split(".")[1], "base64url").toString("utf8"));
        return typeof body.aal === "string" ? body.aal : null;
    } catch {
        return null;
    }
}
