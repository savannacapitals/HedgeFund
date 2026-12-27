import Image from "next/image";
import Link from "next/link";
import { TEAM, TEAM_NOTE } from "@/lib/team";

function initials(name: string) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

/** "Our team" block. Names, roles, photos and bios come from src/lib/team.ts. */
export default function Leadership() {
    return (
        <section className="border-t border-terminal-border" aria-labelledby="team-title">
            <div className="mx-auto max-w-7xl px-6 py-16 lg:py-24">
                <p className="text-sm text-terminal-gold">Leadership</p>
                <h2 id="team-title" className="mt-3 text-4xl font-medium tracking-[-0.03em] text-terminal-text sm:text-5xl">Our team</h2>
                <p className="mt-5 max-w-2xl text-base leading-8 text-terminal-muted sm:text-lg">We will add each person here as they join.</p>
                <ul className="mt-14 space-y-14">
                    {TEAM.map((m) => (
                        <li key={m.name} className="grid gap-10 lg:grid-cols-12 lg:gap-16">
                            <div className="lg:col-span-4">
                                {m.photo ? (
                                    <Image src={m.photo} alt={`Portrait of ${m.name}`} width={720} height={900} sizes="(min-width: 1024px) 380px, 100vw" className="aspect-[4/5] w-full rounded object-cover" />
                                ) : (
                                    <span aria-hidden="true" className="flex aspect-[4/5] w-full items-center justify-center rounded bg-terminal-surface text-6xl font-medium text-terminal-text/60">{initials(m.name)}</span>
                                )}
                            </div>
                            <div className="lg:col-span-8 lg:pt-4">
                                <h3 className="text-3xl font-medium tracking-[-0.02em] text-terminal-text sm:text-4xl">{m.name}</h3>
                                <p className="mt-2 text-base text-terminal-gold">{m.role}</p>
                                {m.bio?.map((p, i) => (
                                    <p key={i} className="mt-6 max-w-2xl text-base leading-8 text-terminal-muted">{p}</p>
                                ))}
                            </div>
                        </li>
                    ))}
                </ul>
                <p className="mt-12 border-t border-terminal-border pt-6 text-sm text-terminal-muted">{TEAM_NOTE} <Link href="/investments/investor-relations/management-biographies" className="text-terminal-gold underline underline-offset-2 hover:text-terminal-text">Management biographies</Link> are part of our investor documents.</p>
            </div>
        </section>
    );
}
