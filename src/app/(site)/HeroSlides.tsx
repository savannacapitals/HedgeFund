"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./HeroSlides.module.css";

type Slide = {
    src: string;
    /** Where the picture is anchored when it is cropped: wide screens, then phones. */
    posWide: string;
    posNarrow: string;
};

// Add more pictures here. Keep the first one the strongest, because it is the only one loaded with priority.
const SLIDES: Slide[] = [
    { src: "/images/nairobi-hero.webp", posWide: "88% 50%", posNarrow: "92% 50%" },
    { src: "/images/hero-office.webp", posWide: "58% 28%", posNarrow: "56% 22%" },
];

const SECONDS = 7;

/** The pictures behind the homepage headline. They are decorative, so they carry no alt text. */
export default function HeroSlides() {
    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(true);
    const [held, setHeld] = useState(false);
    const root = useRef<HTMLDivElement>(null);

    // Visitors who ask their device for less motion get a still picture, which they can still step through.
    useEffect(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    }, []);

    // Do not move on while the tab is in the background or while someone is using the controls.
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        const onVis = () => setVisible(!document.hidden);
        document.addEventListener("visibilitychange", onVis);
        return () => document.removeEventListener("visibilitychange", onVis);
    }, []);

    const next = useCallback(() => setIndex((i) => (i + 1) % SLIDES.length), []);
    useEffect(() => {
        if (!playing || held || !visible || SLIDES.length < 2) return;
        const id = window.setTimeout(next, SECONDS * 1000);
        return () => window.clearTimeout(id);
    }, [playing, held, visible, index, next]);

    return (
        <div className={styles.wrap} ref={root}>
            <div className={styles.slides} aria-hidden="true">
                {SLIDES.map((s, i) => (
                    <Image
                        key={s.src}
                        src={s.src}
                        alt=""
                        fill
                        sizes="(min-width: 821px) 64vw, 100vw"
                        priority={i === 0}
                        quality={85}
                        className={`${styles.img} ${i === index ? styles.active : ""}`}
                        style={{ "--pos-wide": s.posWide, "--pos-narrow": s.posNarrow } as React.CSSProperties}
                    />
                ))}
            </div>

            {SLIDES.length > 1 && (
                <div
                    className={styles.controls}
                    role="group"
                    aria-label="Homepage pictures"
                    onMouseEnter={() => setHeld(true)}
                    onMouseLeave={() => setHeld(false)}
                    onFocus={() => setHeld(true)}
                    onBlur={() => setHeld(false)}
                >
                    <button type="button" className={styles.pause} onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause the picture slideshow" : "Play the picture slideshow"}>
                        {playing ? (
                            <svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12"><rect x="2" y="1.5" width="2.8" height="9" rx="1" fill="currentColor" /><rect x="7.2" y="1.5" width="2.8" height="9" rx="1" fill="currentColor" /></svg>
                        ) : (
                            <svg aria-hidden="true" viewBox="0 0 12 12" width="12" height="12"><path d="M3 1.8v8.4a.6.6 0 0 0 .9.5l6.7-4.2a.6.6 0 0 0 0-1L3.9 1.3a.6.6 0 0 0-.9.5Z" fill="currentColor" /></svg>
                        )}
                    </button>
                    <div className={styles.dots}>
                        {SLIDES.map((_, i) => (
                            <button key={i} type="button" className={styles.dot} aria-label={`Show picture ${i + 1} of ${SLIDES.length}`} aria-current={i === index ? "true" : undefined} onClick={() => setIndex(i)}>
                                <span />
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
