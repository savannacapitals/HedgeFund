import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTutoringStatus } from "@/lib/tutoring/server";
import { tutoringPrice } from "@/lib/tutoring/config";

export const dynamic = "force-dynamic";

const RENEW_WINDOW_DAYS = 7;

// Starts a month of tutoring. The price and the places come from the server, never from the browser.
// The order then goes through the normal /checkout/<orderId> page.
export async function POST() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

    const admin = createAdminClient();
    const status = await getTutoringStatus(user.id);

    // A member can renew in the last week of their month; before that there is nothing to buy
    if (status.membership) {
        const daysLeft = (new Date(status.membership.endsAt).getTime() - Date.now()) / 86_400_000;
        if (daysLeft > RENEW_WINDOW_DAYS) {
            return NextResponse.json({ error: "Your month is already paid. You can renew in the last week." }, { status: 409 });
        }
    }

    if (!status.known) return NextResponse.json({ error: "Tutoring is not open for sign-up just yet. Please try again soon." }, { status: 503 });

    // Re-use an unpaid order from the last 24 hours so double clicks do not create duplicates
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: open } = await admin
        .from("orders")
        .select("id")
        .eq("user_id", user.id)
        .eq("kind", "tutoring")
        .eq("status", "pending")
        .gt("created_at", since)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    if (open) return NextResponse.json({ redirectTo: `/checkout/${open.id}` });

    // A renewing member already holds their place, so only newcomers are turned away when it is full
    if (!status.isMember && status.full) {
        return NextResponse.json({ error: "All places this month are taken.", full: true }, { status: 409 });
    }

    const price = tutoringPrice();
    const { data: order, error } = await admin
        .from("orders")
        .insert({
            user_id: user.id,
            kind: "tutoring",
            course_id: null,
            subtotal_amount: price,
            discount_amount: 0,
            total_amount: price,
            currency: "USD",
            status: "pending",
        })
        .select("id")
        .single();
    if (error || !order) {
        console.error("tutoring order insert failed:", error?.message);
        return NextResponse.json({ error: "Could not create the order. Please try again." }, { status: 500 });
    }

    // Two people can click for the last place at the same moment. The order of creation settles it.
    if (!status.isMember) {
        const { data: pos } = await admin.rpc("tutoring_order_position", { p_order: order.id });
        if (Number(pos) > status.capacity) {
            await admin.from("orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", order.id).eq("status", "pending");
            return NextResponse.json({ error: "All places this month are taken.", full: true }, { status: 409 });
        }
    }

    return NextResponse.json({ redirectTo: `/checkout/${order.id}` });
}
