import Link from "next/link";

export default function InvestNotFound() {
    return (
        <div className="mx-auto max-w-2xl px-6 py-24 text-center">
            <h1 className="text-2xl font-semibold text-terminal-text">Page not found</h1>
            <p className="mt-3 text-sm text-terminal-muted">That page does not exist on the investments site.</p>
            <p className="mt-6"><Link href="/" className="text-terminal-emerald hover:underline">Back to investments</Link></p>
        </div>
    );
}
