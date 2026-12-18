import { getChart } from "@/lib/markets/data";
import { chartImage } from "@/lib/markets/chart-image";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    const chart = await getChart((await params).id);
    if (!chart) return new Response("Chart not found", { status: 404 });
    return chartImage(chart, { "Content-Disposition": `attachment; filename="savanna-chart-${chart.id.slice(0, 8)}.png"` });
}
