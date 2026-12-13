import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getTutoringStatus } from "@/lib/tutoring/server";
import { tutoringPrice } from "@/lib/tutoring/config";

export const dynamic = "force-dynamic";

// Public: how many places are left, and (if signed in) whether this person already has a month.
export async function GET() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();
    const s = await getTutoringStatus(user?.id);
    return NextResponse.json(
        {
            signedIn: !!user,
            price: tutoringPrice(),
            capacity: s.capacity,
            spotsLeft: s.spotsLeft,
            full: s.full,
            membership: s.membership,
        },
        { headers: { "Cache-Control": "no-store" } }
    );
}
