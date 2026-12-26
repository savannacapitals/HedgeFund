import { getPublicCourses } from "@/lib/academy/public";
import AcademyCatalogue from "./AcademyCatalogue";

export const revalidate = 3600;

export default async function AcademyPage() {
  const courses = await getPublicCourses();
  return <AcademyCatalogue initialCourses={courses.map(({ durationHours, ...course }) => ({ ...course, duration_hours: durationHours }))} />;
}
