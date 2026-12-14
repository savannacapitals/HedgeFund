import { ImageResponse } from "next/og";

export const SOCIAL_CARD_SIZE = { width: 1200, height: 630 };

/** The picture shown when a page is shared: its own title on the brand background. */
export function socialCard(label: string, title: string) {
    const text = title.length > 110 ? `${title.slice(0, 107).trimEnd()}...` : title;
    return new ImageResponse(
        (
            <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#11261c", color: "#f7f5ef" }}>
                <div style={{ display: "flex", fontSize: 30, color: "#d8b876" }}>{label}</div>
                <div style={{ display: "flex", fontSize: text.length > 60 ? 58 : 72, lineHeight: 1.12, letterSpacing: -2 }}>{text}</div>
                <div style={{ display: "flex", justifyContent: "space-between", borderTop: "2px solid rgba(216,184,118,.45)", paddingTop: 28, fontSize: 30 }}>
                    <div style={{ display: "flex" }}>Savanna Capitals</div>
                    <div style={{ display: "flex", color: "#d8b876" }}>savannacapitals.co.ke</div>
                </div>
            </div>
        ),
        SOCIAL_CARD_SIZE,
    );
}
