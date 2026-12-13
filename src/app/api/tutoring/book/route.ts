import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getTutoringStatus } from "@/lib/tutoring/server";
import { TUTORING_PAGE } from "@/lib/tutoring/config";

export const dynamic = "force-dynamic";

// The ONLY place the booking link is used. The browser opens this URL; the server checks the member's month,
// then redirects to the Google Calendar booking page, so the link never ships in page code.
export async function GET(request: Request) {
    const origin = new URL(request.url).origin;
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.redirect(`${origin}/login`);

    const { membership } = await getTutoringStatus(user.id);
    if (!membership) return NextResponse.redirect(`${origin}${TUTORING_PAGE}`);

    const url = process.env.TUTORING_BOOKING_URL;
    if (!url || !/^https:\/\/(calendar\.google\.com|calendar\.app\.google)\//.test(url)) {
        console.error("TUTORING_BOOKING_URL is missing or is not a Google Calendar link.");
        return NextResponse.json({ error: "Booking is not open yet. Please contact support." }, { status: 503 });
    }
    const res = NextResponse.redirect(url);
    res.headers.set("Cache-Control", "no-store");
    return res;
}
