import { ImageResponse } from "next/og";
import ChartPlot from "@/components/markets/ChartPlot";
import type { Chart } from "@/lib/markets/model";

export const CHART_IMAGE_SIZE = { width: 1200, height: 630 };

/** A branded picture of one chart, used for link previews and for downloading. */
export function chartImage(chart: Chart | null, headers?: Record<string, string>) {
    return new ImageResponse(
        (
            <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: 56, background: "#11261c", color: "#f7f5ef" }}>
                <div style={{ display: "flex", fontSize: 40, lineHeight: 1.2 }}>{chart?.title || "Savanna Capitals markets"}</div>
                <div style={{ display: "flex", marginTop: 24, height: 340 }}>
                    {chart && <ChartPlot chart={chart} width={1088} height={340} fontSize={20} colors={{ mark: "#d8b876", text: "#f7f5ef", muted: "#b9c7bd", grid: "rgba(247,245,239,.28)", surface: "#11261c" }} />}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "auto", borderTop: "2px solid rgba(216,184,118,.45)", paddingTop: 22, fontSize: 22 }}>
                    <div style={{ display: "flex", color: "#b9c7bd" }}>{chart ? `Source: ${chart.source_name}` : ""}</div>
                    <div style={{ display: "flex", color: "#d8b876" }}>savannacapitals.co.ke</div>
                </div>
            </div>
        ),
        { ...CHART_IMAGE_SIZE, headers },
    );
}
