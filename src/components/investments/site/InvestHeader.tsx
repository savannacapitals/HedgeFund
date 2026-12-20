"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import BrandMark from "@/components/BrandMark";
import ThemeToggle from "@/components/ThemeToggle";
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
    const [menuOpen, setMenuOpen] = useState(false);
    const menuButton = useRef<HTMLButtonElement>(null);
    const closeMenu = useCallback((returnFocus = false) => {
        setMenuOpen(false);
        if (returnFocus) menuButton.current?.focus();
    }, []);

    // Close after navigating; Escape closes; the page behind does not scroll while the menu is open.
    useEffect(() => { setMenuOpen(false); }, [pathname]);
    useEffect(() => {
        if (!menuOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeMenu(true); };
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        document.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = previous;
            document.removeEventListener("keydown", onKey);
        };
    }, [menuOpen, closeMenu]);

    // On the home page the header floats over the hero and turns solid once the visitor scrolls.
    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 24);
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
        return () => window.removeEventListener("scroll", onScroll);
    }, []);
    const solid = !home || scrolled || menuOpen;
    // At the very top of the home page only the logo, name and Menu button float over the picture; the rest appears once scrolled.
    const minimal = home && !scrolled;
    const dark = minimal && !menuOpen;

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
        <header className={`${dark ? "inv-dark" : ""} ${home ? "fixed inset-x-0" : "sticky"} top-0 z-40 border-b transition-colors duration-300 ${solid ? "border-terminal-border bg-terminal-bg/80 backdrop-blur-md" : "border-transparent bg-transparent"}`}>
            <div className="mx-auto flex h-14 max-w-7xl items-center gap-4 px-4 sm:px-6 md:h-auto">
                <Link href="/" className={`flex shrink-0 items-center gap-2.5 ${minimal ? "md:py-5" : "md:py-3"}`} aria-label="Savanna Investments home">
                    <BrandMark variant="tree" height={34} className="md:!h-[52px]" />
                    <span className={`${minimal ? "inline" : "hidden sm:inline"} text-sm font-semibold tracking-tight text-terminal-text`}>Savanna Investments</span>
                </Link>
                <nav aria-label="Investments" className={`flex-1 items-center gap-1 ${minimal ? "hidden" : "hidden md:flex inv-nav-in"}`}>
                    {LINKS.map((l) => (
                        <Link key={l.href} href={l.href} className={link(active(l.href))} aria-current={active(l.href) ? "page" : undefined}>{l.label}</Link>
                    ))}
                </nav>
                <div className="ml-auto flex items-center gap-1.5 text-sm sm:gap-2">
                    <a href={mainUrl} className={`px-2 py-2 text-terminal-muted hover:text-terminal-text ${minimal ? "hidden" : "hidden lg:block"}`}>Savanna Capitals</a>
                    {signedIn ? (
                        <>
                            <Link href="/investor" className={`px-2 py-2 text-terminal-muted hover:text-terminal-text ${minimal ? "hidden" : "hidden md:block"}`}>Investor portal</Link>
                            <button type="button" onClick={signOut} className={`whitespace-nowrap rounded-full border border-terminal-border px-4 py-1.5 font-medium text-terminal-text hover:bg-terminal-surface ${minimal ? "hidden" : "hidden md:block"}`}>Sign out</button>
                        </>
                    ) : (
                        <Link href="/login" className={`whitespace-nowrap rounded-full border border-terminal-border px-4 py-1.5 font-medium text-terminal-text hover:bg-terminal-surface ${minimal ? "hidden" : ""}`}>Sign in</Link>
                    )}
                    <ThemeToggle />
                    <button
                        ref={menuButton}
                        type="button"
                        className="inv-menu-btn"
                        data-minimal={minimal}
                        aria-expanded={menuOpen}
                        aria-controls="invest-menu"
                        aria-label={menuOpen ? "Close menu" : "Open menu"}
                        onClick={() => setMenuOpen((v) => !v)}
                    >
                        <span className="inv-menu-label" aria-hidden="true">Menu</span>
                        <span className="inv-menu-ico" aria-hidden="true"><span className="inv-menu-icon" data-open={menuOpen} /></span>
                    </button>
                </div>
            </div>
        </header>

        {/* Full-screen menu: large tap targets, sign-in in reach, no sideways scrolling. Opened from the Menu button. */}
        <div id="invest-menu" className="inv-sheet" data-open={menuOpen} role="dialog" aria-modal="true" aria-label="Menu" inert={!menuOpen}>
            <nav aria-label="Investments sections" className="inv-sheet-body">
                <ul>
                    {LINKS.map((l, i) => (
                        <li key={l.href} style={{ "--i": i } as React.CSSProperties}>
                            <Link href={l.href} className="inv-sheet-link" aria-current={active(l.href) ? "page" : undefined}>
                                <span>{l.label}</span>
                                <svg aria-hidden="true" viewBox="0 0 8 14" width="8" height="14" fill="none"><path d="m1 1 6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                            </Link>
                        </li>
                    ))}
                </ul>
                <div className="inv-sheet-actions" style={{ "--i": LINKS.length } as React.CSSProperties}>
                    {signedIn ? (
                        <>
                            <Link href="/investor" className="inv-btn inv-btn-primary justify-center">Investor portal</Link>
                            <button type="button" onClick={signOut} className="inv-btn inv-btn-ghost justify-center">Sign out</button>
                        </>
                    ) : (
                        <>
                            <Link href="/login" className="inv-btn inv-btn-primary justify-center">Sign in</Link>
                            <Link href="/investor-relations" className="inv-btn inv-btn-ghost justify-center">Make an enquiry</Link>
                        </>
                    )}
                    <a href={mainUrl} className="inv-sheet-aux">Savanna Capitals main site</a>
                </div>
                <p className="inv-sheet-note">{disclosure}</p>
            </nav>
        </div>

        {!home && (
            <aside aria-label="Important information" className="border-b border-terminal-border bg-terminal-surface px-6 py-2 text-center text-xs leading-5 text-terminal-muted">
                {disclosure}
            </aside>
        )}
        </>
    );
}
