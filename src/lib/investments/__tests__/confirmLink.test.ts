// All data in this file is SIMULATED test data.
import test from "node:test";
import assert from "node:assert/strict";
import { confirmState } from "../confirmLink";

test("a sign-up session means the email was confirmed", () => {
    assert.equal(confirmState("#access_token=simulated&type=signup", ""), "confirmed");
});

test("an expired or used link is reported as failed, wherever the error arrives", () => {
    assert.equal(confirmState("#error=access_denied&error_code=otp_expired", ""), "failed");
    assert.equal(confirmState("", "?error=access_denied"), "failed");
});

test("visiting the page directly, or with another kind of link, claims nothing", () => {
    assert.equal(confirmState("", ""), "unknown");
    assert.equal(confirmState("#type=signup", ""), "unknown");
    assert.equal(confirmState("#access_token=simulated&type=recovery", ""), "unknown");
});
