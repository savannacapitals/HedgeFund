import { ViewTransition } from "react";

/**
 * Re-mounts on every navigation, so the page content cross-fades between routes
 * (see the ::view-transition rules in globals.css). Browsers without View Transitions navigate as before.
 */
export default function Template({ children }: { children: React.ReactNode }) {
    return <ViewTransition default="auto">{children}</ViewTransition>;
}
