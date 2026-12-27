import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
    title: "Your money checklist",
    description: "Five questions to ask before you put money anywhere.",
    robots: { index: false, follow: true },
};

const QUESTIONS = [
    "What is this money for, and when will I need it?",
    "If it were locked today, could I handle an emergency?",
    "Is the advertised rate before or after fees?",
    "What tax is taken, and what is left after inflation?",
    "Who regulates this, and is the firm on their list?",
];

const WARNINGS = ["Guaranteed high returns", "Pressure to decide today", "Payment to a personal number", "Earnings from recruiting others"];

export default function ChecklistPage() {
    return (
        <div className="mx-auto max-w-2xl px-6 pb-20 pt-14 print:pt-0">
            {/* Print only the checklist, not the site's menu and footer. */}
            <style>{"@media print { header, footer, nav { display: none !important; } }"}</style>
            <h1 className="text-3xl font-semibold tracking-[-0.02em] text-terminal-text">Your money checklist</h1>
            <p className="mt-2 text-sm text-terminal-muted">Savanna Capitals. Print this page or save it as a PDF from your browser.</p>
            <ol className="mt-8 space-y-4">
                {QUESTIONS.map((q, i) => (
                    <li key={q} className="flex gap-3 rounded-xl border border-terminal-border p-4 text-base text-terminal-text">
                        <span aria-hidden="true">☐</span>
                        <span>{i + 1}. {q}</span>
                    </li>
                ))}
            </ol>
            <h2 className="mt-8 text-lg font-semibold text-terminal-text">Warning signs</h2>
            <ul className="mt-2 list-disc pl-5 text-base leading-8 text-terminal-muted">
                {WARNINGS.map((w) => <li key={w}>{w}</li>)}
            </ul>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium print:hidden">
                <li><Link href="/tools/real-return" className="text-terminal-emerald hover:underline">Real return calculator</Link></li>
                <li><Link href="/guides/how-to-check-if-an-investment-firm-is-cma-licensed" className="text-terminal-emerald hover:underline">Check a licence</Link></li>
                <li><Link href="/academy" className="text-terminal-emerald hover:underline">Savanna Academy courses</Link></li>
            </ul>
            <p className="mt-8 text-xs leading-6 text-terminal-muted">Education only. Not investment advice, and not an offer of any investment.</p>
        </div>
    );
}
