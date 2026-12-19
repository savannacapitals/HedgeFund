"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import BrandMark from "@/components/BrandMark";
import { createClient } from "@/lib/supabase/client";

const LINKS = [
    { href: "/approach", label: "Approach" },
    { href: "/strategies", label: "Strategies" },
    { href: "/risk", label: "Risk" },
    { href: "/fee-calculator", label: "Fee calculator" },
    { href: "/investor-relations", label: "Investor relations" },
];

// Header of the investments site: its own navigation, its own sign-in, and a way back to the main site.
export default function InvestHeader({ mainUrl, disclosure }: { mainUrl: string; disclosure: string }) {
    const pathname = usePathname() || "/";
    const router = useRouter();
    const supabase = useMemo(() => createClient(), []);
    const [signedIn, setSignedIn] = useState(false);
    const [scrolled, setScrolled] = useState(false);
    const home = pathname === "/";

    // On the home page the header floats over the hero and turns solid once the visitor scrolls.
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 24);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);
    const solid = !home || scrolled;

    useEffect(() => {
        supabase.auth.getUser().then(({ data }) => setSignedIn(!!data.user));
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => setSignedIn(!!session));
        return () => subscription.unsubscribe();
    }, [supabase]);

    async function signOut() {
        await supabase.auth.signOut();
        setSignedIn(false);
        router.push("/");
        router.refresh();
    }

    const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
    const link = (on: boolean) =>
        `shrink-0 rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-terminal-gold ${on ? "text-terminal-text" : "text-terminal-muted hover:text-terminal-text"}`;

    return (
        <>
        <header className={`${home ? "fixed inset-x-0" : "sticky"} top-0 z-40 border-b transition-colors duration-300 ${solid ? "border-terminal-border bg-terminal-bg/90 backdrop-blur-md" : "border-transparent bg-gradient-to-b from-black/50 to-transparent"}`}>
            <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 sm:px-6">
                <Link href="/" className="flex shrink-0 items-center gap-2.5 py-3" aria-label="Savanna Investments home">
                    <BrandMark variant="tree" />
                    <span className="hidden text-sm font-semibold tracking-tight text-terminal-text sm:inline">Savanna Investments</span>
                </Link>
                <nav aria-label="Investments" className="hidden flex-1 items-center gap-1 md:flex">
                    {LINKS.map((l) => (
                        <Link key={l.href} href={l.href} className={link(active(l.href))} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>
                    ))}
                </nav>
                <div className="ml-auto flex items-center gap-1.5 text-sm sm:gap-2">
                    <a href={mainUrl} className="hidden px-2 py-2 text-terminal-muted hover:text-terminal-text lg:block">Savanna Capitals</a>
                    {signedIn ? (
                        <>
                            <Link href="/investor" className="px-2 py-2 text-terminal-muted hover:text-terminal-text">Investor portal</Link>
                            <button type="button" onClick={signOut} className="whitespace-nowrap rounded-full border border-terminal-border px-4 py-1.5 font-medium text-terminal-text hover:bg-terminal-surface">Sign out</button>
                        </>
                    ) : (
                        <Link href="/login" className="whitespace-nowrap rounded-full border border-terminal-border px-4 py-1.5 font-medium text-terminal-text hover:bg-terminal-surface">Sign in</Link>
                    )}
                </div>
            </div>
            <nav aria-label="Investments sections" className="border-t border-terminal-border md:hidden">
                <ul className="flex gap-1 overflow-x-auto px-4">
                    {LINKS.map((l) => (
                        <li key={l.href} className="shrink-0"><Link href={l.href} className={link(active(l.href))} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link></li>
                    ))}
                </ul>
            </nav>
        </header>
        {!home && (
            <aside aria-label="Important information" className="border-b border-terminal-border bg-terminal-surface px-6 py-2 text-center text-xs leading-5 text-terminal-muted">
                {disclosure}
            </aside>
        )}
        </>
    );
}
