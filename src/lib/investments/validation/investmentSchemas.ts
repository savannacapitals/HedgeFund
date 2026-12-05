/**
 * Validation for the public investor enquiry. Pure functions, no framework imports, so they can be
 * unit-tested and used by the API route. The browser is never trusted: the route re-runs all of
 * this on the server, and the database repeats the length and enum checks.
 *
 * This form is receive-only. It must never collect money, bank or card details, credentials or
 * identity documents, so free-text fields are screened for those.
 */
import { INTEREST_OPTIONS, INVESTOR_CATEGORIES } from "../content";

export const ENQUIRY_LIMITS = {
    fullName: { min: 2, max: 120 },
    email: { max: 254 },
    country: { min: 2, max: 80 },
    capacity: { max: 120 },
    message: { max: 2000 },
    maxInterests: 7,
} as const;

export interface EnquiryInput {
    fullName: string;
    email: string;
    country: string;
    investorCategory: (typeof INVESTOR_CATEGORIES)[number];
    investmentInterests: string[];
    indicativeCapacity: string | null;
    message: string | null;
    source: "investments_page" | "investor_relations_page";
}

export type FieldErrors = Partial<Record<keyof EnquiryInput | "consent" | "form", string>>;

export type EnquiryResult =
    | { ok: true; value: EnquiryInput }
    | { ok: false; errors: FieldErrors };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Secrets and payment details the form must never take. Deliberately conservative.
const SECRET_HINT =
    /\b(password|passcode|passwd|otp|one[- ]time (code|pin)|verification code|pin|cvv|cvc|card number|secret key|seed phrase|iban|swift|account number|sort code)\b\s*(is|:|=|#)/i;
// 13 to 19 digits, allowing spaces or dashes: looks like a card or account number.
const LONG_DIGITS = /(?:\d[ -]?){13,19}/;

export function looksLikeSensitiveData(text: string): boolean {
    return SECRET_HINT.test(text) || LONG_DIGITS.test(text);
}

function str(v: unknown): string {
    return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

/** Keeps line breaks in the message but trims runaway whitespace. */
function multiline(v: unknown): string {
    return typeof v === "string" ? v.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim() : "";
}

export function validateEnquiry(raw: unknown): EnquiryResult {
    const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const errors: FieldErrors = {};

    const fullName = str(body.fullName);
    if (fullName.length < ENQUIRY_LIMITS.fullName.min || fullName.length > ENQUIRY_LIMITS.fullName.max) {
        errors.fullName = "Please enter your full name.";
    }

    const email = str(body.email).toLowerCase();
    if (!email || email.length > ENQUIRY_LIMITS.email.max || !EMAIL_RE.test(email)) {
        errors.email = "Please enter a valid email address.";
    }

    const country = str(body.country);
    if (country.length < ENQUIRY_LIMITS.country.min || country.length > ENQUIRY_LIMITS.country.max) {
        errors.country = "Please enter your country of residence.";
    }

    const category = str(body.investorCategory);
    const investorCategory = INVESTOR_CATEGORIES.find((c) => c === category);
    if (!investorCategory) errors.investorCategory = "Please choose the option that best describes you.";

    const allowed = new Set<string>(INTEREST_OPTIONS.map((o) => o.value));
    const rawInterests = Array.isArray(body.investmentInterests) ? body.investmentInterests : [];
    const interests = Array.from(new Set(rawInterests.filter((v): v is string => typeof v === "string"))).filter((v) => allowed.has(v));
    if (rawInterests.length > 0 && interests.length !== new Set(rawInterests).size) {
        errors.investmentInterests = "One of the selected interests is not recognised.";
    } else if (interests.length === 0) {
        errors.investmentInterests = "Please select at least one area of interest.";
    } else if (interests.length > ENQUIRY_LIMITS.maxInterests) {
        errors.investmentInterests = "Too many interests selected.";
    }

    const capacity = str(body.indicativeCapacity);
    if (capacity.length > ENQUIRY_LIMITS.capacity.max) {
        errors.indicativeCapacity = `Please keep this under ${ENQUIRY_LIMITS.capacity.max} characters.`;
    } else if (capacity && looksLikeSensitiveData(capacity)) {
        errors.indicativeCapacity = "Please describe your capacity in general terms only.";
    }

    const message = multiline(body.message);
    if (message.length > ENQUIRY_LIMITS.message.max) {
        errors.message = `Please keep your message under ${ENQUIRY_LIMITS.message.max} characters.`;
    } else if (message && looksLikeSensitiveData(message)) {
        errors.message =
            "Please remove account, card or security details. We never need them, and this form does not accept them.";
    }

    if (body.consent !== true) {
        errors.consent = "Please confirm that you understand this is an enquiry only.";
    }

    const source = body.source === "investor_relations_page" ? "investor_relations_page" : "investments_page";

    if (Object.keys(errors).length > 0 || !investorCategory) return { ok: false, errors };

    return {
        ok: true,
        value: {
            fullName,
            email,
            country,
            investorCategory,
            investmentInterests: interests,
            indicativeCapacity: capacity || null,
            message: message || null,
            source,
        },
    };
}
