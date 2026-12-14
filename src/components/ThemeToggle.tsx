"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

// Theme preference: follow the device ("system") or force one theme.
// Stored in localStorage under THEME_KEY; the inline script in layout.tsx applies it before first paint.
type Mode = "system" | "light" | "dark";

const THEME_KEY = "sc-theme";
const ORDER: Mode[] = ["system", "light", "dark"];
const LABEL: Record<Mode, string> = { system: "Device", light: "Light", dark: "Dark" };

function readMode(): Mode {
    try {
        const stored = localStorage.getItem(THEME_KEY);
        return stored === "light" || stored === "dark" ? stored : "system";
    } catch {
        return "system";
    }
}

function resolveTheme(mode: Mode) {
    return mode === "system" ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : mode;
}

function writeTheme(resolved: string) {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.classList.toggle("dark", resolved === "dark");
    root.style.colorScheme = resolved;
}

/** Quiet fallback: ease the colours for a moment (the class is removed again so hover effects are unaffected). */
function applyTheme(mode: Mode) {
    const root = document.documentElement;
    root.classList.add("theme-switching");
    window.setTimeout(() => root.classList.remove("theme-switching"), 350);
    writeTheme(resolveTheme(mode));
}

/**
 * Switch theme with one smooth reveal that grows from the button. The browser takes a picture of the old page and the new
 * page and animates between them on the graphics card, so nothing is restyled element by element and it never stutters.
 * Browsers without View Transitions, and people who prefer reduced motion, get a plain change.
 */
function switchTheme(mode: Mode, from: HTMLElement | null, update: () => void) {
    const doc = document as any;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof doc.startViewTransition !== "function" || reduce) {
        update();
        if (reduce) writeTheme(resolveTheme(mode));
        else applyTheme(mode);
        return;
    }
    const rect = from?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : 0;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;
    root.classList.add("theme-vt");
    const transition = doc.startViewTransition(() => {
        flushSync(update);
        writeTheme(resolveTheme(mode));
    });
    transition.ready
        .then(() => {
            root.animate(
                { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
                { duration: 520, easing: "cubic-bezier(.4, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" }
            );
        })
        .catch(() => {});
    transition.finished.finally(() => root.classList.remove("theme-vt"));
}

const icons: Record<Mode, React.ReactNode> = {
    system: (
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
            <rect x="2.5" y="3.5" width="15" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M7 17h6M10 13.5V17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
    ),
    light: (
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
    ),
    dark: (
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
            <path d="M16.5 11.6A6.5 6.5 0 0 1 8.4 3.5a6.5 6.5 0 1 0 8.1 8.1Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
    ),
};

export default function ThemeToggle() {
    const [mode, setMode] = useState<Mode>("system");
    const [mounted, setMounted] = useState(false);
    const button = useRef<HTMLButtonElement>(null);

    // Pick up the saved choice once we are on the client (keeps server and client markup identical on first render).
    useEffect(() => {
        setMode(readMode());
        setMounted(true);
    }, []);

    // While following the device, react live when the OS switches between light and dark.
    useEffect(() => {
        if (mode !== "system") return;
        const query = window.matchMedia("(prefers-color-scheme: light)");
        const onChange = () => applyTheme("system");
        query.addEventListener("change", onChange);
        return () => query.removeEventListener("change", onChange);
    }, [mode]);

    // Keep several open tabs in step.
    useEffect(() => {
        const onStorage = (event: StorageEvent) => {
            if (event.key !== THEME_KEY) return;
            const next = readMode();
            setMode(next);
            applyTheme(next);
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);

    const cycle = useCallback(() => {
        const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
        switchTheme(next, button.current, () => setMode(next));
        try {
            if (next === "system") localStorage.removeItem(THEME_KEY);
            else localStorage.setItem(THEME_KEY, next);
        } catch {
            /* storage unavailable (private mode): the choice simply lasts for this page view */
        }
    }, [mode]);

    const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];

    return (
        <button
            ref={button}
            type="button"
            className="theme-toggle"
            onClick={cycle}
            aria-label={mounted ? `Theme: ${LABEL[mode]}. Switch to ${LABEL[next]}.` : "Change theme"}
            title={mounted ? `Theme: ${LABEL[mode]} (click for ${LABEL[next]})` : "Change theme"}
        >
            {icons[mounted ? mode : "system"]}
        </button>
    );
}
