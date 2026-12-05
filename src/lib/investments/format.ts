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
