import Link from "next/link";
import type { Strategy } from "@/lib/investments/content";
import { STRATEGY_STATUS_LABEL } from "@/lib/investments/content";

export default function StrategyCard({ strategy, headingLevel = 3 }: { strategy: Strategy; /** 2 when the cards sit directly under the page's h1. */ headingLevel?: 2 | 3 }) {
    const Heading = headingLevel === 2 ? "h2" : "h3";
    return (
        <Link
            href={`/investments/strategies/${strategy.slug}`}
            className="group flex h-full flex-col border-t border-terminal-border py-7 transition-colors hover:border-terminal-gold/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-terminal-gold"
        >
            <Heading className="text-xl font-medium text-terminal-text group-hover:text-terminal-gold">{strategy.name}</Heading>
            <p className="mt-1 text-sm text-terminal-muted">{STRATEGY_STATUS_LABEL[strategy.status]}</p>
            <p className="mt-3 flex-1 text-sm leading-7 text-terminal-muted">{strategy.summary}</p>
        </Link>
    );
}
