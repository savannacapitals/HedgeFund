/** Public leadership list. Add a person here only once they have agreed to be listed. */
export interface TeamMember {
    name: string;
    role: string;
}

export const TEAM: TeamMember[] = [{ name: "Brian Angwenyi", role: "Founder and Chief Investment Officer" }];

export const TEAM_NOTE = "More team members will be introduced here as they join.";
