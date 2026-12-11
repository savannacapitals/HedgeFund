"use client";

import { useState, useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import KillzoneCard from "@/components/KillzoneCard";

// Apple-system type stack: SF Pro on Apple devices, Inter (already loaded) everywhere else.
const SF_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

type EmbedInfo = { kind: "iframe" | "video"; src: string } | null;

// Turns a pasted video link into something safe to embed
function getEmbed(url: string | null): EmbedInfo {
    if (!url) return null;
    try {
        const u = new URL(url);
        if (u.protocol !== "https:") return null;
        const host = u.hostname.replace(/^www\./, "");

        if (host === "youtu.be") {
            return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}` };
        }
        if (host === "youtube.com" || host === "m.youtube.com") {
            const id = u.searchParams.get("v");
            if (id) return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}` };
            if (u.pathname.startsWith("/embed/")) {
                return { kind: "iframe", src: `https://www.youtube-nocookie.com${u.pathname}` };
            }
        }
        if (host === "vimeo.com") {
            const id = u.pathname.split("/").filter(Boolean)[0];
            if (id && /^\d+$/.test(id)) return { kind: "iframe", src: `https://player.vimeo.com/video/${id}` };
        }
        if (/\.(mp4|webm|ogg)$/i.test(u.pathname)) return { kind: "video", src: url };
        return { kind: "iframe", src: url };
    } catch {
        return null;
    }
}

