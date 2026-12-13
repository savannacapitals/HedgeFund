import test from "node:test";
import assert from "node:assert/strict";
import { shouldEnforceSingleSession, wasManualSignOut } from "../session-policy";

test("one-device rule applies to members and not to staff", () => {
    for (const r of ["learner", "customer", "visitor", null, undefined]) assert.equal(shouldEnforceSingleSession(r), true, String(r));
    for (const r of ["researcher", "editor", "administrator", "finance_operator"]) assert.equal(shouldEnforceSingleSession(r), false, r);
});

test("a sign-out shortly after pressing Sign out counts as manual", () => {
    const now = 1_000_000;
    assert.equal(wasManualSignOut(String(now - 2000), now), true);
    assert.equal(wasManualSignOut(String(now - 60_000), now), false);
    assert.equal(wasManualSignOut(null, now), false);
    assert.equal(wasManualSignOut("junk", now), false);
});
