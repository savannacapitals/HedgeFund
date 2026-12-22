/**
 * The text of the legal pages. Plain data so it is easy to read and edit.
 * "{contact}" is replaced on the page with the contact email (NEXT_PUBLIC_CONTACT_EMAIL) or a pointer to the Contact button.
 * These pages describe what the platform actually does today. Have a lawyer review them, and update them when the platform changes.
 */

export const LEGAL_UPDATED = "14 December 2026";

export interface LegalBlock {
    heading: string;
    paragraphs?: string[];
    bullets?: string[];
}
export interface LegalDoc {
    slug: string;
    title: string;
    summary: string;
    blocks: LegalBlock[];
}

export const LEGAL_DOCS: LegalDoc[] = [
    {
        slug: "terms",
        title: "Terms of use",
        summary: "The rules for using the Savanna Capitals website, Academy and community.",
        blocks: [
            {
                heading: "About these terms",
                paragraphs: [
                    "These terms apply when you visit this website, create an account, buy a course, join private tutoring or the Killzone Journal, or send us a message. By creating an account or paying for anything, you agree to them. If you do not agree, please do not use the platform.",
                    "\"Savanna Capitals\", \"we\" and \"us\" mean the team that runs this website and the Savanna Academy. You can reach us at {contact}.",
                ],
            },
            {
                heading: "What we provide",
                paragraphs: [
                    "Savanna Capitals publishes market research and runs Savanna Academy, which teaches trading and investment skills. We also offer private tutoring and a paid online class called The Killzone Journal.",
                    "Everything we publish or teach is education and general information. It is not investment, legal, tax or accounting advice, and it does not take your personal situation into account. See our Disclaimer for more.",
                    "The Savanna Strategic Opportunities Fund is authorised in Mauritius and open to eligible investors by application. Nothing on this website is an offer or a solicitation. Investment is made only under the fund's offering documents.",
                ],
            },
            {
                heading: "Your account",
                bullets: [
                    "You must be 18 or older to create an account.",
                    "Give us accurate details and keep your sign-in details private. You are responsible for what happens on your account.",
                    "An account is for one person. Sharing an account is not allowed. To protect members, one account can be signed in on up to two devices at the same time, and an older sign-in may be ended when a third one starts.",
                    "Each email address can have only one account.",
                    "Tell us at once if you think someone else has used your account.",
                ],
            },
            {
                heading: "Courses, tutoring and the Killzone Journal",
                bullets: [
                    "Courses: you get access to a course after your payment is confirmed. Course content is for your own learning and may not be copied, resold or shared.",
                    "Certificates: a certificate shows you completed a course. It is not a professional qualification or a licence to give advice or manage money.",
                    "Private tutoring: each month is a separate purchase. A month gives you 8 sessions, 2 each week, booked on Google Calendar after payment. Your access starts when payment is confirmed, runs for one calendar month and ends at the end of that month. It does not renew by itself. Places are limited and are given as payments are confirmed.",
                    "The Killzone Journal: access is for one month from payment and ends at the end of that month. It does not renew by itself. Students who have paid for a course may have access included, as shown on the site. The Killzone Journal is an online class with other traders. What members say there is their own view, not our advice.",
                    "Sessions are taught by us for education. We do not promise any result from lessons or tutoring.",
                ],
            },
            {
                heading: "Prices and payment",
                paragraphs: [
                    "Prices are shown in US dollars at checkout. You can pay by Pochi la Biashara (M-Pesa), bank transfer or a USDC stablecoin transfer, where offered. Some payments confirm automatically. Others are confirmed by our team after we see the money, so access may start a little after you pay.",
                    "You are responsible for sending the full amount, using the details and reference shown at checkout, and for any bank, network or mobile-money fees. Crypto transfers cannot be reversed, so check the network and address carefully.",
                    "Refunds are covered by our Refund policy.",
                ],
            },
            {
                heading: "How you may use the platform",
                paragraphs: ["You agree not to:"],
                bullets: [
                    "break the law, or use the platform to harm, harass or mislead anyone;",
                    "try to get into accounts, systems or data that are not yours, or probe, scan or overload the platform;",
                    "copy, scrape, record or redistribute course lessons, research, tutoring sessions or community discussions without our written permission;",
                    "share your account, or help others to get around payment or access limits;",
                    "post spam, scams, offers to manage other people's money, or posts that promise returns, in any community or message;",
                    "upload anything that infringes someone else's rights or contains malicious code.",
                ],
            },
            {
                heading: "Our content",
                paragraphs: [
                    "The research, lessons, design, logos and other material on this platform belong to Savanna Capitals or the people who license it to us. We give you a personal, non-transferable right to read and use it for your own learning. You may quote short extracts with credit to Savanna Capitals.",
                ],
            },
            {
                heading: "Third-party services",
                paragraphs: [
                    "The platform links to or relies on services run by others, such as Google (sign-in and Calendar), Telegram (the community), your bank or mobile-money provider, and blockchain networks. Their own terms apply when you use them, and we are not responsible for how they work.",
                ],
            },
            {
                heading: "Availability and changes",
                paragraphs: [
                    "We work to keep the platform running, but we cannot promise it will always be available or error-free. We may change or remove features, courses or prices. We will not change the price of a month you have already paid for.",
                    "We may update these terms. The date at the top shows the latest version. If you keep using the platform after a change, you accept the new terms.",
                ],
            },
            {
                heading: "Ending your access",
                paragraphs: [
                    "You can stop using the platform at any time and ask us to close your account. We may suspend or end access if you break these terms, share an account, or put other members or the platform at risk. Where we end access because of your breach, we do not owe a refund for the rest of that period.",
                ],
            },
            {
                heading: "Our responsibility",
                paragraphs: [
                    "The platform and its content are provided \"as is\". To the extent the law allows, we are not responsible for losses that come from relying on our content, from trading or investing decisions you make, from outages or from things outside our control. Trading and investing carry a risk of losing money, including all of what you put in.",
                    "Nothing in these terms limits any right you have under the law that cannot be limited, or our responsibility for fraud or for death or personal injury caused by negligence.",
                ],
            },
            {
                heading: "Contact",
                paragraphs: ["Questions about these terms: {contact}."],
            },
        ],
    },
    {
        slug: "privacy",
        title: "Privacy policy",
        summary: "What personal information we collect, why, who we share it with and your rights.",
        blocks: [
            {
                heading: "Who we are",
                paragraphs: [
                    "Savanna Capitals runs this website and Savanna Academy, and is responsible for the personal information described here. Our office is in Nairobi, Kenya. You can contact us about privacy at {contact}.",
                ],
            },
            {
                heading: "What we collect",
                bullets: [
                    "Account details: your name, email address and, if you sign in with Google, the name and email Google shares with us. We do not see your Google password.",
                    "Learning activity: the courses you enrol in, your lesson and quiz progress and your certificates.",
                    "Orders and payments: what you bought, the amount, the payment method and reference, the status, and the time. For bank, mobile-money and stablecoin payments we also see the details the payment provider or the network gives us, such as a transaction reference or a wallet address. We do not store your card, PIN or wallet keys.",
                    "Tutoring and community: when your month starts and ends, and whether you hold a Killzone Journal pass. Telegram and Google handle the details of the chat and your calendar booking.",
                    "Messages and enquiries: what you write in the Contact form or an investor enquiry (name, email, country, type of investor, your message), and the page you sent it from.",
                    "Security and technical data: sign-in sessions, a device or session identifier, your IP address (kept in a scrambled form for spam limits, and in plain form in our security log for administrator actions) and basic browser information.",
                    "Email updates: if you sign up for research by email, your email address, the page you signed up on and when.",
                    "Preferences: your light or dark theme setting, stored in your browser.",
                ],
            },
            {
                heading: "Why we use it",
                bullets: [
                    "To run your account and give you the courses, tutoring and community you paid for (to perform our contract with you).",
                    "To take and confirm payments, issue certificates and keep our financial records.",
                    "To reply to your messages and investor enquiries.",
                    "To email you research and Academy news if you signed up for it (your consent). Contact us at any time to be removed.",
                    "To keep the platform secure: preventing account sharing, fraud, spam and attacks (our legitimate interest).",
                    "To understand how the site performs and fix problems, using privacy-friendly measurements.",
                    "To meet legal duties, such as record keeping, tax and responding to lawful requests.",
                    "With your consent, where the law asks for it. You can withdraw consent at any time.",
                ],
            },
            {
                heading: "Who we share it with",
                paragraphs: [
                    "We do not sell your personal information. We share it only with the services that help us run the platform, and only what they need:",
                ],
                bullets: [
                    "Supabase: our database and sign-in service.",
                    "Vercel: website hosting and speed measurements.",
                    "Google: sign-in with Google, and Google Calendar for tutoring bookings.",
                    "Telegram: the Killzone Journal community, if you join it.",
                    "Payment channels: your bank or mobile-money provider (for example Safaricom for Pochi la Biashara) and the blockchain network for stablecoin transfers. Blockchain transactions are public.",
                    "Professional advisers, auditors and authorities, when we are legally required or need advice.",
                    "A buyer or partner, if the business changes hands. We would tell you first where the law requires it.",
                ],
            },
            {
                heading: "Moving data between countries",
                paragraphs: [
                    "Our providers may store or process information in countries other than the one you live in. Where we send personal information abroad, we use providers that protect it and we take steps required by the data protection law that applies to you.",
                ],
            },
            {
                heading: "How long we keep it",
                paragraphs: [
                    "We keep information only as long as we need it for the reasons above. Account and learning records are kept while your account is open. Payment and order records are kept as long as our financial and legal duties require. Messages and enquiries are kept as long as it takes to deal with them and for a reasonable time afterwards. When we no longer need information, we delete it or make it anonymous.",
                ],
            },
            {
                heading: "Your rights",
                paragraphs: [
                    "Depending on where you live, including under Kenya's Data Protection Act, 2019, and similar laws elsewhere, you may have the right to:",
                ],
                bullets: [
                    "ask what personal information we hold about you and get a copy;",
                    "have wrong information corrected;",
                    "ask us to delete information we no longer need;",
                    "object to or limit how we use it, and withdraw consent you gave;",
                    "receive your information in a portable form;",
                    "complain to a data protection authority. In Kenya this is the Office of the Data Protection Commissioner.",
                ],
            },
            {
                heading: "How to use your rights",
                paragraphs: [
                    "Write to us at {contact} from the email address on your account. We may ask you to confirm who you are first, and we aim to reply within a month. Some information, such as payment records, we must keep by law, so we may not be able to delete all of it.",
                ],
            },
            {
                heading: "Keeping information safe",
                paragraphs: [
                    "We protect the platform with encrypted connections, access controls so that people see only what their role allows, rate limits against abuse, and an audit trail of administrator actions. No system is perfectly secure, so please use a strong, unique password and do not share it. If a breach affects your information, we will tell you and the authorities as the law requires.",
                ],
            },
            {
                heading: "Children",
                paragraphs: [
                    "The platform is for people aged 18 and over. We do not knowingly collect information from anyone under 18. If you think a child has given us information, contact us and we will delete it.",
                ],
            },
            {
                heading: "Changes to this policy",
                paragraphs: ["We will update this page when our practices change. The date at the top shows the latest version."],
            },
        ],
    },
    {
        slug: "cookies",
        title: "Cookies and storage",
        summary: "The small files and browser storage this website uses, and why.",
        blocks: [
            {
                heading: "What this page covers",
                paragraphs: [
                    "Cookies are small files a website saves in your browser. Browsers can also keep data in \"local storage\". This page lists what this website uses.",
                ],
            },
            {
                heading: "What we use",
                bullets: [
                    "Sign-in cookies (required): keep you signed in and keep your account secure. They are set by our sign-in service, Supabase, only when you sign in. Without them you cannot use your account.",
                    "Theme setting (preference): remembers whether you chose light or dark. It is kept in your browser's local storage and never sent to us.",
                    "Sign-out marker (required): a short note in your browser that helps us tell a deliberate sign-out from a session that was ended elsewhere.",
                    "Speed measurements: we use Vercel Speed Insights to see how fast pages load. It does not use cookies to follow you around the web.",
                ],
            },
            {
                heading: "What we do not use",
                paragraphs: [
                    "We do not use advertising cookies, and we do not sell or share your browsing with advertisers. If we add analytics or marketing tools that need your consent, we will ask first and update this page.",
                ],
            },
            {
                heading: "Third-party services",
                paragraphs: [
                    "If you choose Continue with Google, go to Telegram, or open the Google Calendar booking page, those services may set their own cookies under their own policies.",
                ],
            },
            {
                heading: "Your choices",
                paragraphs: [
                    "You can delete cookies and site data in your browser settings, or block them. If you block the required sign-in cookies, you will not be able to stay signed in. More about how we handle your information is in our Privacy policy.",
                ],
            },
        ],
    },
    {
        slug: "refunds",
        title: "Refund policy",
        summary: "How refunds work for courses, private tutoring and the Killzone Journal.",
        blocks: [
            {
                heading: "In short",
                paragraphs: [
                    "Digital learning is available as soon as your payment is confirmed, so refunds are not automatic. We look at every request fairly and individually. If we approve a refund, your access to what you bought ends.",
                ],
            },
            {
                heading: "When we will refund",
                bullets: [
                    "You paid twice for the same thing, or paid the wrong amount because of our error.",
                    "You paid, but we could not give you access and could not fix it within a reasonable time.",
                    "Private tutoring: we could not offer you the sessions you paid for in that month.",
                    "Anything the law says we must refund.",
                ],
            },
            {
                heading: "When we may refund",
                paragraphs: [
                    "If you ask soon after paying and have used little or none of what you bought, we may refund in full or in part. We decide this case by case. Having used most of a course, attended sessions, or joined the Killzone Journal for most of the month makes a refund less likely.",
                ],
            },
            {
                heading: "When we will not refund",
                bullets: [
                    "You changed your mind after using most of the product or month.",
                    "Your account was ended for breaking our terms, including sharing an account.",
                    "You missed booked sessions. You can book again within your month if places in the calendar allow.",
                    "Losses from trading or investing. Our lessons are education and promise no results.",
                ],
            },
            {
                heading: "How to ask",
                paragraphs: [
                    "Write to {contact} from your account email, with your order reference and a short reason. We will reply with a decision.",
                ],
            },
            {
                heading: "How refunds are paid",
                paragraphs: [
                    "Approved refunds are sent back to you by the same kind of method you used where that is possible (mobile money, bank transfer or stablecoin). Because we confirm and return payments by hand, it can take a few working days. Stablecoin refunds go to a wallet address you give us, and we cannot recover money sent to a wrong address. Fees charged by your bank, mobile-money provider or the network may not be refundable.",
                ],
            },
            {
                heading: "Tutoring and Killzone months",
                paragraphs: [
                    "Both are bought one month at a time and do not renew by themselves, so there is nothing to cancel. Your access ends at the end of the month you paid for.",
                ],
            },
        ],
    },
    {
        slug: "disclaimer",
        title: "Disclaimer",
        summary: "Our content is education and general information, not investment advice.",
        blocks: [
            {
                heading: "Not investment advice",
                paragraphs: [
                    "Research, articles, courses, tools, tutoring and community discussions on this platform are for education and general information. They are not investment, financial, legal, tax or accounting advice, and they are not a recommendation to buy, sell or hold any asset. We do not know your goals, finances or risk tolerance. Speak to a suitably qualified adviser before you make a financial decision.",
                ],
            },
            {
                heading: "Risk of loss",
                paragraphs: [
                    "Trading and investing involve a risk of loss, including the loss of everything you put in. Leveraged and speculative products can lose more quickly. Past results and examples are not a guide to what will happen next. Nothing on this platform promises or implies a profit or a particular return.",
                ],
            },
            {
                heading: "The fund",
                paragraphs: [
                    "The Savanna Strategic Opportunities Fund is authorised in Mauritius and open to eligible investors by application. Nothing on this website is an offer, an invitation or a solicitation. Investment is made only under the fund's offering documents, by eligible investors, once our checks are complete. Figures in the fee calculator use example values you can change. They are not forecasts.",
                ],
            },
            {
                heading: "Tools and calculators",
                paragraphs: [
                    "Calculators, such as the position size and fee calculators, show simple arithmetic on the numbers you enter. They do not account for taxes, spreads, slippage, gaps in the market or other costs, and the answers can be wrong if the inputs are.",
                ],
            },
            {
                heading: "Accuracy",
                paragraphs: [
                    "We take care to be accurate, but information can be out of date or contain errors, and markets change quickly. Check important facts with a primary source. We are not responsible for losses from relying on this material.",
                ],
            },
            {
                heading: "Community and tutoring",
                paragraphs: [
                    "People in the Killzone Journal and in tutoring sessions give their own views for learning. A comment or example is not a signal, a tip or advice, and you should not copy it with money you cannot afford to lose.",
                ],
            },
            {
                heading: "Regulation",
                paragraphs: [
                    "Savanna Capitals does not hold itself out as a licensed investment adviser, broker or fund manager by publishing this material. See also our Terms of use and the investment risk page.",
                ],
            },
        ],
    },
];

export function getLegalDoc(slug: string) {
    return LEGAL_DOCS.find((d) => d.slug === slug);
}
