import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LEGAL_DOCS, LEGAL_UPDATED, getLegalDoc } from "@/lib/legal/content";

export const dynamicParams = false;

export function generateStaticParams() {
    return LEGAL_DOCS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const slug = (await params).slug;
    const doc = getLegalDoc(slug);
    if (!doc) return {};
    return { title: doc.title, description: doc.summary, alternates: { canonical: `/legal/${slug}` } };
}

const SF_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
    const doc = getLegalDoc((await params).slug);
    if (!doc) notFound();

    const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
    const contact = (text: string) => text.replaceAll("{contact}", email || "the Contact button at the bottom right of this page");
    const id = (i: number) => `s${i + 1}`;

    return (
        <div className="min-h-screen bg-terminal-bg text-terminal-text antialiased" style={{ fontFamily: SF_FONT }}>
            <div className="mx-auto max-w-[1100px] px-5 pb-24 pt-14 sm:px-8 sm:pt-20 lg:px-12">
                <header className="mx-auto max-w-3xl text-center">
                    <p className="text-sm font-medium text-terminal-emerald">Legal</p>
                    <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{doc.title}</h1>
                    <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-terminal-muted">{doc.summary}</p>
                    <p className="mt-4 text-sm text-terminal-muted">Last updated {LEGAL_UPDATED}</p>
                </header>

                <nav aria-label="Legal pages" className="mx-auto mt-10 flex max-w-3xl flex-wrap justify-center gap-2">
                    {LEGAL_DOCS.map((d) => (
                        <Link
                            key={d.slug}
                            href={`/legal/${d.slug}`}
                            aria-current={d.slug === doc.slug ? "page" : undefined}
                            className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                                d.slug === doc.slug ? "bg-terminal-text text-terminal-bg" : "bg-terminal-text/[0.06] text-terminal-muted hover:text-terminal-text"
                            }`}
                        >
                            {d.title}
                        </Link>
                    ))}
                </nav>

                <div className="mx-auto mt-14 grid max-w-3xl gap-12 lg:max-w-none lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
                    <aside className="hidden lg:block">
                        <nav aria-label="On this page" className="sticky top-24 text-sm">
                            <p className="mb-3 font-medium text-terminal-text">On this page</p>
                            <ol className="space-y-2 border-l border-terminal-border">
                                {doc.blocks.map((b, i) => (
                                    <li key={b.heading}>
                                        <a href={`#${id(i)}`} className="-ml-px block border-l border-transparent py-0.5 pl-4 text-terminal-muted transition hover:border-terminal-text hover:text-terminal-text">
                                            {b.heading}
                                        </a>
                                    </li>
                                ))}
                            </ol>
                        </nav>
                    </aside>

                    <article className="max-w-3xl">
                        {doc.blocks.map((b, i) => (
                            <section key={b.heading} id={id(i)} className="scroll-mt-24 border-t border-terminal-border py-8 first:border-t-0 first:pt-0">
                                <h2 className="text-xl font-semibold tracking-[-0.02em] sm:text-2xl">{b.heading}</h2>
                                {b.paragraphs?.map((p) => (
                                    <p key={p} className="mt-4 text-[15px] leading-7 text-terminal-muted">{contact(p)}</p>
                                ))}
                                {b.bullets && (
                                    <ul className="mt-4 space-y-3 text-[15px] leading-7 text-terminal-muted">
                                        {b.bullets.map((x) => (
                                            <li key={x} className="flex gap-3">
                                                <span aria-hidden="true" className="mt-3 h-1 w-1 shrink-0 rounded-full bg-terminal-emerald" />
                                                <span>{contact(x)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        ))}
                        <p className="mt-6 border-t border-terminal-border pt-6 text-sm text-terminal-muted">
                            Questions about this page? <Link href="/contact" className="text-terminal-emerald underline underline-offset-2">Contact us</Link>.
                        </p>
                    </article>
                </div>
            </div>
        </div>
    );
}
