"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import BrandMark from "@/components/BrandMark";

// Apple-system type stack: SF Pro on Apple devices, Inter (already loaded) everywhere else.
const SF_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

export default function CertificatePage() {
    const params = useParams();
    const router = useRouter();
    const slug = params?.slug as string;

    const supabase = useMemo(() => createClient(), []);

    const [loading, setLoading] = useState(true);
    const [course, setCourse] = useState<any>(null);
    const [certificate, setCertificate] = useState<any>(null);
    const [origin, setOrigin] = useState("");

    useEffect(() => {
        setOrigin(window.location.origin);

        async function load() {
            if (!slug) return;
            setLoading(true);

            const {
                data: { user },
            } = await supabase.auth.getUser();
            if (!user) {
                router.push("/login");
                return;
            }

            const { data: courseData } = await supabase
                .from("courses")
                .select("id, title, slug")
                .eq("slug", slug)
                .maybeSingle();
            setCourse(courseData);

            if (courseData) {
                // Row-level security only returns the signed-in user's own certificate
                const { data: cert } = await supabase
                    .from("certificates")
                    .select("verification_code, holder_name, issued_at")
                    .eq("user_id", user.id)
                    .eq("course_id", courseData.id)
                    .maybeSingle();
                setCertificate(cert);
            }
            setLoading(false);
        }
        load();
    }, [slug, supabase, router]);

    const pageCls = "min-h-screen bg-terminal-bg text-terminal-text antialiased";

    if (loading) {
        return (
            <div className={`${pageCls} flex items-center justify-center text-sm text-terminal-muted`} style={{ fontFamily: SF_FONT }}>
                Loading certificate…
            </div>
        );
    }

    if (!course || !certificate) {
        return (
            <div className={pageCls} style={{ fontFamily: SF_FONT }}>
                <div className="mx-auto max-w-xl px-6 py-28 text-center">
                    <h1 className="text-3xl font-semibold tracking-[-0.03em]">No certificate yet</h1>
                    <p className="mt-3 text-base text-terminal-muted">Complete every lesson in the course to earn your certificate.</p>
                    <Link href={`/learn/${slug}/lessons`} className="mt-8 inline-flex h-11 items-center rounded-full bg-terminal-gold px-6 text-sm font-semibold text-terminal-bg transition hover:opacity-90">
                        Back to lessons
                    </Link>
                </div>
            </div>
        );
    }

    const issued = new Date(certificate.issued_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
    const verifyUrl = `${origin}/verify/${certificate.verification_code}`;

    return (
        <div className={`${pageCls} px-5 py-10 sm:px-8`} style={{ fontFamily: SF_FONT }}>
            {/* Hides the site header and footer when printing */}
            <style>{`
                @page { size: A4 landscape; margin: 10mm; }
                @media print {
                    header, footer { display: none !important; }
                    body { background: #ffffff !important; }
                }
            `}</style>

            <div className="mx-auto mb-6 flex max-w-4xl items-center justify-between print:hidden">
                <Link href={`/learn/${slug}/lessons`} className="text-sm text-terminal-muted transition hover:text-terminal-text">
                    ← Back to lessons
                </Link>
                <button
                    onClick={() => window.print()}
                    className="inline-flex h-11 items-center rounded-full bg-terminal-gold px-6 text-sm font-semibold text-terminal-bg transition hover:opacity-90"
                >
                    Print or save as PDF
                </button>
            </div>

            {/* Light certificate so it prints cleanly on paper */}
            <div className="mx-auto max-w-4xl rounded-3xl border border-[#D9CFB4] bg-[#FBF9F4] p-10 text-center text-[#14181B] md:p-16 print:rounded-none">
                <BrandMark height={96} tone="light" centered className="mb-6" />
                <p className="text-sm font-medium text-[#8A6D1B]">Savanna Academy</p>
                <h1 className="mt-3 text-4xl font-semibold tracking-[-0.03em] md:text-5xl">Certificate of completion</h1>

                <p className="mt-12 text-base text-[#5C6166]">This certifies that</p>
                <p className="mt-3 inline-block border-b border-[#C5A66A] px-8 pb-2 text-3xl font-semibold tracking-[-0.02em] md:text-4xl">
                    {certificate.holder_name}
                </p>

                <p className="mt-9 text-base text-[#5C6166]">has successfully completed</p>
                <p className="mt-3 text-2xl font-semibold tracking-[-0.02em] md:text-3xl">{course.title}</p>

                <div className="mt-14 flex flex-col items-center gap-6 border-t border-[#E5DECB] pt-8 text-sm md:flex-row md:justify-between">
                    <div className="text-left">
                        <p className="text-[#8A6D1B]">Date issued</p>
                        <p className="mt-1 text-base">{issued}</p>
                    </div>
                    <div className="md:text-right">
                        <p className="text-[#8A6D1B]">Verification code</p>
                        <p className="mt-1 font-mono text-base font-semibold">{certificate.verification_code}</p>
                        <p className="mt-1 break-all text-[#5C6166]">Verify at {verifyUrl}</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
