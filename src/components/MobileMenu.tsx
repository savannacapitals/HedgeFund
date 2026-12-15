"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthButtons from "@/components/AuthButtons";
import { navItemIsActive, type NavItem } from "@/lib/nav";

// Hamburger menu for screens narrower than 900px, where the desktop navigation is hidden.
// On very small phones (480px and below) the Sign in / Get started buttons move in here too.
export default function MobileMenu({ navigation }: { navigation: NavItem[] }) {
    const [open, setOpen] = useState(false);
    const [openGroup, setOpenGroup] = useState<string | null>(null);
    const pathname = usePathname();
    const buttonRef = useRef<HTMLButtonElement>(null);

    // Close after navigating to another page.
    useEffect(() => {
        setOpen(false);
        setOpenGroup(null);
    }, [pathname]);

    // While open: Escape closes, and so does growing the window past the mobile breakpoint.
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
                buttonRef.current?.focus();
            }
        };
        const wide = window.matchMedia("(min-width: 901px)");
        const onChange = () => {
            if (wide.matches) setOpen(false);
        };
        document.addEventListener("keydown", onKey);
        wide.addEventListener("change", onChange);
        return () => {
            document.removeEventListener("keydown", onKey);
            wide.removeEventListener("change", onChange);
        };
    }, [open]);

    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                className="menu-toggle"
                aria-expanded={open}
                aria-controls="mobile-menu"
                aria-label={open ? "Close menu" : "Open menu"}
                onClick={() => setOpen((value) => !value)}
            >
                {open ? (
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                        <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                ) : (
                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
                        <path d="M3.5 6h13M3.5 10h13M3.5 14h13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                )}
            </button>

            {open && (
                <>
                    {/* Invisible layer so a tap anywhere outside the menu closes it. */}
                    <div className="menu-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
                    <nav id="mobile-menu" className="mobile-menu" aria-label="Mobile navigation">
                        {navigation.map((item) => {
                            const active = navItemIsActive(item.href, pathname, item.children);
                            if (item.children?.length) {
                                const expanded = openGroup === item.label;
                                const id = `menu-group-${item.label.toLowerCase().replace(/\W+/g, "-")}`;
                                return (
                                    <div key={item.label} className="menu-group">
                                        <button type="button" className={`menu-link menu-group-toggle${active ? " is-active" : ""}`} aria-expanded={expanded} aria-controls={id} onClick={() => setOpenGroup(expanded ? null : item.label)}>
                                            {item.label}
                                            <svg aria-hidden="true" viewBox="0 0 12 12" width="13" height="13" fill="none" className="menu-group-chevron">
                                                <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                            </svg>
                                        </button>
                                        {expanded && (
                                            <div id={id} className="menu-sub">
                                                {!item.menuOnly && !item.children.some((c) => c.href === item.href) && (
                                                    <Link href={item.href} className="menu-sublink" onClick={() => setOpen(false)}>{item.label} overview</Link>
                                                )}
                                                {item.children.map((c) => (
                                                    <Link key={c.href + c.label} href={c.href} className="menu-sublink" onClick={() => setOpen(false)}>
                                                        {c.label}
                                                        <small>{c.description}</small>
                                                    </Link>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            }
                            return item.highlight ? (
                                <Link href={item.href} key={item.label} className={`menu-ai-btn${active ? " is-active" : ""}`} onClick={() => setOpen(false)}>
                                    <span className="nav-ai-chip" aria-hidden="true">AI</span>
                                    <span className="menu-ai-label">Opportunities<small>Platforms, guides and scam checks</small></span>
                                    <span className="nav-ai-dot" aria-hidden="true" />
                                </Link>
                            ) : (
                                <Link href={item.href} key={item.label} className={`menu-link${active ? " is-active" : ""}`} onClick={() => setOpen(false)}>
                                    {item.label}
                                </Link>
                            );
                        })}
                        <div className="menu-auth">
                            <AuthButtons />
                        </div>
                    </nav>
                </>
            )}
        </>
    );
}
