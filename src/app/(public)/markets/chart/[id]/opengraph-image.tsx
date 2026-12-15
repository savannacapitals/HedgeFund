import { getChart } from "@/lib/markets/data";
import { CHART_IMAGE_SIZE, chartImage } from "@/lib/markets/chart-image";

export const alt = "Savanna Capitals chart";
export const size = CHART_IMAGE_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
    return chartImage(await getChart((await params).id));
}
