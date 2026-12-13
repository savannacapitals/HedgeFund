import Image from "next/image";
import SectionHeader from "@/components/investments/SectionHeader";
import { TEAM, TEAM_NOTE, type TeamMember } from "@/lib/team";

function initials(name: string) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

function Feature({ m }: { m: TeamMember }) {
    return (
        <li className="grid gap-8 rounded-3xl border border-terminal-border bg-terminal-surface p-6 sm:p-8 md:grid-cols-12 md:items-center">
            <div className="md:col-span-4 lg:col-span-3">
                {m.photo ? (
                    <Image src={m.photo} alt={`Portrait of ${m.name}`} width={720} height={720} sizes="(min-width: 1024px) 280px, (min-width: 768px) 33vw, 100vw" className="aspect-square w-full max-w-sm rounded-2xl object-cover" />
                ) : (
                    <span aria-hidden="true" className="flex aspect-square w-full max-w-sm items-center justify-center rounded-2xl bg-terminal-text/[0.08] text-5xl font-semibold text-terminal-text">
                        {initials(m.name)}
                    </span>
                )}
            </div>
            <div className="md:col-span-8 lg:col-span-9">
                <h3 className="text-2xl font-semibold tracking-[-0.02em] text-terminal-text">{m.name}</h3>
                <p className="mt-1 text-sm font-medium text-terminal-emerald">{m.role}</p>
                {m.bio?.map((p, i) => (
                    <p key={i} className="mt-4 max-w-3xl text-base leading-8 text-terminal-muted">{p}</p>
                ))}
            </div>
        </li>
    );
}

/** "Meet the team" block. Names, roles, photos and bios come from src/lib/team.ts. */
export default function Leadership() {
    return (
        <section className="border-t border-terminal-border" aria-labelledby="team-title">
            <div className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
                <SectionHeader id="team-title" eyebrow="Leadership" title="The people behind Savanna Capitals." lead="Investment decisions start with accountable people. We will introduce each team member here as they join." />
                <ul className="mt-10 grid gap-4">
                    {TEAM.map((m) => <Feature key={m.name} m={m} />)}
                    <li className="rounded-2xl border border-dashed border-terminal-border p-6 text-sm leading-6 text-terminal-muted">{TEAM_NOTE}</li>
                </ul>
            </div>
        </section>
    );
}
