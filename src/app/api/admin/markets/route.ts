import { revalidatePath } from "next/cache";
import { HttpError, requireRole, ok, fail, dbError, text } from "@/lib/admin/api";
import { SECTION_ROLES } from "@/lib/auth/roles";
import { logAudit } from "@/lib/admin/audit";
import { parseNumber, parsePoints } from "@/lib/markets/model";

export const dynamic = "force-dynamic";

const UNITS = ["%", "KES", ""];

function link(value: unknown) {
    const url = text(value, "Source link", { max: 500 });
    if (url && !/^https?:\/\//i.test(url)) throw new HttpError("The source link must start with https:// or http://.");
    return url || null;
}

// Editors and administrators: figures and charts shown on /markets.
export async function GET() {
    try {
        const { admin } = await requireRole(SECTION_ROLES.markets);
        const [i, c] = await Promise.all([
            admin.from("market_indicators").select("*").order("position").order("label"),
            admin.from("market_charts").select("*").order("created_at", { ascending: false }).limit(100),
        ]);
        if (i.error) throw dbError(i.error);
        if (c.error) throw dbError(c.error);
        return ok({ indicators: i.data ?? [], charts: c.data ?? [] });
    } catch (err) {
        return fail(err);
    }
}

export async function POST(request: Request) {
    try {
        const { admin, userId } = await requireRole(SECTION_ROLES.markets);
        const body = await request.json().catch(() => ({}));
        const id = typeof body.id === "string" ? body.id : "";
        let target = id;

        if (body.action === "deleteIndicator" || body.action === "deleteChart") {
            if (!id) throw new HttpError("Nothing selected.");
            const table = body.action === "deleteChart" ? "market_charts" : "market_indicators";
            const { error } = await admin.from(table).delete().eq("id", id);
            if (error) throw dbError(error);
        } else if (body.action === "saveIndicator") {
            const value = parseNumber(body.value);
            if (value === null) throw new HttpError("Enter the value as a number, for example 12.5.");
            const asOf = text(body.as_of, "Date", { max: 10, required: true });
            if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(Date.parse(asOf))) throw new HttpError("Choose the date of this figure.");
            if (!UNITS.includes(body.unit)) throw new HttpError("Choose a unit.");
            const row: Record<string, unknown> = {
                label: text(body.label, "Name", { max: 80, required: true }),
                value,
                unit: body.unit,
                as_of: asOf,
                source_name: text(body.source_name, "Source", { max: 100, required: true }),
                source_url: link(body.source_url),
                comment: text(body.comment, "Comment", { max: 400 }) || null,
                position: Math.trunc(parseNumber(body.position) ?? 0),
                updated_at: new Date().toISOString(),
            };
            if (id) {
                const { data: old, error } = await admin.from("market_indicators").select("value, unit, as_of").eq("id", id).maybeSingle();
                if (error) throw dbError(error);
                if (!old) throw new HttpError("That figure no longer exists.", 404);
                // A newer date makes the old reading the "previous" one. A correction on the same date leaves it alone.
                if (old.unit !== row.unit) Object.assign(row, { previous_value: null, previous_as_of: null });
                else if (asOf > old.as_of) Object.assign(row, { previous_value: old.value, previous_as_of: old.as_of });
                else if (asOf < old.as_of) Object.assign(row, { previous_value: null, previous_as_of: null });
            }
            const q = id ? admin.from("market_indicators").update(row).eq("id", id) : admin.from("market_indicators").insert(row);
            const { error } = await q;
            if (error) throw dbError(error);
            target = String(row.label);
        } else if (body.action === "saveChart") {
            const { points, error: pointError } = parsePoints(String(body.points ?? ""));
            if (pointError) throw new HttpError(pointError);
            if (!UNITS.includes(body.unit)) throw new HttpError("Choose a unit.");
            const published = body.published === true;
            const row: Record<string, unknown> = {
                title: text(body.title, "Title", { max: 110, required: true }),
                takeaway: text(body.takeaway, "Takeaway", { max: 400, required: true }),
                kind: body.kind === "line" ? "line" : "bar",
                unit: body.unit,
                points,
                source_name: text(body.source_name, "Source", { max: 100, required: true }),
                source_url: link(body.source_url),
                published,
            };
            if (String(row.title).length < 5 || String(row.takeaway).length < 5) throw new HttpError("The title and takeaway need at least 5 characters.");
            if (id) {
                const { data: old, error } = await admin.from("market_charts").select("published_at").eq("id", id).maybeSingle();
                if (error) throw dbError(error);
                if (!old) throw new HttpError("That chart no longer exists.", 404);
                if (published && !old.published_at) row.published_at = new Date().toISOString();
            } else if (published) row.published_at = new Date().toISOString();
            const q = id ? admin.from("market_charts").update(row).eq("id", id) : admin.from("market_charts").insert(row);
            const { error } = await q;
            if (error) throw dbError(error);
            target = String(row.title);
        } else {
            throw new HttpError("Unknown action.");
        }

        await logAudit(admin, { actorId: userId, action: `markets.${body.action}`, target });
        revalidatePath("/markets", "layout");
        return ok({ ok: true });
    } catch (err) {
        return fail(err);
    }
}
