"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../../lib/supabase/client";
import BrandMark from "@/components/BrandMark";
import GoogleButton from "@/components/GoogleButton";
import { rememberNextPath, safeNextPath } from "@/lib/auth/next-path";

export default function RegisterPage() {
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [research, setResearch] = useState(true); // on by default; people can untick it
    const [next, setNext] = useState("/dashboard");
    const router = useRouter();
    const supabase = createClient();

    // Where to send them once the account exists (for example the membership checkout they were heading to)
    useEffect(() => {
        const n = safeNextPath(new URLSearchParams(window.location.search).get("next"));
        setNext(n);
        rememberNextPath(n); // survives Google sign-in and the confirmation email
    }, []);
    const wantsCheckout = next !== "/dashboard";

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        setNotice(null);

        try {
            const { data, error: signUpError } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        full_name: fullName,
                    },
                    // Confirmation link signs them in and carries on to where they were going (the sc-next cookie)
                    ...(wantsCheckout ? { emailRedirectTo: `${window.location.origin}/auth/callback` } : {}),
                },
            });

            if (signUpError) {
                setError(signUpError.message);
                setLoading(false);
                return;
            }

            // Research emails: asked for by the ticked box. A failure here never stops the sign-up.
            if (research) {
                fetch("/api/newsletter", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, page: "/register" }),
                }).catch(() => {});
            }

            // With email confirmation switched on, there is no session until the link is clicked
            if (!data.session) {
                setNotice(wantsCheckout ? "Account created. Check your email and click the confirmation link. You will be signed in and taken straight to checkout." : "Account created. Check your email and click the confirmation link, then sign in.");
                setLoading(false);
                return;
            }

            router.push(next);
            router.refresh();
        } catch (err: any) {
            setError(err.message || "An unexpected error occurred.");
            setLoading(false);
        }
    };

    return (
        <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-6 py-12 antialiased" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif' }}>
            <div className="w-full max-w-md p-8 rounded-3xl bg-terminal-surface border border-terminal-border">
                <div className="text-center mb-8">
                    <BrandMark height={120} centered className="mb-4" />
                    <h1 className="text-3xl font-semibold tracking-[-0.03em] text-terminal-text mt-1">Create an account</h1>
                    <p className="text-sm text-terminal-muted mt-2">One account for Academy, research and your dashboard</p>
                </div>

                {error && (
                    <div className="mb-4 p-3 rounded bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
                        {error}
                    </div>
                )}

                {notice && (
                    <div className="mb-4 p-3 rounded bg-terminal-emerald/10 border border-terminal-emerald/30 text-terminal-emerald text-xs">
                        {notice}
                    </div>
                )}

                <label className="flex items-start gap-3 mb-5 cursor-pointer text-sm text-terminal-text">
                    <input
                        type="checkbox"
                        checked={research}
                        onChange={(e) => setResearch(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--sc-gold,#d8b876)]"
                    />
                    <span>
                        Get our research by email
                        <span className="block text-xs text-terminal-muted mt-0.5">New reports and Kenya rates updates. Untick if you would rather not.</span>
                    </span>
                </label>

                <GoogleButton
                    onError={(m) => setError(m || null)}
                    onBeforeStart={() => {
                        document.cookie = research ? "sc-news=1; path=/; max-age=900; SameSite=Lax" : "sc-news=; path=/; max-age=0";
                    }}
                />

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm text-terminal-muted mb-2">Full name</label>
                        <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Brian Angwenyi"
                            className="w-full px-4 py-3 rounded-full bg-terminal-bg border border-terminal-border text-terminal-text placeholder-terminal-muted/50 text-sm focus:outline-none focus:border-terminal-emerald"
                        />
                    </div>

                    <div>
                        <label className="block text-sm text-terminal-muted mb-2">Email address</label>
                        <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@email.com"
                            className="w-full px-4 py-3 rounded-full bg-terminal-bg border border-terminal-border text-terminal-text placeholder-terminal-muted/50 text-sm focus:outline-none focus:border-terminal-emerald"
                        />
                    </div>

                    <div>
                        <label className="block text-sm text-terminal-muted mb-2">Password</label>
                        <input
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="••••••••••••"
                            className="w-full px-4 py-3 rounded-full bg-terminal-bg border border-terminal-border text-terminal-text placeholder-terminal-muted/50 text-sm focus:outline-none focus:border-terminal-emerald"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 rounded-full bg-terminal-gold text-terminal-bg font-semibold text-sm hover:bg-terminal-gold/90 transition-colors disabled:opacity-50 mt-2"
                    >
                        {loading ? "Creating account…" : "Create account"}
                    </button>
                </form>

                <p className="mt-4 text-center text-xs leading-5 text-terminal-muted">
                    By creating an account you agree to our{" "}
                    <Link href="/legal/terms" className="text-terminal-emerald underline underline-offset-2">Terms of use</Link> and{" "}
                    <Link href="/legal/privacy" className="text-terminal-emerald underline underline-offset-2">Privacy policy</Link>.
                </p>

                <div className="mt-6 text-center text-xs text-terminal-muted">
                    Already have an account?{" "}
                    <Link href={wantsCheckout ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="inline-block py-2 -my-2 text-terminal-emerald hover:underline">
                        Sign In
                    </Link>
                </div>
            </div>
        </div>
    );
}