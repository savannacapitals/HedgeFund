"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordRequestPage() {
    const supabase = useMemo(() => createClient(), []);
    const [email, setEmail] = useState("");
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
            redirectTo: `${window.location.origin}/reset-password/update`,
        });

        if (resetError) {
            setError(resetError.message);
            setLoading(false);
            return;
        }

        // Same message whether or not the email has an account, so nobody can probe for accounts
        setSent(true);
        setLoading(false);
    };

    return (
        <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-6 py-12 antialiased" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif' }}>
            <div className="w-full max-w-md p-8 rounded-3xl bg-terminal-surface border border-terminal-border">
                <div className="text-center mb-8">
                    <BrandMark height={96} centered className="mb-4" />
                    <h1 className="text-3xl font-semibold tracking-[-0.03em] text-terminal-text mt-1">Reset your password</h1>
                    <p className="text-sm text-terminal-muted mt-2">We will email you a link to choose a new one.</p>
                </div>

                {sent ? (
                    <div className="p-3 rounded bg-terminal-emerald/10 border border-terminal-emerald/30 text-terminal-emerald text-xs">
                        If an account exists for that email, a reset link is on its way. Check your inbox and spam folder.
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-5">
                        {error && (
                            <div className="p-3 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                                {error}
                            </div>
                        )}
                        <div>
                            <label className="block text-sm text-terminal-muted mb-2">Email address</label>
                            <input
                                type="email"
                                required
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="analyst@institution.com"
                                className="w-full px-4 py-3 rounded-full bg-terminal-bg border border-terminal-border text-terminal-text placeholder-terminal-muted/50 text-sm focus:outline-none focus:border-terminal-emerald"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3 rounded-full bg-terminal-gold text-terminal-bg font-semibold text-sm hover:bg-terminal-gold/90 transition-colors disabled:opacity-50"
                        >
                            {loading ? "Sending…" : "Send reset link"}
                        </button>
                    </form>
                )}

                <div className="mt-6 text-center text-xs text-terminal-muted">
                    <Link href="/login" className="inline-block py-2 -my-2 text-terminal-emerald hover:underline">
                        &larr; Back to sign in
                    </Link>
                </div>
            </div>
        </div>
    );
}
