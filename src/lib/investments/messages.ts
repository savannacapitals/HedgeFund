/** The offices an investor can write to. Pure data, safe for server and browser code. */
export const MESSAGE_OFFICES = ["investor_relations", "accounts", "compliance"] as const;
export type MessageOffice = (typeof MESSAGE_OFFICES)[number];

export const OFFICE_INFO: Record<MessageOffice, { label: string; help: string }> = {
    investor_relations: { label: "Investor relations", help: "General questions about the fund and your investment." },
    accounts: { label: "Accounts", help: "Subscriptions, payments, redemptions and statements." },
    compliance: { label: "Compliance", help: "Verification, eligibility and complaints." },
};
export const officeLabel = (o: string) => OFFICE_INFO[o as MessageOffice]?.label ?? o;

export const THREAD_STATUS_LABEL: Record<string, string> = { open: "Waiting for a reply", answered: "Answered", closed: "Closed" };

export const SAFETY_NOTE = "Never send a password, PIN, one-time code or card number. Savanna staff will never ask for one.";

/** The investor has something unread when the office replied after they last looked. */
export const unreadForInvestor = (t: { last_sender: string; last_message_at: string; investor_read_at: string | null }) =>
    t.last_sender === "staff" && (!t.investor_read_at || t.investor_read_at < t.last_message_at);

/** The phone notification for a reply. Generic on purpose: it shows on a locked screen. */
export const REPLY_TITLE = "You have a new message";
export const REPLY_BODY = "Open Savanna Investor to read it.";

/** True when the person can read the resource or any alternative. */
export const readsAny = (resources: string[], canRead: (resource: string) => boolean) => resources.some(canRead);
