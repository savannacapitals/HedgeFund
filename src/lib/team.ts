/** Public leadership list. Add a person here only once they have agreed to be listed. */
export interface TeamMember {
    slug: string;
    name: string;
    role: string;
    /** Path under /public. Leave out to show initials instead. */
    photo?: string;
    /** Short biography, one paragraph per item. */
    bio?: string[];
}

export const TEAM: TeamMember[] = [
    {
        slug: "brian-angwenyi",
        name: "Brian Angwenyi",
        role: "Founder and Chief Investment Officer",
        photo: "/team/brian-angwenyi.webp",
        bio: [
            "Brian Angwenyi is the Founder of Savanna Capitals, an emerging investment and financial research firm focused on advancing Africa's investment landscape. With a background in Economics and Finance, he is driven by a vision to bridge the gap between capital, financial intelligence, and investment opportunities across African markets.",
            "His interests span capital markets, macroeconomic research, portfolio strategy, and financial innovation. Through Savanna Capitals, he aims to contribute to the development of a more sophisticated, data-driven investment ecosystem in Africa, with a long-term ambition of building a globally competitive African investment institution.",
        ],
    },
];

export const TEAM_NOTE = "More team members will be introduced here as they join.";
