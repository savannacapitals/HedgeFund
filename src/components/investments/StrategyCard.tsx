import Link from "next/link";
import type { Strategy } from "@/lib/investments/content";
import { STRATEGY_STATUS_LABEL } from "@/lib/investments/content";
import ProposedBadge from "./ProposedBadge";

export default function StrategyCard({ strategy }: { strategy: Strategy }) {
    return (
        <Link
            href={`/investments/strategies/${strategy.slug}`}
            className="group flex h-full flex-col rounded-2xl border border-terminal-border bg-terminal-surface p-6 transition-colors hover:border-terminal-text/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terminal-gold"
        >
            <ProposedBadge label={STRATEGY_STATUS_LABEL[strategy.status]} className="self-start" />
            <h3 className="mt-4 font-sans font-semibold tracking-[-0.02em] text-xl text-terminal-text">{strategy.name}</h3>
            <p className="mt-3 flex-1 text-sm leading-6 text-terminal-muted">{strategy.summary}</p>
            <span className="mt-5 text-xs font-semibold text-terminal-emerald">
                Read the proposed strategy <span aria-hidden="true" className="inline-block transition-transform group-hover:translate-x-0.5">→</span>
            </span>
        </Link>
    );
}
