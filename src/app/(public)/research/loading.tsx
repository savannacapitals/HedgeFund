import { LoadingNote, Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
    return (
        <div className="mx-auto max-w-7xl px-6 pb-20 pt-16 lg:pt-24">
            <LoadingNote>Loading research</LoadingNote>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-6 h-12 w-full max-w-2xl" />
            <Skeleton className="mt-4 h-5 w-full max-w-xl" />
            <Skeleton className="mt-12 h-72 w-full rounded-3xl" />
            <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="rounded-2xl border border-terminal-border p-6">
                        <Skeleton className="h-3 w-24" />
                        <Skeleton className="mt-5 h-6 w-full" />
                        <Skeleton className="mt-2 h-6 w-3/4" />
                        <Skeleton className="mt-5 h-4 w-full" />
                        <Skeleton className="mt-2 h-4 w-5/6" />
                    </div>
                ))}
            </div>
        </div>
    );
}
