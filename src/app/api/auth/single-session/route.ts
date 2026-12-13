import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enforceSingleSession } from "@/lib/auth/single-session";

// Called by the sign-in page right after a password sign-in (Google sign-in does the same inside /auth/callback).
export async function POST() {
    const supabase = await createClient();
    await enforceSingleSession(supabase);
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
