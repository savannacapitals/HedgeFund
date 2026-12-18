import { LoadingNote, Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
    return (
        <div className="p-6 lg:p-10">
            <LoadingNote>Loading</LoadingNote>
            <Skeleton className="h-8 w-56" />
            <Skeleton className="mt-3 h-4 w-80 max-w-full" />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
            </div>
            <Skeleton className="mt-6 h-64 w-full rounded-2xl" />
        </div>
    );
}
