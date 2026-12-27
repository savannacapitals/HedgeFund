export type Block =
    | { t: "h2"; text: string }
    | { t: "h3"; text: string }
    | { t: "p"; text: string }
    | { t: "ul"; items: string[] }
    | { t: "ol"; items: string[] }
    | { t: "table"; head: string[]; rows: string[][]; note?: string; align?: ("l" | "r")[] }
    | { t: "callout"; text: string }
    | { t: "stats"; items: { value: string; label: string }[] }
    | { t: "sources"; items: { title: string; url: string }[] };

export type IrAccess = "public" | "request";

export interface IrDoc {
    slug: string;
    title: string;
    /** One line: what the document is for. */
    purpose: string;
    access: IrAccess;
    /** Shown on the library and the document page. */
    summary: string;
    /** For restricted documents: what is inside, shown publicly so an investor knows what to ask for. */
    contents?: string[];
    /** Public documents only. Restricted bodies live in gated.ts and are never imported by a public page. */
    blocks?: Block[];
}
