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
};

export type IconName = keyof typeof P;

export function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true" focusable="false">
            {P[name]}
        </svg>
    );
}
