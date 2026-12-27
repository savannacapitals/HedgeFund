import type { ReactNode } from "react";

/** Small line icons for the admin area. Decorative: always paired with a text label. */
const P: Record<string, ReactNode> = {
    home: <path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />,
    chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
    users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.7c2 .7 3.2 2.5 3.5 5.3" /></>,
    wallet: <><path d="M3 7.5A2.5 2.5 0 015.5 5H18v3" /><path d="M3 7.5V17a2 2 0 002 2h14a1 1 0 001-1v-9a1 1 0 00-1-1H5.5A2.5 2.5 0 013 7.5z" /><circle cx="16.5" cy="13.5" r="1.2" /></>,
    coins: <><ellipse cx="9" cy="7" rx="6" ry="3" /><path d="M3 7v5c0 1.7 2.7 3 6 3s6-1.3 6-3V7M3 12v5c0 1.7 2.7 3 6 3 2.2 0 4.1-.5 5.2-1.3" /><path d="M15 10.500c3.3 0 6 1.1 6 2.500v4c0 1.4-2.7 2.5-6 2.5" /></>,
    book: <path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3V4zM5 17a3 3 0 013-3h11" />,
    percent: <><path d="M19 5L5 19" /><circle cx="7" cy="7" r="2.2" /><circle cx="17" cy="17" r="2.2" /></>,
    bank: <path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />,
    layers: <path d="M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.500l9 5 9-5" />,
    scale: <path d="M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0L5 7zM19 7l-3 7a3 3 0 006 0l-3-7z" />,
    target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>,
    shield: <path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6l8-3zM8.5 12l2.5 2.5 4.5-5" />,
    alert: <path d="M12 3l10 18H2L12 3zM12 10v5M12 18v.1" />,
    log: <path d="M6 3h9l4 4v14H6V3zM14 3v5h5M9 12h7M9 16h7" />,
    key: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M16 7l3 3M14 9l2 2" /></>,
    cash: <><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.7" /><path d="M6 9.500v.1M18 14.500v.1" /></>,
    inbox: <path d="M3 13l3-8h12l3 8v6H3v-6zM3 13h5l1 3h6l1-3h5" />,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    chevron: <path d="M6 9l6 6 6-6" />,
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
    check: <path d="M5 12.500l4.5 4.500L19 7.5" />,
    plus: <path d="M12 5v14M5 12h14" />,
    flag: <path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
    pen: <path d="M4 20l1-4L16.500 4.5a2.1 2.1 0 013 3L8 19l-4 1zM14 7l3 3" />,
    trend: <path d="M3 17l6-6 4 4 8-9M15 6h6v6" />,
    cap: <path d="M2 9l10-5 10 5-10 5L2 9zM6 11.5V16c0 1.2 2.7 2.5 6 2.5s6-1.3 6-2.5v-4.5M22 9v6" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
    tag: <path d="M3 12V4h8l10 10-8 8L3 12zM7.500 8v.1" />,
    receipt: <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6" />,
    bulb: <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0012 3z" />,
    gauge: <path d="M4 18a9 9 0 1116 0M12 18l4-6M7 12h.1M12 8h.1M17 12h.1" />,
    external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />,
    grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" /></>,
};

export type IconName = keyof typeof P;

export function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
            {P[name]}
        </svg>
    );
}
