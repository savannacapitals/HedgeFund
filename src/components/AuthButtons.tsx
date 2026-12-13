"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { wasManualSignOut } from "@/lib/security/session-policy";

const SIGNOUT_KEY = "sc-manual-signout";

// The sign-in area of the site header. Shows Dashboard and Sign out once signed in.
export default function AuthButtons() {
    const router = useRouter();
    const supabase = useMemo(() => createClient(), []);
    const [signedIn, setSignedIn] = useState(false);
    const [isStaff, setIsStaff] = useState(false);
    const hadSession = useRef(false);

    // Ask the server whether this person is staff, so the Admin link only shows for them.
    async function checkStaff() {
        try {
            const res = await fetch("/api/auth/landing", { cache: "no-store" });
            setIsStaff(res.ok ? !!(await res.json()).isStaff : false);
        } catch {
            setIsStaff(false);
        }
    }

    useEffect(() => {
        supabase.auth.getUser().then(({ data }) => {
            setSignedIn(!!data.user);
            if (data.user) checkStaff();
        });
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
            if (session) hadSession.current = true;
            // Signed out without pressing Sign out (for example the account was used on another device): explain why
            if (event === "SIGNED_OUT" && hadSession.current) {
                let manual = false;
                try { manual = wasManualSignOut(localStorage.getItem(SIGNOUT_KEY)); } catch { /* storage unavailable */ }
                if (!manual) {
                    window.location.assign("/login?reason=session_ended");
                    return;
                }
            }
            setSignedIn(!!session);
            if (session) checkStaff();
            else setIsStaff(false);
        });
        return () => subscription.unsubscribe();
    }, [supabase]);

    async function handleSignOut(e: React.MouseEvent) {
        e.preventDefault();
        try { localStorage.setItem(SIGNOUT_KEY, String(Date.now())); } catch { /* storage unavailable */ }
        await supabase.auth.signOut();
        setSignedIn(false);
        setIsStaff(false);
        router.push("/");
        router.refresh();
    }

    if (signedIn) {
        return (
            <>
                {isStaff && <Link href="/admin/dashboard" className="sign-in-link">Admin</Link>}
                <Link href="/dashboard" className="sign-in-link">Dashboard</Link>
                <a href="/" onClick={handleSignOut} className="header-cta">Sign out</a>
            </>
        );
    }

    return (
        <>
            <Link href="/login" className="sign-in-link">Sign in</Link>
            <Link href="/register" className="header-cta">Get started</Link>
        </>
    );
}
