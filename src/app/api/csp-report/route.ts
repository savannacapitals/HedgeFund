// Browsers send a small report here when a page breaks the content security policy.
// Reports are logged (visible in the hosting logs) and nothing else is done with them.
export async function POST(request: Request) {
    try {
        const text = (await request.text()).slice(0, 2000);
        console.warn("CSP report:", text);
    } catch { /* ignore */ }
    return new Response(null, { status: 204 });
}
