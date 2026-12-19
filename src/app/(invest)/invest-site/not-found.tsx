import Link from "next/link";

export const metadata = { title: "Page not found", robots: { index: false, follow: false } };

export default function InvestNotFound() {
    return (
        <div className="inv-wrap flex min-h-[60vh] flex-col justify-center py-24">
            <h1 className="inv-h2">That page is not on the investments site</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-terminal-muted">
                The address may have changed, or the strategy may not be part of the proposed fund. These pages are available:
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/" className="inv-btn inv-btn-primary">Investments home</Link>
                <Link href="/strategies" className="inv-btn inv-btn-ghost">Strategies</Link>
                <Link href="/investor-relations" className="inv-btn inv-btn-ghost">Investor enquiries</Link>
            </div>
        </div>
    );
}
