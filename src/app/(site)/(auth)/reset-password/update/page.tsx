"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordUpdatePage() {
    const router = useRouter();
    const supabase = useMemo(() => createClient(), []);

    const [status, setStatus] = useState<"checking" | "ready" | "invalid">("checking");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // The link in the email signs the user in for a moment so they can set a new password.
    // The Supabase client picks that up from the link automatically.
    useEffect(() => {
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            if (session && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN")) setStatus("ready");
        });

        supabase.auth.getSession().then(({ data }) => {
            if (data.session) setStatus("ready");
        });

        const timer = setTimeout(() => setStatus((s) => (s === "checking" ? "invalid" : s)), 5000);

        return () => {
            subscription.unsubscribe();
            clearTimeout(timer);
        };
    }, [supabase]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (password.length < 8) {
            setError("Use at least 8 characters.");
            return;
        }
        if (password !== confirm) {
            setError("The two passwords do not match.");
            return;
        }

        setLoading(true);
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) {
            setError(updateError.message);
            setLoading(false);
            return;
        }

        router.push("/dashboard");
        router.refresh();
    };

    return (
        <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-6 py-12 antialiased" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif' }}>
            <div className="w-full max-w-md p-8 rounded-3xl bg-terminal-surface border border-terminal-border">
                <div className="text-center mb-8">
                    <BrandMark height={96} centered className="mb-4" />
                    <h1 className="text-3xl font-semibold tracking-[-0.03em] text-terminal-text mt-1">Choose a new password</h1>
                </div>

                {status === "checking" && (
                    <p className="text-center text-xs text-terminal-muted">Checking your link…</p>
                )}

                {status === "invalid" && (
                    <div className="space-y-4 text-center">
                        <p className="text-xs text-red-400">
                            This reset link is invalid or has expired.
                        </p>
                        <Link href="/reset-password" className="inline-block py-2 -my-2 text-xs text-terminal-emerald hover:underline">
                            Request a new link &rarr;
                        </Link>
                    </div>
                )}

                {status === "ready" && (
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {error && (
                            <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                                {error}
                            </div>
                        )}
                        <div>
                            <label className="block text-sm text-terminal-muted mb-2">New password</label>
                            <input
                                type="password"
                                required
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full px-4 py-3 rounded-full bg-terminal-bg border border-terminal-border text-terminal-text text-sm focus:outline-none focus:border-terminal-emerald"
                            />
                        </div>
                        <div>
                            <label className="block text-sm text-terminal-muted mb-2">Confirm password</label>
                            <input
                                type="password"
                                required
                                autoComplete="new-password"
                                value={confirm}
                                onChange={(e) => setConfirm(e.target.value)}
                                className="w-full px-4 py-3 rounded-full bg-terminal-bg border border-terminal-border text-terminal-text text-sm focus:outline-none focus:border-terminal-emerald"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 rounded-full bg-terminal-gold text-terminal-bg font-semibold text-sm hover:bg-terminal-gold/90 transition-colors disabled:opacity-50"
                        >
                            {loading ? "Saving…" : "Save new password"}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
