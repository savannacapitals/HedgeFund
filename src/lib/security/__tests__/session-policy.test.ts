import test from "node:test";
import assert from "node:assert/strict";
import { MAX_MEMBER_SESSIONS, sessionIdFromAccessToken, shouldEnforceSingleSession, wasManualSignOut } from "../session-policy";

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

test("members may use two devices", () => {
    assert.equal(MAX_MEMBER_SESSIONS, 2);
});

test("session id is read from the token, and bad tokens give null", () => {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    const tok = `x.${Buffer.from(JSON.stringify({ session_id: id })).toString("base64url")}.y`;
    assert.equal(sessionIdFromAccessToken(tok), id);
    assert.equal(sessionIdFromAccessToken("garbage"), null);
    assert.equal(sessionIdFromAccessToken(null), null);
    const bad = `x.${Buffer.from(JSON.stringify({ session_id: "'; drop table" })).toString("base64url")}.y`;
    assert.equal(sessionIdFromAccessToken(bad), null);
});
