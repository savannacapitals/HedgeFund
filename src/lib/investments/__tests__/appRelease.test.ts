import test from "node:test";
import assert from "node:assert/strict";
import { latestRelease } from "../investor/appRelease";

test("the highest build number is the current release", () => {
    assert.deepEqual(latestRelease(["savanna-investor-9.apk", "savanna-investor-21.apk", "savanna-investor-16.apk"]), { name: "savanna-investor-21.apk", build: 21 });
});

test("test builds and other files are never offered", () => {
    assert.equal(latestRelease(["savanna-investor-TEST-ONLY.apk", "savanna-investor.apk", "notes.txt", "savanna-investor-0.apk"]), null);
});
