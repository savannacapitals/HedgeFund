"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { SEARCH_PAGES } from "@/lib/search-pages";

interface Article { title: string; href: string; category: string; tags: string[]; summary: string }
interface Index { articles: Article[] }
interface Item { key: string; title: string; href: string; group: "Pages" | "Research"; hint: string }

function score(q: string, text: string) {
    const t = text.toLowerCase();
    if (t.startsWith(q)) return 3;
    if (t.split(/\s+/).some((w) => w.startsWith(q))) return 2;
    return t.includes(q) ? 1 : 0;
}

/** Site search: a button in the header, or Ctrl/Cmd + K. Opens a dialog that finds pages and research articles. */
export default function SiteSearch() {
    const router = useRouter();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const listId = useId();
    const [query, setQuery] = useState("");
    const [active, setActive] = useState(0);
    const [index, setIndex] = useState<Index | null>(null);
    const [failed, setFailed] = useState(false);
    const loading = useRef(false);

    const load = useCallback(() => {
        if (index || loading.current) return;
        loading.current = true;
        fetch("/api/search-index")
            .then((r) => (r.ok ? r.json() : Promise.reject()))
            .then((d: Index) => setIndex(d))
            .catch(() => setFailed(true))
            .finally(() => { loading.current = false; });
    }, [index]);

    const open = useCallback(() => {
        load();
        setQuery("");
        setActive(0);
        const d = dialogRef.current;
        if (d && !d.open) d.showModal();
        requestAnimationFrame(() => inputRef.current?.focus());
    }, [load]);

    const close = useCallback(() => dialogRef.current?.close(), []);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                if (dialogRef.current?.open) close(); else open();
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, close]);

    const items = useMemo<Item[]>(() => {
        const pages: Item[] = SEARCH_PAGES.map((p) => ({ key: p.href, title: p.title, href: p.href, group: "Pages", hint: p.hint }));
        const research: Item[] = (index?.articles ?? []).map((a) => ({ key: a.href, title: a.title, href: a.href, group: "Research", hint: a.category }));
        const q = query.trim().toLowerCase();
        if (!q) return [...pages.slice(0, 6), ...research.slice(0, 4)];
        const scored = [...pages, ...research]
            .map((it) => {
                const art = index?.articles.find((a) => a.href === it.href);
                const s = Math.max(score(q, it.title) * 2, score(q, it.hint), art ? score(q, `${art.tags.join(" ")} ${art.summary}`) : 0);
                return { it, s };
            })
            .filter((x) => x.s > 0)
            .sort((a, b) => b.s - a.s);
        return scored.slice(0, 10).map((x) => x.it);
    }, [index, query]);

    useEffect(() => { setActive(0); }, [query]);

    const go = (href: string) => { close(); router.push(href); };

    const onInputKey = (e: React.KeyboardEvent) => {
        if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)); }
        else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
        else if (e.key === "Enter" && items[active]) { e.preventDefault(); go(items[active].href); }
    };

    useEffect(() => {
        document.getElementById(`${listId}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
    }, [active, listId]);

    let lastGroup = "";
    return (
        <>
            <button type="button" className="site-search-btn" onClick={open} aria-label="Search the site" aria-keyshortcuts="Control+K Meta+K">
                <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
                    <circle cx="9" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M13.2 13.2 17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
                <span className="site-search-hint" aria-hidden="true">Search</span>
            </button>
            <dialog ref={dialogRef} className="site-search-dialog" aria-label="Search the site" onClick={(e) => { if (e.target === dialogRef.current) close(); }}>
                <div className="site-search-panel">
                    <input
                        ref={inputRef}
                        className="site-search-input"
                        type="text"
                        role="combobox"
                        aria-expanded="true"
                        aria-controls={listId}
                        aria-activedescendant={items[active] ? `${listId}-opt-${active}` : undefined}
                        aria-autocomplete="list"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Search pages and research"
                        aria-label="Search pages and research"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={onInputKey}
                    />
                    <ul id={listId} role="listbox" aria-label="Results" className="site-search-list">
                        {items.map((it, i) => {
                            const heading = it.group !== lastGroup ? it.group : null;
                            lastGroup = it.group;
                            return (
                                <li key={it.key} role="presentation">
                                    {heading && <p className="site-search-group" aria-hidden="true">{heading}</p>}
                                    <div
                                        id={`${listId}-opt-${i}`}
                                        role="option"
                                        aria-selected={i === active}
                                        className="site-search-opt"
                                        onMouseMove={() => setActive(i)}
                                        onClick={() => go(it.href)}
                                    >
                                        <span className="site-search-title">{it.title}</span>
                                        <span className="site-search-sub">{it.hint}</span>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    {items.length === 0 && (
                        <p className="site-search-empty" role="status">
                            {index || failed ? "No matches. Try a different word." : "Searching…"}
                        </p>
                    )}
                    <p className="site-search-foot" aria-hidden="true">↑ ↓ to move · Enter to open · Esc to close</p>
                </div>
            </dialog>
        </>
    );
}
