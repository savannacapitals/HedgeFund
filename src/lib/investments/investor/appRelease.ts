/**
 * Pure (unit-tested). The Android app is released by uploading `savanna-investor-<build>.apk` to a private storage
 * bucket. The highest build number is the current release; any other file name is ignored.
 */
export const APP_BUCKET = "app-releases";

export interface AppRelease { name: string; build: number }

export function latestRelease(names: string[]): AppRelease | null {
    let best: AppRelease | null = null;
    for (const name of names) {
        const build = Number(/^savanna-investor-(\d{1,9})\.apk$/.exec(name)?.[1]);
        if (build && (!best || build > best.build)) best = { name, build };
    }
    return best;
}
