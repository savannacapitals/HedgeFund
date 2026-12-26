"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { computeDiscount, formatPrice, type PromotionTerms } from "@/lib/promotions/pricing";

type Offer = { id: string; autoApply: boolean; scope: string; courseId: string | null; label: string; terms: PromotionTerms };

export type Course = {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  category?: string | null;
  level?: string | null;
  duration_hours?: number | null;
  price?: number | string | null;
  currency?: string | null;
};

const DEFAULT_CATEGORIES = ["Trading", "Financial Markets", "Investment Analysis", "Macroeconomics", "Portfolio Management", "Risk Management"];

// Apple-system type stack: SF Pro on Apple devices, Inter (already loaded) everywhere else.
const SF_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", var(--font-inter), "Segoe UI", system-ui, sans-serif';

function Arrow() {
  return <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function SearchIcon() {
  return <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.6" /><path d="m12.5 12.5 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}

// A quiet chart motif per course. No text, no badges: the card copy does the talking.
function Artwork({ category, large = false }: { category?: string | null; large?: boolean }) {
  const key = (category || "").toLowerCase();
  const accent = key.includes("trad") ? "#3FB68B" : key.includes("macro") ? "#5B9BD5" : key.includes("investment") || key.includes("portfolio") ? "#C5A66A" : "#4FA58C";
  return (
    <div className={`relative overflow-hidden bg-terminal-text/[0.035] ${large ? "h-full min-h-[260px]" : "h-40"}`}>
      <svg viewBox="0 0 520 280" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`fill-${key || "x"}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={accent} stopOpacity=".22" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 215 C60 205 75 160 125 172 S200 212 245 150 305 168 350 112 430 122 520 52 V280 H0Z" fill={`url(#fill-${key || "x"})`} />
        <path d="M0 215 C60 205 75 160 125 172 S200 212 245 150 305 168 350 112 430 122 520 52" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function priceLabel(price: Course["price"]) {
  const amount = Number(price ?? 0);
  return amount === 0 ? "Free" : `$${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

// The price shown on a card. Offers that apply automatically are shown here because they are what
// will be charged; code-only offers are not, since the customer has to enter the code.
function CoursePrice({ course, offers }: { course: Course; offers: Offer[] }) {
  const amount = Number(course.price ?? 0);
  const currency = course.currency || "USD";
  if (amount === 0) return <>Free</>;
  let best = 0;
  let label = "";
  for (const offer of offers) {
    if (!offer.autoApply) continue;
    if (offer.scope === "course" && offer.courseId !== course.id) continue;
    if (offer.scope !== "course" && offer.scope !== "all_courses") continue;
    const off = computeDiscount(offer.terms, amount, currency);
    if (off > best) { best = off; label = offer.label; }
  }
  if (!best) return <>{formatPrice(amount, currency)}</>;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span>{formatPrice(amount - best, currency)}</span>
      <s className="text-xs font-normal text-terminal-muted">{formatPrice(amount, currency)}</s>
      <span className="text-xs font-medium text-terminal-emerald">{label}</span>
    </span>
  );
}

// initialCourses come from the server, so the list is in the page HTML that search engines read.
export default function AcademyCatalogue({ initialCourses }: { initialCourses: Course[] }) {
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(initialCourses.length === 0);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [level, setLevel] = useState("All");
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    let active = true;
    async function loadCourses() {
      const { data, error } = await supabase.from("courses").select("*").eq("is_published", true);
      if (!active) return;
      if (error) {
        // Keep the list the server sent.
        console.error("Error fetching courses:", error);
      } else {
        setCourses((data ?? []) as Course[]);
      }
      setLoading(false);
    }
    loadCourses();
    fetch("/api/promotions/active")
      .then((res) => (res.ok ? res.json() : { offers: [] }))
      .then((json) => { if (active) setOffers(json.offers ?? []); })
      .catch(() => {});
    return () => { active = false; };
  }, [supabase]);

  const categories = useMemo(() => {
    const existing = courses.map((course) => course.category).filter((item): item is string => Boolean(item));
    return ["All", ...Array.from(new Set([...DEFAULT_CATEGORIES, ...existing]))];
  }, [courses]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return courses.filter((course) => {
      const searchable = `${course.title ?? ""} ${course.description ?? ""} ${course.category ?? ""}`.toLowerCase();
      return (!query || searchable.includes(query)) && (category === "All" || course.category === category) && (level === "All" || course.level === level);
    });
  }, [courses, search, category, level]);

  const featured = filtered[0];
  const others = filtered.slice(1);

  const meta = (course: Course) => [course.level || "All levels", course.duration_hours ? `${course.duration_hours} hours` : "Self-paced"].join("  ·  ");

  return (
    <div className="min-h-screen bg-terminal-bg text-terminal-text antialiased" style={{ fontFamily: SF_FONT }}>
      <div className="mx-auto max-w-[1240px] px-5 pb-24 sm:px-8 lg:px-12">
        <section className="grid gap-12 pb-16 pt-16 sm:pt-20 lg:grid-cols-[1.25fr_.75fr] lg:items-end lg:pb-20 lg:pt-28">
          <div>
            <p className="text-sm font-medium text-terminal-emerald">Savanna Capitals Academy</p>
            <h1 className="mt-4 max-w-3xl text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl lg:text-[72px]">Financial education for serious investors.</h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-terminal-muted">Market structure, investment research and disciplined capital allocation, taught the way professionals practise them.</p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a href="#course-catalogue" className="inline-flex h-12 items-center gap-2 rounded-full bg-terminal-gold px-7 text-[15px] font-semibold text-terminal-bg transition hover:opacity-90">Browse courses <Arrow /></a>
            </div>
          </div>
          <dl className="grid grid-cols-3 divide-x divide-terminal-border border-y border-terminal-border py-6 lg:grid-cols-1 lg:divide-x-0 lg:divide-y lg:py-0">
            {[
              [loading ? "—" : String(courses.length), "Published courses"],
              ["3", "Levels, beginner to advanced"],
              ["Self-paced", "Learn on your schedule"],
            ].map(([value, label]) => (
              <div key={label} className="px-4 first:pl-0 lg:px-0 lg:py-6">
                <dd className="text-2xl font-semibold tracking-[-0.02em] tabular-nums sm:text-3xl">{value}</dd>
                <dt className="mt-1 text-xs leading-5 text-terminal-muted sm:text-sm">{label}</dt>
              </div>
            ))}
          </dl>
        </section>

        <section id="course-catalogue" className="scroll-mt-8 border-t border-terminal-border pt-14">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">Courses</h2>
            <div className="flex w-full flex-col gap-3 sm:flex-row md:w-auto">
              <label className="relative block min-w-0 sm:min-w-[280px]"><span className="sr-only">Search courses</span><span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-terminal-muted"><SearchIcon /></span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search" className="h-11 w-full rounded-full border border-terminal-border bg-terminal-surface pl-11 pr-4 text-sm text-terminal-text outline-none transition placeholder:text-terminal-muted focus:border-terminal-emerald" /></label>
              <label><span className="sr-only">Filter by level</span><select value={level} onChange={(event) => setLevel(event.target.value)} className="h-11 w-full rounded-full border border-terminal-border bg-terminal-surface px-5 text-sm text-terminal-text outline-none focus:border-terminal-emerald sm:min-w-[150px]">{["All", "Beginner", "Intermediate", "Advanced"].map((item) => <option key={item} value={item}>{item === "All" ? "All levels" : item}</option>)}</select></label>
            </div>
          </div>

          <div className="mt-8 flex gap-2 overflow-x-auto pb-2">{categories.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${category === item ? "bg-terminal-text text-terminal-bg" : "bg-terminal-text/[0.06] text-terminal-muted hover:text-terminal-text"}`}>{item}</button>)}</div>

          {loading ? <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map((item) => <div key={item} className="h-[340px] animate-pulse rounded-2xl bg-terminal-text/[0.05]" />)}</div> :
            filtered.length === 0 ? <div className="mt-8 rounded-2xl border border-terminal-border bg-terminal-surface px-6 py-20 text-center"><h3 className="text-xl font-semibold tracking-[-0.02em]">No courses match those filters</h3><p className="mt-2 text-sm text-terminal-muted">Try another keyword, or reset the category and level.</p><button type="button" onClick={() => { setSearch(""); setCategory("All"); setLevel("All"); }} className="mt-6 text-sm font-medium text-terminal-emerald hover:underline">Clear filters</button></div> :
              <>
                {featured && <Link href={`/academy/courses/${featured.slug}`} className="group mt-8 grid overflow-hidden rounded-3xl border border-terminal-border bg-terminal-surface transition hover:border-terminal-text/25 lg:grid-cols-[.9fr_1.1fr]"><Artwork category={featured.category} large /><div className="flex flex-col justify-center p-7 sm:p-10 lg:p-12"><p className="text-sm font-medium text-terminal-emerald">{featured.category || "Finance"}</p><h3 className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">{featured.title}</h3><p className="mt-4 line-clamp-3 max-w-xl text-base leading-7 text-terminal-muted">{featured.description || "A structured programme designed to develop practical knowledge and analytical capability."}</p><p className="mt-6 text-sm text-terminal-muted">{meta(featured)}</p><div className="mt-6 flex items-center justify-between gap-4 border-t border-terminal-border pt-6"><span className="text-xl font-semibold tabular-nums"><CoursePrice course={featured} offers={offers} /></span><span className="inline-flex items-center gap-2 text-sm font-medium text-terminal-emerald transition group-hover:gap-3">View course <Arrow /></span></div></div></Link>}
                {others.length > 0 && <div className="mt-14"><h3 className="mb-6 text-xl font-semibold tracking-[-0.02em]">More courses</h3><div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{others.map((course) => <Link key={course.id} href={`/academy/courses/${course.slug}`} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-terminal-border bg-terminal-surface transition hover:border-terminal-text/25"><Artwork category={course.category} /><div className="flex flex-1 flex-col p-6"><p className="truncate text-sm font-medium text-terminal-emerald">{course.category || "Finance"}</p><h4 className="mt-2 text-xl font-semibold leading-snug tracking-[-0.02em]">{course.title}</h4><p className="mt-2 line-clamp-3 text-sm leading-6 text-terminal-muted">{course.description || "Explore the core concepts, frameworks and practical skills in this course."}</p><p className="mt-5 text-xs text-terminal-muted">{meta(course)}</p><div className="mt-auto flex items-center justify-between border-t border-terminal-border pt-5"><span className="text-base font-semibold tabular-nums"><CoursePrice course={course} offers={offers} /></span><span className="text-terminal-emerald transition group-hover:translate-x-0.5"><Arrow /></span></div></div></Link>)}</div></div>}
              </>
          }
        </section>

        <section className="mt-24 flex flex-col gap-6 rounded-3xl border border-terminal-border px-7 py-10 sm:px-12 lg:flex-row lg:items-center lg:justify-between">
          <div><p className="text-sm font-medium text-terminal-emerald">Learn one-to-one</p><h2 className="mt-2 max-w-2xl text-2xl font-semibold leading-tight tracking-[-0.03em] sm:text-3xl">Private trading tutoring.</h2><p className="mt-3 max-w-xl text-base leading-7 text-terminal-muted">Eight sessions a month, two each week, booked on Google Calendar. A small number of places each month.</p></div>
          <Link href="/academy/tutoring" className="inline-flex h-12 shrink-0 items-center gap-2 self-start rounded-full border border-terminal-border px-7 text-[15px] font-semibold transition hover:border-terminal-text/40 lg:self-auto">See tutoring <Arrow /></Link>
        </section>

        <section className="mt-8 rounded-3xl bg-terminal-surface px-7 py-12 sm:px-12 lg:flex lg:items-center lg:justify-between lg:py-14">
          <div><h2 className="max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.03em] sm:text-4xl">Build the judgement behind better financial decisions.</h2><p className="mt-4 max-w-xl text-base leading-7 text-terminal-muted">Start with the fundamentals, develop your analytical process, and keep improving how you read capital and markets.</p></div>
          <a href="#course-catalogue" className="mt-8 inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-terminal-gold px-7 text-[15px] font-semibold text-terminal-bg transition hover:opacity-90 lg:mt-0">Browse courses <Arrow /></a>
        </section>
      </div>
    </div>
  );
}
