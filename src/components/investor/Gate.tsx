import Link from "next/link";
import { redirect } from "next/navigation";
import { getInvestorSession } from "@/lib/investments/investor/server";
import AdminProfileButton from "@/components/investor/AdminProfileButton";
import { getStaffAccess } from "@/lib/auth/staff";
import { VERIFICATION_COPY, type ProfileRow } from "@/lib/investments/investor/state";

export const FUND_NAME = "Savanna Strategic Opportunities Fund";

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div className="mx-auto max-w-xl rounded-2xl border border-terminal-border bg-terminal-surface p-6 text-center">
            <h2 className="mb-2 text-lg font-bold text-terminal-text">{title}</h2>
            <div className="space-y-2 text-xs leading-relaxed text-terminal-muted">{children}</div>
        </div>
    );
}

/**
 * Administrators who have no investor profile (or are not verified) are offered their own internal profile instead of the
 * usual blocks. Nothing is shown from other investors: an administrator's database access spans every investor, so it must
 * never be presented as one person's holdings. Only once the admin has their own linked, verified profile do the pages load.
 */
export async function adminPreview(): Promise<React.ReactNode | null> {
    const staff = await getStaffAccess(["administrator"]);
    if (staff.status !== "ok") return null;
    return (
        <Panel title="Open your own investor portal">
            <p>You are signed in as an administrator. You can set up your own investor profile for this login without the review and approval steps that apply to investors.</p>
            <p>It is marked as an internal administrator profile, it is recorded in the audit log, and it holds no investor records. Holdings only appear if units are issued to it through the normal approved process.</p>
            <div className="flex justify-center pt-2"><AdminProfileButton /></div>
            <p><a className="text-terminal-emerald" href="/admin/investments">Manage investors in the admin area</a></p>
        </Panel>
    );
}

/**
 * Server-side guard used by every investor page. Returns the verified profile, or the node to render instead.
 */
export async function requireInvestor(): Promise<{ profile: ProfileRow; blocked?: undefined } | { profile?: undefined; blocked: React.ReactNode }> {
    const s = await getInvestorSession();
    if (s.status === "anonymous") redirect("/login");
    if (s.status === "unavailable") return { blocked: <Panel title="Temporarily unavailable"><p>We could not load your investor records. Please try again shortly.</p></Panel> };
    const st = s.state;
    if (st.kind === "not_linked" || st.kind === "not_verified") {
        const preview = await adminPreview();
        if (preview) return { blocked: preview };
    }
    if (st.kind === "not_linked") return { blocked: <Panel title="No investor profile yet"><p>This login is not linked to an investor profile. Investor access is by invitation after verification.</p><p><Link className="text-terminal-emerald" href="/investments">About the fund</Link></p></Panel> };
    if (st.kind === "not_verified") return { blocked: <Panel title="Verification in progress"><p>{VERIFICATION_COPY[st.profile.verification_status] || "Your verification is not complete."}</p><p>Holdings, performance and statements appear here once you are verified and the fund is operational.</p><p><Link className="text-terminal-emerald" href="/investor/verification">Send your verification documents</Link></p></Panel> };
    return { profile: st.profile };
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
    return <Panel title={title}>{children}</Panel>;
}

export function NotOperational() {
    return (
        <Empty title="Nothing to show yet">
            <p>{FUND_NAME} is proposed and has not started operating. There are no holdings, transactions or performance figures for your account.</p>
            <p>When the fund is authorised and operational, your verified records will appear here. We never show illustrative or projected figures.</p>
        </Empty>
    );
}
