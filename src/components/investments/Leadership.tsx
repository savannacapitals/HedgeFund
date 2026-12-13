import SectionHeader from "@/components/investments/SectionHeader";
import { TEAM, TEAM_NOTE } from "@/lib/team";

function initials(name: string) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

/** "Meet the team" block. Names and roles come from src/lib/team.ts. */
export default function Leadership() {
    return (
        <section className="border-t border-terminal-border" aria-labelledby="team-title">
            <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
                <SectionHeader id="team-title" eyebrow="Leadership" title="The people behind Savanna Capitals." lead="Investment decisions start with accountable people. We will introduce each team member here as they join." />
                <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {TEAM.map((m) => (
                        <li key={m.name} className="flex items-center gap-4 rounded-2xl border border-terminal-border bg-terminal-surface p-6">
                            <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-terminal-text/[0.08] text-lg font-semibold text-terminal-text">
                                {initials(m.name)}
                            </span>
                            <div>
                                <h3 className="text-lg font-semibold tracking-[-0.02em] text-terminal-text">{m.name}</h3>
                                <p className="mt-0.5 text-sm text-terminal-muted">{m.role}</p>
                            </div>
                        </li>
                    ))}
                    <li className="flex items-center rounded-2xl border border-dashed border-terminal-border p-6 text-sm leading-6 text-terminal-muted">{TEAM_NOTE}</li>
                </ul>
            </div>
        </section>
    );
}
