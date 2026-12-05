import { NextResponse } from "next/server";

/** SERVER ONLY. Small response helpers for /api/investments/*. */
export class InvestmentsApiError extends Error {
    status: number;
    fields?: Record<string, string>;
    constructor(message: string, status = 400, fields?: Record<string, string>) {
        super(message);
        this.status = status;
        this.fields = fields;
    }
}

export function json(data: unknown, status = 200) {
    return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function handleError(err: unknown) {
    if (err instanceof InvestmentsApiError) return json({ error: err.message, fields: err.fields }, err.status);
    console.error("Investments API error:", err instanceof Error ? err.message : err);
    return json({ error: "Something went wrong. Please try again." }, 500);
}
