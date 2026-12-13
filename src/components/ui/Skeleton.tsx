/** A grey placeholder shape shown while content loads. Decorative: the page announces loading once via LoadingNote. */
export function Skeleton({ className = "" }: { className?: string }) {
    return <div aria-hidden="true" className={`skeleton ${className}`.trim()} />;
}

/** Screen-reader announcement for a skeleton page. */
export function LoadingNote({ children = "Loading" }: { children?: string }) {
    return <p role="status" className="sr-only">{children}</p>;
}
