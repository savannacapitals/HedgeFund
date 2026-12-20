"use client";

import { useEffect } from "react";

/**
 * Lets each part of the home page below the opening screen ease into view as it is scrolled to.
 * Nothing is hidden until this runs, and nothing is hidden at all for visitors who ask for less motion.
 */
export default function RevealOnScroll() {
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const targets = Array.from(document.querySelectorAll<HTMLElement>(".inv-section > .inv-wrap > *"));
        const seen = new Map<Element, number>();
        for (const el of targets) {
            const n = seen.get(el.parentElement!) ?? 0;
            seen.set(el.parentElement!, n + 1);
            el.style.setProperty("--d", `${n * 110}ms`);
            el.classList.add("inv-reveal");
        }
        const io = new IntersectionObserver(
            (entries) => {
                for (const e of entries) {
                    if (!e.isIntersecting) continue;
                    e.target.classList.add("inv-in");
                    io.unobserve(e.target);
                }
            },
            { rootMargin: "0px 0px -10% 0px", threshold: 0.06 },
        );
        targets.forEach((el) => io.observe(el));
        return () => {
            io.disconnect();
            for (const el of targets) { el.classList.remove("inv-reveal", "inv-in"); el.style.removeProperty("--d"); }
        };
    }, []);
    return null;
}
