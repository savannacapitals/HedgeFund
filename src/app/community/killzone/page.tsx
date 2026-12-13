import Link from "next/link";
import KillzoneCard from "@/components/KillzoneCard";

export const metadata = { title: "The Killzone Journal | Savanna Capitals" };

export default function KillzonePage() {
    return (
        <div className="min-h-screen bg-terminal-bg text-terminal-text px-6 py-16 max-w-2xl mx-auto antialiased" style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif' }}>
            <h1 className="text-4xl font-semibold tracking-[-0.03em]">The Killzone Journal</h1>
            <p className="text-base leading-7 text-terminal-muted mt-3 mb-8">
                An online class on Telegram where traders learn the markets together. Free for every paid
                course student; everyone else joins for $25 a month, renewed by hand.
            </p>
            <KillzoneCard />
            <div className="mt-8">
                <Link href="/dashboard" className="text-sm text-terminal-muted hover:text-terminal-text">
                    ← Back to dashboard
                </Link>
            </div>
        </div>
    );
}
