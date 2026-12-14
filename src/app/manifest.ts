import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "Savanna Capitals",
        short_name: "Savanna",
        description: "Financial intelligence, market research and trading education.",
        start_url: "/",
        display: "browser",
        background_color: "#080d12",
        theme_color: "#080d12",
        icons: [
            { src: "/icon.png", sizes: "any", type: "image/png" },
            { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
        ],
    };
}
