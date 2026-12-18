import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ShareBar from "@/components/ShareBar";
import ChartCard from "@/components/markets/ChartCard";
import { getChart } from "@/lib/markets/data";
import { absoluteUrl } from "@/lib/seo/site";

export const revalidate = 300;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const chart = await getChart((await params).id);
    if (!chart) return { title: "Chart not found", robots: { index: false } };
    return { title: chart.title, description: chart.takeaway, alternates: { canonical: `/markets/chart/${chart.id}` } };
}

export default async function ChartPage({ params }: Props) {
    const chart = await getChart((await params).id);
    if (!chart) notFound();
    return (
        <div className="min-h-screen bg-terminal-bg text-terminal-text">
            <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
                <Link href="/markets" className="text-sm text-terminal-muted underline underline-offset-2">All rates and charts</Link>
                <div className="mt-6"><ChartCard chart={chart} heading="h1" /></div>
                <ShareBar url={absoluteUrl(`/markets/chart/${chart.id}`)} title={chart.title} className="mt-6" />
            </div>
        </div>
    );
}
