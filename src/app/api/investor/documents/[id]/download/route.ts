// The database decides (accepted + investor_visible + own verified profile, or staff download permission) and audits.
// The logic is shared with the staff route so there is one implementation.
export { GET } from "@/app/api/admin/investments/documents/[id]/download/route";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
