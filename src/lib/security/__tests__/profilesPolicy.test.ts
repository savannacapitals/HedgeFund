import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const migDir = path.resolve(process.cwd(), "supabase/migrations");
const files = fs.readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
const sql = files.map((f) => fs.readFileSync(path.join(migDir, f), "utf8")).join("\n");

/**
 * Members' emails and roles must stay private. Reading profiles is limited to your own row;
 * staff screens read other people's profiles on the server with the service key.
 */
test("no policy lets every signed-in account read every profile", () => {
    // The original open policy must be dropped by a later migration
    const created = sql.lastIndexOf('create policy "Public profiles are viewable by authenticated users."');
    const dropped = sql.lastIndexOf('drop policy if exists "Public profiles are viewable by authenticated users."');
    assert.ok(created >= 0 && dropped > created, "the open profiles read policy must be dropped after it is created");
});

test("the profiles read policy is limited to the signed-in person's own row", () => {
    const m = sql.match(/create policy "Users can read own profile\."\s+on public\.profiles\s+for select to authenticated\s+using \(\s*id = auth\.uid\(\)\s*\);/i);
    assert.ok(m, "own-row read policy is missing or is not limited to id = auth.uid()");
});

test("no policy on profiles reads for all authenticated or anonymous users after the fix", () => {
    const after = sql;
    const policies = [...after.matchAll(/create policy\s+"([^"]+)"\s+on public\.profiles\s+for select[^;]*;/gi)];
    for (const p of policies) {
        if (p[1] === "Public profiles are viewable by authenticated users.") continue; // dropped by 00043
        assert.match(p[0], /id\s*=\s*auth\.uid\(\)/i, `profiles read policy "${p[1]}" must be limited to the person's own row`);
    }
});
