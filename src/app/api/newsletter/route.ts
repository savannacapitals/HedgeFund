import { NextResponse } from "next/server";
import { addSubscriber, EMAIL_PATTERN } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";


const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Adds an address to the research update list.
export async function POST(request: Request) {
    const body: any = await request.json().catch(() => null);
    if (!body) return reply({ error: "Please try again." }, 400);

    // Hidden field that people never see: if it is filled in, a bot did it. Pretend it worked.
    if (typeof body.website === "string" && body.website.trim()) return reply({ ok: true });

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) return reply({ error: "Please enter a valid email address." }, 400);
    let page: string | null = typeof body.page === "string" ? body.page.trim().slice(0, 200) : null;
    if (page && !page.startsWith("/")) page = null;

    try {
        if ((await addSubscriber(email, page, request.headers)) === "throttled") {
            return reply({ error: "Too many signups from this connection. Please try again later." }, 429);
        }
        return reply({ ok: true });
    } catch (err: any) {
        console.error("Newsletter signup failed (has migration 00039 been run?):", err?.message || err);
        return reply({ error: "We could not sign you up just now. Please try again soon." }, 500);
    }
}
