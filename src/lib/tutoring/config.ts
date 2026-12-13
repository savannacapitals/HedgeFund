/** Private trading tutoring: the plain facts. Safe to import from pages and components. */
export const TUTORING_NAME = "Private trading tutoring";
export const TUTORING_PAGE = "/academy/tutoring";
export const TUTORING_SESSIONS_PER_MONTH = 8;
export const TUTORING_SESSIONS_PER_WEEK = 2;

/** Monthly price in USD. Set TUTORING_PRICE to change it. */
export function tutoringPrice(): number {
    const n = Number(process.env.TUTORING_PRICE);
    return Number.isFinite(n) && n > 0 ? n : 100;
}

/** How many people are taught each month. Set TUTORING_SPOTS to change it. */
export function tutoringCapacity(): number {
    const n = Math.floor(Number(process.env.TUTORING_SPOTS));
    return Number.isFinite(n) && n > 0 ? n : 8;
}
