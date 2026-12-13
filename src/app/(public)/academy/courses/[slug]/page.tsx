"use client";

import { useState, useEffect } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "../../../../../lib/supabase/client";
import { formatPrice } from "@/lib/promotions/pricing";

interface Quote {
    subtotal: number;
    discount: number;
    total: number;
    currency: string;
    promotion: { id: string; headline: string; code: string | null; endsAt: string | null } | null;
}

// Apple-system type stack: SF Pro on Apple devices, Inter (already loaded) everywhere else.
const SF_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

export default function CourseLandingPage() {
    const params = useParams();
    const router = useRouter();
    const slug = params?.slug as string;

    const [course, setCourse] = useState<any>(null);
    const [modules, setModules] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [enrolling, setEnrolling] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [isEnrolled, setIsEnrolled] = useState(false);
    const [quote, setQuote] = useState<Quote | null>(null);
    const [codeInput, setCodeInput] = useState("");
    const [appliedCode, setAppliedCode] = useState("");
    const [codeError, setCodeError] = useState("");
    const [applying, setApplying] = useState(false);

    const supabase = createClient();

    // The server works out the price (including any automatic offer) so what is shown is what is charged
    async function fetchQuote(courseId: string, code?: string) {
        try {
            const res = await fetch("/api/promotions/quote", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ courseId, code }),
            });
            const json = await res.json();
            if (res.ok) {
                setQuote(json.quote);
                setCodeError(json.codeError || "");
                setAppliedCode(code && !json.codeError && json.quote?.promotion?.code === code.toUpperCase() ? code.toUpperCase() : "");
            } else if (code) {
                setCodeError(json.error || "Could not check that code.");
            }
        } catch {
            if (code) setCodeError("Could not check that code. Please try again.");
        }
    }

    async function applyCode() {
        if (!course || !codeInput.trim()) return;
        setApplying(true);
        setCodeError("");
        await fetchQuote(course.id, codeInput.trim());
        setApplying(false);
    }

    useEffect(() => {
        async function loadCourseData() {
            if (!slug) return;
            setLoading(true);

            // 1. Get current user session
            const { data: { user } } = await supabase.auth.getUser();
            setUser(user);

            // 2. Fetch course details
            const { data: courseData, error: courseError } = await supabase
                .from("courses")
                .select("*")
                .eq("slug", slug)
                .single();

            if (courseError || !courseData) {
                console.error("Course not found:", courseError);
                setLoading(false);
                return;
            }

            setCourse(courseData);
            if (Number(courseData.price) > 0) fetchQuote(courseData.id);
            // 3. Fetch modules, then lessons from the safe curriculum view
            const { data: modulesData } = await supabase
                .from("course_modules")
                .select("*")
                .eq("course_id", courseData.id)
                .order("order_index", { ascending: true });

            if (modulesData && modulesData.length > 0) {
                const { data: lessonsData } = await supabase
                    .from("course_curriculum")
                    .select("*")
                    .in("module_id", modulesData.map((m) => m.id))
                    .order("order_index", { ascending: true });

                setModules(
                    modulesData.map((m) => ({
                        ...m,
                        course_lessons: (lessonsData ?? []).filter((l) => l.module_id === m.id),
                    }))
                );
            } else {
                setModules([]);
            }

            // 4. Check if user is enrolled
            if (user) {
                const { data: enrolmentData } = await supabase
                    .from("course_enrolments")
                    .select("*")
                    .eq("user_id", user.id)
                    .eq("course_id", courseData.id)
                    .maybeSingle();

                if (enrolmentData) {
                    setIsEnrolled(true);
                }
            }

            setLoading(false);
        }

        loadCourseData();
    }, [slug, supabase]);

    const handleEnrol = async () => {
        if (!user) {
            router.push("/login");
            return;
        }

        setEnrolling(true);
        try {
            // The server checks the price, creates the order and decides where to send the user
            const res = await fetch("/api/academy/enrol", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ courseId: course.id, promoCode: appliedCode || undefined }),
            });
            const result = await res.json();

            if (!res.ok) {
                throw new Error(result.error || "Failed to start enrolment.");
            }

            router.push(result.redirectTo);
        } catch (err: any) {
            alert("Enrolment error: " + err.message);
            setEnrolling(false);
        }
    };

    const shell = "min-h-screen bg-terminal-bg text-terminal-text antialiased";

    if (loading) {
        return (
            <div className={shell} style={{ fontFamily: SF_FONT }}>
                <div className="mx-auto max-w-7xl px-6 pb-20 pt-16">
                    <p role="status" className="sr-only">Loading course</p>
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="mt-6 h-12 w-full max-w-2xl" />
                    <Skeleton className="mt-4 h-5 w-full max-w-xl" />
                    <div className="mt-10 grid gap-8 lg:grid-cols-12">
                        <div className="grid gap-4 lg:col-span-8">
                            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
                        </div>
                        <Skeleton className="h-80 rounded-3xl lg:col-span-4" />
                    </div>
                </div>
            </div>
        );
    }

    if (!course) {
        return (
            <div className={shell} style={{ fontFamily: SF_FONT }}>
                <div className="mx-auto max-w-xl px-6 py-28 text-center">
                    <h1 className="text-3xl font-semibold tracking-[-0.03em]">Course not found</h1>
                    <p className="mt-3 text-base text-terminal-muted">This course doesn&apos;t exist or is no longer published.</p>
                    <Link href="/academy" className="mt-8 inline-flex h-11 items-center rounded-full bg-terminal-gold px-6 text-sm font-semibold text-terminal-bg transition hover:opacity-90">
                        Back to courses
                    </Link>
                </div>
            </div>
        );
    }

    const currency = quote?.currency || course.currency || "USD";
    const price = quote ? quote.total : Number(course.price);
    const isFree = Number(course.price) === 0;
    const lessonCount = modules.reduce((n, m) => n + (m.course_lessons?.length || 0), 0);

    return (
        <div className={shell} style={{ fontFamily: SF_FONT }}>
            <div className="mx-auto max-w-[1240px] px-5 pb-24 pt-8 sm:px-8 lg:px-12">
                <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 text-sm text-terminal-muted">
                    <Link href="/academy" className="transition hover:text-terminal-text">Academy</Link>
                    {course.category && (<><span aria-hidden="true">/</span><span>{course.category}</span></>)}
                </nav>

                <div className="mt-10 grid grid-cols-1 gap-14 lg:grid-cols-[1fr_380px] lg:gap-16">
                    {/* Overview and curriculum */}
                    <div>
                        <p className="text-sm font-medium text-terminal-emerald">{course.category || "Finance"}</p>
                        <h1 className="mt-3 text-4xl font-semibold leading-[1.06] tracking-[-0.035em] sm:text-5xl lg:text-[56px]">{course.title}</h1>
                        {course.description && <p className="mt-6 max-w-2xl text-lg leading-8 text-terminal-muted">{course.description}</p>}

                        <dl className="mt-10 grid max-w-2xl grid-cols-3 divide-x divide-terminal-border border-y border-terminal-border py-5">
                            {[
                                ["Level", course.level || "All levels"],
                                ["Duration", course.duration_hours ? `${course.duration_hours} hours` : "Self-paced"],
                                ["Lessons", lessonCount > 0 ? String(lessonCount) : "—"],
                            ].map(([label, value]) => (
                                <div key={label} className="px-4 first:pl-0">
                                    <dt className="text-xs text-terminal-muted">{label}</dt>
                                    <dd className="mt-1 text-base font-semibold tabular-nums sm:text-lg">{value}</dd>
                                </div>
                            ))}
                        </dl>

                        <section className="mt-16">
                            <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Curriculum</h2>
                            {modules.length === 0 ? (
                                <p className="mt-4 text-base text-terminal-muted">The curriculum for this course will be published soon.</p>
                            ) : (
                                <div className="mt-6 space-y-4">
                                    {modules.map((module, mIdx) => (
                                        <div key={module.id} className="rounded-2xl border border-terminal-border bg-terminal-surface p-6">
                                            <p className="text-sm text-terminal-muted tabular-nums">Module {mIdx + 1}</p>
                                            <h3 className="mt-1 text-lg font-semibold tracking-[-0.02em]">{module.title}</h3>
                                            {module.description && <p className="mt-1.5 text-sm leading-6 text-terminal-muted">{module.description}</p>}
                                            {module.course_lessons?.length > 0 && (
                                                <ul className="mt-4 divide-y divide-terminal-border border-t border-terminal-border">
                                                    {module.course_lessons.map((lesson: any, lIdx: number) => (
                                                        <li key={lesson.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                                                            <span className="min-w-0"><span className="mr-3 text-terminal-muted tabular-nums">{lIdx + 1}</span>{lesson.title}</span>
                                                            {lesson.content_type && <span className="shrink-0 text-xs capitalize text-terminal-muted">{String(lesson.content_type).replace(/_/g, " ")}</span>}
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Pricing and enrolment */}
                    <aside>
                        <div className="rounded-3xl border border-terminal-border bg-terminal-surface p-7 lg:sticky lg:top-6">
                            <p className="text-sm text-terminal-muted">Tuition</p>
                            <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
                                <span className="text-4xl font-semibold tracking-[-0.03em] tabular-nums">{isFree ? "Free" : formatPrice(price, currency)}</span>
                                {quote && quote.discount > 0 && <s className="text-base text-terminal-muted tabular-nums">{formatPrice(quote.subtotal, quote.currency)}</s>}
                            </div>
                            {quote && quote.discount > 0 && quote.promotion && (
                                <p className="mt-3 text-sm leading-6 text-terminal-emerald">
                                    <span className="font-semibold">{quote.promotion.headline}</span>
                                    <span className="block text-terminal-muted">You save {formatPrice(quote.discount, quote.currency)}</span>
                                </p>
                            )}

                            {isEnrolled ? (
                                <Link href={`/learn/${course.slug}/lessons`} className="mt-7 flex h-12 w-full items-center justify-center rounded-full bg-terminal-emerald text-[15px] font-semibold text-terminal-bg transition hover:opacity-90">
                                    Continue learning
                                </Link>
                            ) : (
                                <div className="mt-7 space-y-4">
                                    {!isFree && (
                                        <div>
                                            <label htmlFor="promo-code" className="mb-1.5 block text-sm text-terminal-muted">Promo code</label>
                                            <div className="flex gap-2">
                                                <input
                                                    id="promo-code"
                                                    value={codeInput}
                                                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                                                    onKeyDown={(e) => e.key === "Enter" && applyCode()}
                                                    maxLength={24}
                                                    autoComplete="off"
                                                    spellCheck={false}
                                                    placeholder="Enter code"
                                                    className="h-11 min-w-0 flex-1 rounded-full border border-terminal-border bg-terminal-bg px-4 text-sm uppercase tracking-wider outline-none transition placeholder:normal-case placeholder:tracking-normal placeholder:text-terminal-muted focus:border-terminal-emerald"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={applyCode}
                                                    disabled={applying || !codeInput.trim()}
                                                    className="h-11 rounded-full border border-terminal-border px-5 text-sm font-medium transition hover:border-terminal-text/40 disabled:opacity-40"
                                                >
                                                    {applying ? "…" : "Apply"}
                                                </button>
                                            </div>
                                            {codeError && <p role="alert" className="mt-2 text-sm text-red-400">{codeError}</p>}
                                            {appliedCode && !codeError && <p className="mt-2 text-sm text-terminal-emerald">Code {appliedCode} applied.</p>}
                                        </div>
                                    )}
                                    <button
                                        onClick={handleEnrol}
                                        disabled={enrolling}
                                        className="flex h-12 w-full items-center justify-center rounded-full bg-terminal-gold text-[15px] font-semibold text-terminal-bg transition hover:opacity-90 disabled:opacity-50"
                                    >
                                        {enrolling ? "Processing…" : isFree ? "Enrol for free" : `Enrol for ${formatPrice(price, currency)}`}
                                    </button>
                                </div>
                            )}

                            <dl className="mt-7 divide-y divide-terminal-border border-t border-terminal-border text-sm">
                                {[
                                    ["Access", "Lifetime"],
                                    ["Certificate", "On completion"],
                                    ["Format", "Video and readings"],
                                ].map(([label, value]) => (
                                    <div key={label} className="flex justify-between py-3">
                                        <dt className="text-terminal-muted">{label}</dt>
                                        <dd className="font-medium">{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}
