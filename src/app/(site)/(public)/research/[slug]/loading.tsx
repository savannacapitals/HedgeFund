import { LoadingNote, Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
    return (
        <div className="mx-auto max-w-5xl px-6 pb-20 pt-16 lg:pt-24">
            <LoadingNote>Loading article</LoadingNote>
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-6 h-12 w-full" />
            <Skeleton className="mt-3 h-12 w-2/3" />
            <Skeleton className="mt-6 h-5 w-full max-w-2xl" />
            <Skeleton className="mt-12 h-56 w-full rounded-3xl" />
            <div className="mt-12 grid gap-3 max-w-3xl">
                {[100, 96, 100, 90, 98, 70].map((w, i) => (
                    <Skeleton key={i} className="h-4" />
                ))}
            </div>
        </div>
    );
}
