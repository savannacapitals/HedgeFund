import Link from "next/link";

export function NoAccess({ what }: { what: string }) {
    return (
        <div role="note" className="mx-auto max-w-xl rounded-lg border border-terminal-border bg-terminal-surface p-8 text-center">
            <h2 className="text-lg font-semibold text-terminal-text">Not part of your investment role</h2>
            <p className="mt-2 text-xs text-terminal-muted">Your investment role does not include {what}. Ask an investment administrator if you need it.</p>
            <Link href="/admin/investments" className="mt-5 inline-block text-xs text-terminal-gold hover:underline">← Investments overview</Link>
        </div>
    );
}

export function Unavailable({ children }: { children?: React.ReactNode }) {
    return (
        <div role="alert" className="mx-auto max-w-xl rounded-lg border border-terminal-gold/40 bg-terminal-surface p-8 text-center">
            <h2 className="text-lg font-semibold text-terminal-text">Investment database not available</h2>
            <p className="mt-2 text-xs leading-6 text-terminal-muted">
                {children || "The investment tables or functions could not be reached. Check that migrations 00018 to 00022 have been applied to this Supabase project."}
            </p>
        </div>
    );
}
