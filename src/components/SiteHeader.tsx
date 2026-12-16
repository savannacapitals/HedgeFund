"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import AuthButtons from "@/components/AuthButtons";
import SiteSearch from "@/components/SiteSearch";
import ThemeToggle from "@/components/ThemeToggle";
import MobileMenu from "@/components/MobileMenu";
import BrandMark from "@/components/BrandMark";
import { MAIN_NAV, navItemIsActive, type NavItem } from "@/lib/nav";

const Chevron = () => (
    <svg aria-hidden="true" viewBox="0 0 12 12" width="11" height="11" fill="none">
        <path d="M2.5 4.5 6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

/** One topic with a dropdown: hover, tap or keyboard opens the list of pages under it. */
function NavDropdown({ item, active, open, setOpen }: { item: NavItem; active: boolean; open: boolean; setOpen: (open: boolean) => void }) {
    const box = useRef<HTMLDivElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);
    const panelId = `nav-panel-${item.label.toLowerCase().replace(/\W+/g, "-")}`;

    function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        const links = Array.from(box.current?.querySelectorAll<HTMLAnchorElement>(".nav-panel a") ?? []);
        if (e.key === "Escape" && open) {
            setOpen(false);
            toggle.current?.focus();
        } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!open) {
                setOpen(true);
                requestAnimationFrame(() => box.current?.querySelector<HTMLAnchorElement>(".nav-panel a")?.focus());
                return;
            }
            const at = links.indexOf(document.activeElement as HTMLAnchorElement);
            const next = e.key === "ArrowDown" ? (at + 1) % links.length : (at <= 0 ? links.length : at) - 1;
            links[next]?.focus();
        }
    }

    return (
        <div
            ref={box}
            className={`nav-item${open ? " is-open" : ""}`}
            onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
            onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOpen(false)}
            onKeyDown={onKeyDown}
        >
            {item.menuOnly ? (
                <button ref={toggle} type="button" className={`nav-trigger${active ? " is-active" : ""}`} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
                    {item.label}
                    <Chevron />
                </button>
            ) : (
                <>
                    <Link href={item.href} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
                        {item.label}
                    </Link>
                    <button ref={toggle} type="button" className="nav-chevron" aria-label={`${item.label} pages`} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
                        <Chevron />
                    </button>
                </>
            )}
            {open && (
                <div id={panelId} className="nav-panel" role="group" aria-label={`${item.label} pages`}>
                    {item.children?.map((c) => (
                        <Link key={c.href + c.label} href={c.href}>
                            <span className="nav-panel-title">{c.label}</span>
                            <span className="nav-panel-desc">{c.description}</span>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}

export default function SiteHeader() {
    const pathname = usePathname() || "/";
    const [openLabel, setOpenLabel] = useState<string | null>(null);

    // Close the list after going to another page.
    useEffect(() => setOpenLabel(null), [pathname]);

    return (
        <header className="site-header">
            <div className="header-inner">
                <Link href="/" className="brand-lockup" aria-label="Savanna Capitals home">
                    <BrandMark variant="tree" />
                </Link>
                <nav className="desktop-nav" aria-label="Main navigation">
                    {MAIN_NAV.map((item) => {
                        const active = navItemIsActive(item.href, pathname, item.children);
                        if (item.children?.length) {
                            return <NavDropdown key={item.label} item={item} active={active} open={openLabel === item.label} setOpen={(o) => setOpenLabel(o ? item.label : openLabel === item.label ? null : openLabel)} />;
                        }
                        return (
                            <Link href={item.href} key={item.label} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>
                <div className="header-actions">
                    <SiteSearch />
                    <ThemeToggle />
                    <div className="header-auth">
                        <AuthButtons />
                    </div>
                    <MobileMenu navigation={MAIN_NAV} />
                </div>
            </div>
        </header>
    );
}