// Renders lesson text safely (no raw HTML). Supports: blank-line paragraphs,
// "## Heading" lines, and bullet lists where every line starts with "- ".
function LessonBody({ text }: { text: string }) {
    const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    return (
        <div className="space-y-5 text-base leading-8 text-terminal-text/90">
            {blocks.map((block, i) => {
                const lines = block.split("\n");
                if (block.startsWith("## ")) {
                    return (
                        <h3 key={i} className="pt-3 text-xl font-semibold tracking-[-0.02em] text-terminal-text">
                            {block.replace(/^##\s+/, "")}
                        </h3>
                    );
                }
                if (lines.every((l) => l.trim().startsWith("- "))) {
                    return (
                        <ul key={i} className="list-disc space-y-2 pl-5 marker:text-terminal-muted">
                            {lines.map((l, j) => (
                                <li key={j}>{l.trim().replace(/^-\s+/, "")}</li>
                            ))}
                        </ul>
                    );
                }
                return (
                    <p key={i} className="whitespace-pre-line">
                        {block}
                    </p>
                );
            })}
        </div>
    );
}

export default function LessonPlayerPage() {
    const params = useParams();
    const router = useRouter();
    const slug = params?.slug as string;

    const supabase = useMemo(() => createClient(), []);

    const [loading, setLoading] = useState(true);
    const [notFound, setNotFound] = useState(false);
    const [userId, setUserId] = useState<string | null>(null);
    const [course, setCourse] = useState<any>(null);
    const [isEnrolled, setIsEnrolled] = useState(false);
    const [modules, setModules] = useState<any[]>([]);
    const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
    const [activeLessonId, setActiveLessonId] = useState<string | null>(null);

    const [lesson, setLesson] = useState<any>(null);
    const [lessonLoading, setLessonLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [issuing, setIssuing] = useState(false);
    const [questions, setQuestions] = useState<any[]>([]);
    const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
    const [quizResult, setQuizResult] = useState<any>(null);
    const [quizSubmitting, setQuizSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    // Every lesson in course order
    const orderedLessons = useMemo(
        () => modules.flatMap((m) => m.lessons as any[]),
        [modules]
    );

    const canOpen = (l: any) => isEnrolled || l.is_preview;

    // 1. Load course, access, curriculum and progress
    useEffect(() => {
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
            setUserId(user.id);

            const { data: courseData } = await supabase
                .from("courses")
                .select("id, title, slug")
                .eq("slug", slug)
                .maybeSingle();
            if (!courseData) {
                setNotFound(true);
                setLoading(false);
                return;
            }
            setCourse(courseData);

            const { data: enrolment } = await supabase
                .from("course_enrolments")
                .select("status")
                .eq("user_id", user.id)
                .eq("course_id", courseData.id)
                .maybeSingle();
            const enrolled = !!enrolment && ["active", "completed"].includes(enrolment.status);
            setIsEnrolled(enrolled);

            const { data: modulesData } = await supabase
                .from("course_modules")
                .select("id, title, order_index")
                .eq("course_id", courseData.id)
                .order("order_index", { ascending: true });

            const moduleIds = (modulesData ?? []).map((m) => m.id);
            const { data: lessonsData } = moduleIds.length
                ? await supabase
                      .from("course_curriculum")
                      .select("*")
                      .in("module_id", moduleIds)
                      .order("order_index", { ascending: true })
                : { data: [] as any[] };

            const built = (modulesData ?? []).map((m) => ({
                ...m,
                lessons: (lessonsData ?? []).filter((l: any) => l.module_id === m.id),
            }));
            setModules(built);

            const allLessons = built.flatMap((m) => m.lessons as any[]);
            const lessonIds = allLessons.map((l: any) => l.id);

            let done = new Set<string>();
            if (lessonIds.length) {
                const { data: progress } = await supabase
                    .from("lesson_progress")
                    .select("lesson_id, is_completed")
                    .eq("user_id", user.id)
                    .in("lesson_id", lessonIds);
                done = new Set(
                    (progress ?? []).filter((p) => p.is_completed).map((p) => p.lesson_id as string)
                );
            }
            setCompletedIds(done);

            // Start on the first unfinished lesson the user can open
            const openable = allLessons.filter((l: any) => enrolled || l.is_preview);
            const start = openable.find((l: any) => !done.has(l.id)) ?? openable[0] ?? allLessons[0];
            setActiveLessonId(start?.id ?? null);

            setLoading(false);
        }

        load();
    }, [slug, supabase, router]);

    // 2. Load the full content of the selected lesson
    useEffect(() => {
        async function loadLesson() {
            if (!activeLessonId) {
                setLesson(null);
                return;
            }
            setLessonLoading(true);
            setErrorMessage("");

            // Row-level security returns nothing for lessons the user may not open
            const { data } = await supabase
                .from("course_lessons")
                .select("id, title, content_type, content_body, video_url, duration_minutes, is_preview")
                .eq("id", activeLessonId)
                .maybeSingle();

            setLesson(data ?? null);
            setQuizAnswers({});
            setQuizResult(null);
            setQuestions([]);

            if (data && data.content_type === "quiz") {
                // Questions only. The correct answers are never sent to the browser.
                const { data: qs } = await supabase
                    .from("quiz_questions")
                    .select("id, prompt, options, order_index")
                    .eq("lesson_id", data.id)
                    .order("order_index", { ascending: true });
                setQuestions(qs ?? []);
            }
            setLessonLoading(false);
        }
        loadLesson();
    }, [activeLessonId, supabase]);

    const activeIndex = orderedLessons.findIndex((l) => l.id === activeLessonId);
    const previousLesson = activeIndex > 0 ? orderedLessons[activeIndex - 1] : null;
    const nextLesson =
        activeIndex >= 0 && activeIndex < orderedLessons.length - 1 ? orderedLessons[activeIndex + 1] : null;
    const nextOpenable = nextLesson && canOpen(nextLesson) ? nextLesson : null;

    const totalLessons = orderedLessons.length;
    const doneCount = orderedLessons.filter((l) => completedIds.has(l.id)).length;
    const percent = totalLessons ? Math.round((doneCount / totalLessons) * 100) : 0;

    async function saveProgress(lessonId: string, completed: boolean) {
        if (!userId) return;
        const payload = {
            is_completed: completed,
            completed_at: completed ? new Date().toISOString() : null,
        };

        // Update first; insert only if there is no row yet
        const { data: updated, error } = await supabase
            .from("lesson_progress")
            .update(payload)
            .eq("user_id", userId)
            .eq("lesson_id", lessonId)
            .select("id");
        if (error) throw error;

        if (!updated || updated.length === 0) {
            const { error: insertError } = await supabase
                .from("lesson_progress")
                .insert({ user_id: userId, lesson_id: lessonId, ...payload });
            if (insertError) throw insertError;
        }

        setCompletedIds((prev) => {
            const next = new Set(prev);
            if (completed) next.add(lessonId);
            else next.delete(lessonId);
            return next;
        });
    }

    async function handleToggleComplete() {
        if (!activeLessonId) return;
        setSaving(true);
        setErrorMessage("");
        try {
            await saveProgress(activeLessonId, !completedIds.has(activeLessonId));
        } catch (err: any) {
            setErrorMessage(err.message || "Could not save your progress.");
        } finally {
            setSaving(false);
        }
    }

    async function handleCompleteAndContinue() {
        if (!activeLessonId) return;
        setSaving(true);
        setErrorMessage("");
        try {
            if (!completedIds.has(activeLessonId)) {
                await saveProgress(activeLessonId, true);
            }
            if (nextOpenable) setActiveLessonId(nextOpenable.id);
        } catch (err: any) {
            setErrorMessage(err.message || "Could not save your progress.");
        } finally {
            setSaving(false);
        }
    }

    async function handleSubmitQuiz() {
        if (!activeLessonId) return;
        const lessonId = activeLessonId;
        setQuizSubmitting(true);
        setErrorMessage("");
        try {
            const res = await fetch("/api/academy/quizzes/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ lessonId, answers: quizAnswers }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result.error || "Could not submit the quiz.");

            setQuizResult(result);
            if (result.passed) {
                setCompletedIds((prev) => new Set(prev).add(lessonId));
            }
        } catch (err: any) {
            setErrorMessage(err.message);
        } finally {
            setQuizSubmitting(false);
        }
    }

    function handleRetryQuiz() {
        setQuizAnswers({});
        setQuizResult(null);
    }

    async function handleGetCertificate() {
        setIssuing(true);
        setErrorMessage("");
        try {
            const res = await fetch("/api/academy/certificates/issue", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ courseId: course.id }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result.error || "Could not issue your certificate.");
            router.push(`/learn/${course.slug}/certificate`);
        } catch (err: any) {
            setErrorMessage(err.message);
            setIssuing(false);
        }
    }

    const shell = "min-h-screen bg-terminal-bg text-terminal-text antialiased";
    const goldBtn = "inline-flex h-11 items-center justify-center rounded-full bg-terminal-gold px-6 text-sm font-semibold text-terminal-bg transition hover:opacity-90 disabled:opacity-40";
    const lineBtn = "inline-flex h-11 items-center justify-center rounded-full border border-terminal-border px-5 text-sm font-medium transition hover:border-terminal-text/40 disabled:opacity-40";
    const typeLabel = (t?: string | null) => (t ? String(t).replace(/_/g, " ") : "");

    if (loading) {
        return (
            <div className={`${shell} flex items-center justify-center text-sm text-terminal-muted`} style={{ fontFamily: SF_FONT }}>
                Loading course…
            </div>
        );
    }

    if (notFound || !course) {
        return (
            <div className={shell} style={{ fontFamily: SF_FONT }}>
                <div className="mx-auto max-w-xl px-6 py-28 text-center">
                    <h1 className="text-3xl font-semibold tracking-[-0.03em]">Course not found</h1>
                    <p className="mt-3 text-base text-terminal-muted">This course doesn&apos;t exist or isn&apos;t published.</p>
                    <Link href="/academy" className={`${goldBtn} mt-8`}>Back to courses</Link>
                </div>
            </div>
        );
    }

    const embed = lesson ? getEmbed(lesson.video_url) : null;
    const isDone = activeLessonId ? completedIds.has(activeLessonId) : false;

    return (
        <div className={shell} style={{ fontFamily: SF_FONT }}>
            {/* Top bar */}
            <div className="border-b border-terminal-border">
                <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-5 py-6 sm:px-8 md:flex-row md:items-end md:justify-between lg:px-12">
                    <div className="min-w-0">
                        <Link href={`/academy/courses/${course.slug}`} className="text-sm text-terminal-muted transition hover:text-terminal-text">
                            ← Course overview
                        </Link>
                        <h1 className="mt-2 text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">{course.title}</h1>
                    </div>
                    {isEnrolled && (
                        <div className="w-full md:w-72">
                            <div className="mb-2 flex justify-between text-sm text-terminal-muted tabular-nums">
                                <span>Progress</span>
                                <span>{doneCount} of {totalLessons} · {percent}%</span>
                            </div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-terminal-text/10">
                                <div className="h-full rounded-full bg-terminal-emerald transition-all" style={{ width: `${percent}%` }} />
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {!isEnrolled && (
                <div className="border-b border-terminal-border bg-terminal-text/[0.04] px-5 py-3 text-sm sm:px-8 lg:px-12">
                    <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3">
                        <span className="text-terminal-muted">You&apos;re previewing this course. Enrol to unlock every lesson and track your progress.</span>
                        <Link href={`/academy/courses/${course.slug}`} className="inline-flex h-9 items-center rounded-full bg-terminal-gold px-5 text-sm font-semibold text-terminal-bg transition hover:opacity-90">
                            Enrol
                        </Link>
                    </div>
                </div>
            )}

            {isEnrolled && (
                <div className="mx-auto max-w-[1240px] px-5 pt-8 sm:px-8 lg:px-12">
                    <KillzoneCard />
                </div>
            )}

            <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[320px_1fr] lg:gap-14 lg:px-12">
                {/* Sidebar */}
                <aside className="space-y-8">
                    {modules.length === 0 && <p className="text-sm text-terminal-muted">No lessons have been added yet.</p>}
                    {modules.map((m, mi) => (
                        <div key={m.id}>
                            <h2 className="mb-2 text-sm font-semibold">
                                <span className="text-terminal-muted tabular-nums">{mi + 1}.</span> {m.title}
                            </h2>
                            <ul className="space-y-1">
                                {m.lessons.map((l: any) => {
                                    const open = canOpen(l);
                                    const active = l.id === activeLessonId;
                                    const done = completedIds.has(l.id);
                                    return (
                                        <li key={l.id}>
                                            <button
                                                onClick={() => open && setActiveLessonId(l.id)}
                                                disabled={!open}
                                                aria-current={active ? "true" : undefined}
                                                className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                                                    active ? "bg-terminal-text/[0.08]" : "hover:bg-terminal-text/[0.05]"
                                                } ${!open ? "cursor-not-allowed opacity-50" : ""}`}
                                            >
                                                <span className={`mt-0.5 w-4 shrink-0 text-center ${done ? "text-terminal-emerald" : "text-terminal-muted"}`}>
                                                    {done ? "✓" : open ? "○" : "–"}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className={`block ${active ? "font-semibold" : ""}`}>{l.title}</span>
                                                    <span className="mt-0.5 block text-xs capitalize text-terminal-muted">
                                                        {typeLabel(l.content_type)}
                                                        {l.duration_minutes ? ` · ${l.duration_minutes} min` : ""}
                                                        {!open ? " · locked" : ""}
                                                        {l.is_preview && !isEnrolled ? " · free preview" : ""}
                                                    </span>
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </aside>

                {/* Lesson area */}
                <main className="min-w-0">
                    {!activeLessonId ? (
                        <p className="text-base text-terminal-muted">Select a lesson to begin.</p>
                    ) : lessonLoading ? (
                        <p className="text-sm text-terminal-muted">Loading lesson…</p>
                    ) : !lesson ? (
                        <div className="rounded-2xl border border-terminal-border bg-terminal-surface p-7">
                            <h2 className="text-xl font-semibold tracking-[-0.02em]">This lesson is locked</h2>
                            <p className="mb-5 mt-2 text-sm text-terminal-muted">Enrol in the course to unlock it.</p>
                            <Link href={`/academy/courses/${course.slug}`} className={goldBtn}>View course</Link>
                        </div>
                    ) : (
                        <article className="space-y-8">
                            <header>
                                <p className="text-sm capitalize text-terminal-emerald">
                                    {typeLabel(lesson.content_type)}
                                    {lesson.duration_minutes ? ` · ${lesson.duration_minutes} min` : ""}
                                </p>
                                <h2 className="mt-2 text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{lesson.title}</h2>
                            </header>

                            {embed && embed.kind === "iframe" && (
                                <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
                                    <iframe
                                        src={embed.src}
                                        title={lesson.title}
                                        className="h-full w-full"
                                        allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
                                        allowFullScreen
                                        referrerPolicy="strict-origin-when-cross-origin"
                                    />
                                </div>
                            )}
                            {embed && embed.kind === "video" && (
                                <video src={embed.src} controls className="w-full rounded-2xl bg-black" />
                            )}

                            {lesson.content_body ? (
                                <LessonBody text={lesson.content_body} />
                            ) : !embed && lesson.content_type !== "quiz" ? (
                                <p className="text-base text-terminal-muted">Content for this lesson is coming soon.</p>
                            ) : null}

                            {lesson.content_type === "quiz" && (
                                <div className="space-y-5">
                                    {questions.length === 0 ? (
                                        <p className="text-base text-terminal-muted">Quiz questions are coming soon.</p>
                                    ) : (
                                        <>
                                            {!isEnrolled && <p className="text-sm text-terminal-muted">Enrol in the course to take this quiz.</p>}
                                            {isEnrolled && isDone && !quizResult && (
                                                <p className="text-sm text-terminal-emerald">You&apos;ve already passed this quiz. You can retake it any time.</p>
                                            )}

                                            {questions.map((q, qi) => {
                                                const r = quizResult?.review?.find((x: any) => x.questionId === q.id);
                                                return (
                                                    <fieldset key={q.id} className="rounded-2xl border border-terminal-border bg-terminal-surface p-6">
                                                        <legend className="px-1 text-base font-semibold">
                                                            {qi + 1}. {q.prompt}
                                                        </legend>
                                                        <div className="mt-4 space-y-2">
                                                            {(q.options as string[]).map((opt, oi) => {
                                                                const selected = quizAnswers[q.id] === oi;
                                                                const isRight = !!r && quizResult.passed && r.correctIndex === oi;
                                                                const isWrongPick = !!r && !r.correct && selected;
                                                                return (
                                                                    <label
                                                                        key={oi}
                                                                        className={`flex items-start gap-3 rounded-xl border p-4 text-sm transition-colors ${
                                                                            isRight
                                                                                ? "border-terminal-emerald bg-terminal-emerald/10"
                                                                                : isWrongPick
                                                                                ? "border-red-400/60 bg-red-400/5"
                                                                                : selected
                                                                                ? "border-terminal-text/60"
                                                                                : "border-terminal-border"
                                                                        } ${quizResult || !isEnrolled ? "cursor-default" : "cursor-pointer hover:bg-terminal-text/[0.04]"}`}
                                                                    >
                                                                        <input
                                                                            type="radio"
                                                                            name={q.id}
                                                                            checked={selected}
                                                                            disabled={!!quizResult || !isEnrolled}
                                                                            onChange={() => setQuizAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                                                                            className="mt-0.5 accent-[rgb(var(--t-emerald))]"
                                                                        />
                                                                        <span>{opt}</span>
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                        {r && (
                                                            <p className={`mt-4 text-sm font-medium ${r.correct ? "text-terminal-emerald" : "text-red-400"}`}>
                                                                {r.correct ? "Correct" : "Incorrect"}
                                                            </p>
                                                        )}
                                                        {r && quizResult.passed && r.explanation && (
                                                            <p className="mt-1 text-sm text-terminal-muted">{r.explanation}</p>
                                                        )}
                                                    </fieldset>
                                                );
                                            })}

                                            {quizResult ? (
                                                <div
                                                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-5 text-sm ${
                                                        quizResult.passed
                                                            ? "border-terminal-emerald/30 bg-terminal-emerald/10 text-terminal-emerald"
                                                            : "border-red-400/40 bg-red-400/5 text-red-400"
                                                    }`}
                                                >
                                                    <span className="font-medium">
                                                        {quizResult.passed
                                                            ? `Passed: ${quizResult.score}/${quizResult.total} (${quizResult.percent}%)`
                                                            : `Score ${quizResult.percent}%. You need ${quizResult.passPercent}% to pass. Review the lesson and try again.`}
                                                    </span>
                                                    <button onClick={handleRetryQuiz} className="h-10 rounded-full border border-current px-5 font-medium transition hover:opacity-80">
                                                        {quizResult.passed ? "Retake" : "Try again"}
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={handleSubmitQuiz}
                                                    disabled={!isEnrolled || quizSubmitting || Object.keys(quizAnswers).length < questions.length}
                                                    className={goldBtn}
                                                >
                                                    {quizSubmitting ? "Marking…" : "Submit answers"}
                                                </button>
                                            )}
                                        </>
                                    )}
                                </div>
                            )}

                            {errorMessage && <p role="alert" className="text-sm text-red-400">{errorMessage}</p>}

                            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-terminal-border pt-6">
                                <button
                                    onClick={() => previousLesson && canOpen(previousLesson) && setActiveLessonId(previousLesson.id)}
                                    disabled={!previousLesson || !canOpen(previousLesson)}
                                    className={lineBtn}
                                >
                                    ← Previous
                                </button>

                                {isEnrolled && lesson.content_type === "quiz" ? (
                                    <button
                                        onClick={() => nextOpenable && setActiveLessonId(nextOpenable.id)}
                                        disabled={!nextOpenable || !isDone}
                                        className={goldBtn}
                                    >
                                        {isDone ? "Continue →" : "Pass the quiz to continue"}
                                    </button>
                                ) : isEnrolled ? (
                                    <div className="flex flex-wrap gap-3">
                                        <button onClick={handleToggleComplete} disabled={saving} className={lineBtn}>
                                            {isDone ? "✓ Completed (undo)" : "Mark complete"}
                                        </button>
                                        <button
                                            onClick={handleCompleteAndContinue}
                                            disabled={saving || (!nextOpenable && isDone)}
                                            className={goldBtn}
                                        >
                                            {nextOpenable ? "Complete and continue →" : isDone ? "All done" : "Complete lesson"}
                                        </button>
                                    </div>
                                ) : (
                                    <button onClick={() => nextOpenable && setActiveLessonId(nextOpenable.id)} disabled={!nextOpenable} className={lineBtn}>
                                        Next →
                                    </button>
                                )}
                            </footer>

                            {isEnrolled && totalLessons > 0 && doneCount === totalLessons && (
                                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-terminal-emerald/30 bg-terminal-emerald/10 p-6">
                                    <span className="text-base font-medium text-terminal-emerald">You&apos;ve completed every lesson in this course.</span>
                                    <button onClick={handleGetCertificate} disabled={issuing} className={goldBtn}>
                                        {issuing ? "Issuing…" : "Get your certificate"}
                                    </button>
                                </div>
                            )}
                        </article>
                    )}
                </main>
            </div>
        </div>
    );
}
