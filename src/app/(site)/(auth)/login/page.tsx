"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import BrandMark from "@/components/BrandMark";
import GoogleButton from "@/components/GoogleButton";
import { oauthErrorMessage } from "@/lib/auth/oauth-errors";
import { rememberNextPath, safeNextPath } from "@/lib/auth/next-path";

export default function LoginPage() {
    const router = useRouter();
    const supabase = useMemo(() => createClient(), []);

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [needsConfirmation, setNeedsConfirmation] = useState(false);
    const [next, setNext] = useState("/dashboard");
    // On the investments site (invest.*) sign-in leads to the investor portal, so say so.
    const [onInvest, setOnInvest] = useState(false);
    useEffect(() => setOnInvest(window.location.hostname.startsWith("invest.")), []);

    // The Google callback sends people back here with ?error=... if something went wrong
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const message = oauthErrorMessage(params.get("error"));
        if (message) setError(message);
        if (params.get("reason") === "session_ended") {
            setNotice("You were signed out because this account was signed in on more devices than allowed. Each account can be used on up to two devices at a time. Sign in again to continue here.");
        }

        // Keep the destination (for example the membership checkout) through Google sign-in
        const n = safeNextPath(new URLSearchParams(window.location.search).get("next"));
        setNext(n);
        rememberNextPath(n);
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setNotice(null);
        setNeedsConfirmation(false);

        try {
            const { error: signInError } = await supabase.auth.signInWithPassword({
                email: email.trim(),
                password,
            });

            if (signInError) {
                const msg = signInError.message.toLowerCase();
                if (msg.includes("email not confirmed")) {
                    setNeedsConfirmation(true);
                    setError("Please confirm your email address first. Check your inbox for the confirmation link.");
                } else if (msg.includes("invalid login credentials")) {
                    setError("Incorrect email or password.");
                } else {
                    setError(signInError.message);
                }
                setLoading(false);
                return;
            }

            // Members: end this account's sessions on other devices (a shared login then works for one person at a time)
            await fetch("/api/auth/single-session", { method: "POST" }).catch(() => {});

            router.push(safeNextPath(new URLSearchParams(window.location.search).get("next")));
            router.refresh();
        } catch (err: any) {
            console.error("Sign-in failed:", err);
            setError("Could not reach the sign-in service. Check your connection and try again.");
            setLoading(false);
        }
    };

    const handleResend = async () => {
        setError(null);
        const { error: resendError } = await supabase.auth.resend({ type: "signup", email: email.trim() });
        if (resendError) setError(resendError.message);
        else setNotice("Confirmation email sent. Check your inbox (and spam folder).");
    };

    return (
        <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-6 py-12 antialiased" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif' }}>
            <div className="w-full max-w-md p-8 rounded-3xl bg-terminal-surface border border-terminal-border">
                <div className="text-center mb-8">
                    <BrandMark height={120} centered className="mb-4" />
                    <h1 className="text-3xl font-semibold tracking-[-0.03em] text-terminal-text mt-1">Sign in</h1>
                    <p className="text-sm text-terminal-muted mt-2">{onInvest ? "Investor portal" : "Academy, research and your dashboard"}</p>
                </div>

                {error && (
                    <div className="mb-4 p-3 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                        {error}
                        {needsConfirmation && (
                            <button type="button" onClick={handleResend} className="block mt-2 text-terminal-emerald hover:underline">
                                Resend confirmation email
                            </button>
                        )}
                    </div>
                )}
                {notice && (
                    <div className="mb-4 p-3 rounded bg-terminal-emerald/10 border border-terminal-emerald/30 text-terminal-emerald text-xs">
                        {notice}
                    </div>
                )}

                <GoogleButton onError={(m) => setError(m || null)} />

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-sm text-terminal-muted mb-2">Email address</label>
                        <input
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@email.com"
                            className="w-full px-4 py-3 rounded-full bg-terminal-bg border border-terminal-border text-terminal-text placeholder-terminal-muted/50 text-sm focus:outline-none focus:border-terminal-emerald"
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label className="text-sm text-terminal-muted">Password</label>
                            <Link href="/reset-password" className="inline-block py-2 -my-2 text-xs text-terminal-emerald hover:underline">
                                Forgot?
                            </Link>
                        </div>
                        <input
                            type="password"
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••••••"
                            className="w-full px-4 py-3 rounded-full bg-terminal-bg border border-terminal-border text-terminal-text placeholder-terminal-muted/50 text-sm focus:outline-none focus:border-terminal-emerald"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 rounded-full bg-terminal-gold text-terminal-bg font-semibold text-sm hover:bg-terminal-gold/90 transition-colors disabled:opacity-50"
                    >
                        {loading ? "Signing in…" : "Sign in"}
                    </button>
                </form>

                <div className="mt-6 text-center text-xs text-terminal-muted">
                    Don&apos;t have an account?{" "}
                    <Link href={next !== "/dashboard" ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="inline-block py-2 -my-2 text-terminal-emerald hover:underline">
                        Create one
                    </Link>
                </div>
            </div>
        </div>
    );
}
