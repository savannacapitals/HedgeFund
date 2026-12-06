/** Fixed locale and UTC so the server and the browser print the same string. */
export function fmtDateTime(iso?: string | null): string {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "—";
    return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function fmtBytes(n: number): string {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function short(id: string | null | undefined): string {
    return id ? id.slice(0, 8) : "—";
}

/**
 * Groups thousands in a decimal STRING without converting it to a number, so no precision is lost.
 * `places` pads or keeps the given decimals (it never rounds). Non-numeric input is returned as an em dash.
 */
export function fmtDecimal(value: string | number | null | undefined, places?: number): string {
    if (value === null || value === undefined || value === "") return "—";
    const s = typeof value === "number" ? (Number.isFinite(value) ? String(value) : "") : value.trim();
    const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(s);
    if (!m) return "—";
    let frac = m[3] ?? "";
    if (places !== undefined && frac.length < places) frac = frac.padEnd(places, "0");
    return `${m[1]}${m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${frac ? "." + frac : ""}`;
}
