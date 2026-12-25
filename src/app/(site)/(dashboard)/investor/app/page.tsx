import { Empty, requireInvestor } from "@/components/investor/Gate";
import { currentRelease } from "@/lib/investments/investor/appReleaseServer";

export const dynamic = "force-dynamic";

export default async function AppPage() {
    const g = await requireInvestor();
    if (g.blocked) return <>{g.blocked}</>;
    const release = await currentRelease();
    if (!release) return <Empty title="The app is not available yet"><p>Your download will appear here when it is released.</p></Empty>;
    return (
        <div className="max-w-xl space-y-6">
            <div className="space-y-2">
                <h1 className="text-2xl font-semibold tracking-[-0.03em] text-terminal-text">Android app</h1>
                <p className="text-sm leading-6 text-terminal-muted">Savanna Investor is the private app for verified investors. Sign in to it with the same account you use here.</p>
            </div>
            <a className="inline-flex h-12 items-center rounded-full bg-terminal-gold px-8 text-[15px] font-semibold text-terminal-bg transition hover:opacity-90" href="/api/investor/app/download">Download for Android</a>
            <ol className="list-decimal space-y-2 pl-5 text-sm leading-6 text-terminal-muted">
                <li>Open this page on your Android phone and tap Download.</li>
                <li>Open the downloaded file. If your phone asks, allow your browser to install apps.</li>
                <li>Tap Install, then sign in.</li>
            </ol>
            <p className="text-xs leading-5 text-terminal-muted">Build {release.build}. Please do not pass the file on. There is no iPhone version; on an iPhone, use this website.</p>
        </div>
    );
}
