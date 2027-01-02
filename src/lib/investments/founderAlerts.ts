/** Pure (unit-tested): what each alert is called, and the messages sent to Firebase Cloud Messaging. */
import { createSign, timingSafeEqual } from "crypto";

export const TOPICS = { orders: "Orders and payments", requests: "Requests", signups: "Sign-ups", newsletter: "Newsletter subscribers", messages: "Investor messages" } as const;
export type Topic = keyof typeof TOPICS;
export type Settings = Record<Topic, boolean>;

/** Generic on purpose: this text shows on a locked phone, so it never carries a name or an amount. */
export const TITLES: Record<string, string> = {
    order_new: "New order",
    order_paid: "Order paid",
    payment_to_confirm: "Payment to confirm",
    contact_message: "New message",
    investor_enquiry: "New investor enquiry",
    assistance_request: "New assistance request",
    new_account: "New account",
    enrolment: "New course enrolment",
    subscriber: "New newsletter subscriber",
    investor_message: "New investor message",
    fee_draft: "Fee draft ready to publish",
};
export const titleFor = (kind: string) => TITLES[kind] || "New activity";

export function sameSecret(given: string | null, expected: string | undefined): boolean {
    if (!expected || expected.length < 24 || !given) return false;
    const a = Buffer.from(given);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
}

export interface ServiceAccount { project_id: string; client_email: string; private_key: string }

export function parseServiceAccount(json: string | undefined): ServiceAccount | null {
    try {
        const a = JSON.parse(json || "");
        return a.project_id && a.client_email && a.private_key ? { project_id: a.project_id, client_email: a.client_email, private_key: a.private_key } : null;
    } catch {
        return null;
    }
}

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

/** The signed request Google exchanges for a short-lived access token. */
export function assertion(account: ServiceAccount, nowSeconds: number): string {
    const body = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
        iss: account.client_email,
        scope: "https://www.googleapis.com/auth/firebase.messaging",
        aud: "https://oauth2.googleapis.com/token",
        iat: nowSeconds,
        exp: nowSeconds + 3600,
    })}`;
    return `${body}.${createSign("RSA-SHA256").update(body).sign(account.private_key).toString("base64url")}`;
}

export interface PushResult { sent: number; gone: string[]; failed: number }

/** Sends one notification to each phone. `gone` lists phones Firebase says no longer exist. */
export interface PushOptions { body?: string; screen?: string; channel?: string }

export async function push(account: ServiceAccount, tokens: string[], title: string, send: typeof fetch = fetch, options: PushOptions = {}): Promise<PushResult> {
    const result: PushResult = { sent: 0, gone: [], failed: 0 };
    if (!tokens.length) return result;
    const auth = await send("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: assertion(account, Math.floor(Date.now() / 1000)) }).toString(),
    });
    if (!auth.ok) throw new Error(`Google refused the service account (${auth.status}).`);
    const { access_token } = (await auth.json()) as { access_token: string };

    for (const token of tokens) {
        const res = await send(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
            method: "POST",
            headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                message: {
                    token,
                    notification: { title, body: options.body ?? "Open the app to see the details." },
                    data: { screen: options.screen ?? "alerts" },
                    android: { priority: "HIGH", notification: { channel_id: options.channel ?? "alerts", visibility: "PRIVATE" } },
                },
            }),
        });
        if (res.ok) result.sent++;
        else if (res.status === 404 && (await res.text()).includes("UNREGISTERED")) result.gone.push(token);
        else result.failed++;
    }
    return result;
}
