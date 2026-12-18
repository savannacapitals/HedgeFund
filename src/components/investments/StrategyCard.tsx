import Link from "next/link";
import type { Strategy } from "@/lib/investments/content";
import { STRATEGY_STATUS_LABEL } from "@/lib/investments/content";

export default function StrategyCard({ strategy }: { strategy: Strategy }) {
    return (
        <Link
            href={`/investments/strategies/${strategy.slug}`}
            className="group flex h-full flex-col border-t border-terminal-border py-7 transition-colors hover:border-terminal-gold/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-terminal-gold"
        >
            <h3 className="text-xl font-medium text-terminal-text group-hover:text-terminal-gold">{strategy.name}</h3>
            <p className="mt-1 text-sm text-terminal-muted">{STRATEGY_STATUS_LABEL[strategy.status]}</p>
            <p className="mt-3 flex-1 text-sm leading-7 text-terminal-muted">{strategy.summary}</p>
        </Link>
    );
}
