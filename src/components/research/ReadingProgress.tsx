"use client";

import { useEffect, useRef } from "react";

/** A thin bar at the top of the window showing how far through the article the reader is. Decorative only. */
export default function ReadingProgress({ targetId }: { targetId: string }) {
    const bar = useRef<HTMLDivElement>(null);
    useEffect(() => {
        let raf = 0;
        const update = () => {
            raf = 0;
            const el = document.getElementById(targetId);
            if (!el || !bar.current) return;
            const r = el.getBoundingClientRect();
            const total = r.height - window.innerHeight;
            const done = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : r.top < 0 ? 1 : 0;
            bar.current.style.transform = `scaleX(${done})`;
        };
        const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
        update();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
    }, [targetId]);
    return (
        <div aria-hidden="true" className="reading-progress no-print">
            <div ref={bar} className="reading-progress-bar" />
        </div>
    );
}
