import type { Metadata } from "next";
import ShareBar from "@/components/ShareBar";
import CourseLanding from "@/components/CourseLanding";
import { getPublicCourse } from "@/lib/academy/public";
import { absoluteUrl, breadcrumbLd, jsonLd } from "@/lib/seo/site";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
    const { slug } = await params;
    const course = await getPublicCourse(slug);
    if (!course) return { title: "Course", alternates: { canonical: `/academy/courses/${slug}` } };
    const description =
        course.description.slice(0, 200) || `${course.title}: a Savanna Academy course in ${course.category || "financial markets"}.`;
    return {
        title: course.title,
        description,
        alternates: { canonical: `/academy/courses/${slug}` },
        openGraph: { title: `${course.title} | Savanna Academy`, description, url: `/academy/courses/${slug}`, type: "website" },
    };
}

// The course page itself loads in the browser (enrolment is personal). The title, description and course data
// that search engines read are produced here, on the server.
export default async function CoursePage({ params }: Params) {
    const { slug } = await params;
    const course = await getPublicCourse(slug);
    const ld: any[] = [breadcrumbLd([["Academy", "/academy"], [course?.title || "Course", `/academy/courses/${slug}`]])];
    if (course) {
        ld.push({
            "@context": "https://schema.org",
            "@type": "Course",
            name: course.title,
            description: course.description || undefined,
            url: absoluteUrl(`/academy/courses/${slug}`),
            provider: { "@type": "EducationalOrganization", name: "Savanna Academy", url: absoluteUrl("/academy") },
            educationalLevel: course.level || undefined,
            offers: { "@type": "Offer", price: course.price, priceCurrency: course.currency, availability: "https://schema.org/InStock", url: absoluteUrl(`/academy/courses/${slug}`) },
            hasCourseInstance: course.durationHours
                ? { "@type": "CourseInstance", courseMode: "online", courseWorkload: `PT${Math.round(course.durationHours)}H` }
                : undefined,
        });
    }
    return (
        <>
            {ld.map((d, i) => (
                <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(d) }} />
            ))}
            <CourseLanding />
            {course && (
                <ShareBar url={absoluteUrl(`/academy/courses/${slug}`)} title={`${course.title} | Savanna Academy`} className="mx-auto max-w-6xl px-6 pb-16" />
            )}
        </>
    );
}
