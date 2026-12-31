import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { InvestmentsApiError } from "./api";

/** SERVER ONLY. Shared plumbing for /api/admin/investments/*. */

export const isUuid = (v: unknown): v is string =>
    typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export interface InvestmentContext {
    supabase: Awaited<ReturnType<typeof createClient>>;
    userId: string;
    correlation: string;
}

/** Authenticates from the session cookie. Identity is never taken from the request body. */
export async function investmentContext(request: Request): Promise<InvestmentContext> {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new InvestmentsApiError("Please sign in.", 401);
    const supplied = request.headers.get("x-correlation-id");
    return { supabase, userId: user.id, correlation: isUuid(supplied) ? supplied : randomUUID() };
}

export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
    if (!(request.headers.get("content-type") || "").toLowerCase().includes("application/json")) {
        throw new InvestmentsApiError("Unsupported request.", 415);
    }
    if (Number(request.headers.get("content-length") || 0) > 32 * 1024) throw new InvestmentsApiError("Request too large.", 413);
    try {
        const body = await request.json();
        return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    } catch {
        throw new InvestmentsApiError("Invalid request.");
    }
}

export function str(v: unknown, max: number): string | null {
    if (typeof v !== "string") return null;
    const t = v.trim();
    // One character over the limit is kept on purpose, so the database rejects over-long input instead of silently truncating it.
    return t === "" ? null : t.slice(0, max + 1);
}

/** Maps a database error from one of our functions to a safe HTTP error. Messages we raise are written for staff and safe to show. */
export function dbFail(error: { code?: string; message?: string } | null | undefined): never {
    const code = error?.code || "";
    const message = error?.message || "";
    if (code === "42501") throw new InvestmentsApiError(message || "You do not have access to this.", 403);
    if (code === "P0002") throw new InvestmentsApiError(message || "Not found.", 404);
    if (code === "22023") throw new InvestmentsApiError(message || "That is not allowed.", 422);
    if (code === "23505") throw new InvestmentsApiError(message || "That already exists.", 409);
    if (code === "PGRST202" || code === "42883" || code === "42P01") {
        throw new InvestmentsApiError("The investment database is not set up yet. Apply migrations 00018 to 00022.", 503);
    }
    console.error("Investments database error:", code, message);
    throw new InvestmentsApiError("Something went wrong. Please try again.", 500);
}

/** Calls a SECURITY DEFINER function as the signed-in user, so the database makes the permission decision. */
export async function callRpc<T = unknown>(ctx: InvestmentContext, fn: string, args: Record<string, unknown>, opts: { noCorrelation?: boolean } = {}): Promise<T> {
    const { data, error } = await ctx.supabase.rpc(fn, opts.noCorrelation ? args : { ...args, p_correlation: ctx.correlation });
    if (error) dbFail(error);
    return data as T;
}
