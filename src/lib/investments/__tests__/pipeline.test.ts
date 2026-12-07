import test from "node:test";
import assert from "node:assert/strict";
import { classifyInviteError, followUpState, inviteRedirectBase, nextAction, pipelineSteps } from "../pipeline";

const enq = (status: string, pid: string | null = null) => ({ status, investor_profile_id: pid });
const prof = (o: Partial<{ verification_status: string; eligibility_status: string; user_id: string | null }> = {}) => ({ verification_status: "not_started", eligibility_status: "unassessed", user_id: null, ...o });
const states = (i: Parameters<typeof pipelineSteps>[0]) => pipelineSteps(i).map((s) => `${s.key}:${s.state}`).join(" ");

test("a new enquiry: first step is the current one", () => {
    const i = { enquiry: enq("received"), profile: null, acceptedDocuments: 0 };
    assert.equal(pipelineSteps(i)[0].state, "current");
    assert.deepEqual(nextAction(i), { kind: "status", to: "under_review", label: "Start review" });
    assert.equal(pipelineSteps(i).filter((s) => s.state === "current").length, 1);
});
test("under review -> qualify; qualified -> create profile", () => {
    assert.deepEqual(nextAction({ enquiry: enq("under_review"), profile: null, acceptedDocuments: 0 }), { kind: "status", to: "qualified", label: "Mark as qualified" });
    assert.equal(nextAction({ enquiry: enq("qualified"), profile: null, acceptedDocuments: 0 })?.kind, "create_profile");
    assert.equal(nextAction({ enquiry: enq("consultation_requested"), profile: null, acceptedDocuments: 0 })?.kind, "create_profile");
});
test("a profile skips review and qualification (they cannot be re-done)", () => {
    const s = pipelineSteps({ enquiry: enq("received", "p"), profile: prof(), acceptedDocuments: 0 });
    assert.deepEqual(s.slice(0, 3).map((x) => x.state), ["done", "done", "done"]);
    assert.equal(s[3].key, "documents"); assert.equal(s[3].state, "current");
});
test("the checklist walks through documents, eligibility, verification, login", () => {
    const base = { enquiry: enq("qualified", "p") };
    assert.equal(nextAction({ ...base, profile: prof(), acceptedDocuments: 0 })?.label, "Upload and review documents");
    assert.equal(nextAction({ ...base, profile: prof(), acceptedDocuments: 2 })?.label, "Assess eligibility");
    assert.equal(nextAction({ ...base, profile: prof({ eligibility_status: "eligible" }), acceptedDocuments: 2 })?.label, "Complete verification");
    assert.equal(nextAction({ ...base, profile: prof({ eligibility_status: "eligible", verification_status: "verified" }), acceptedDocuments: 2 })?.label, "Invite to the portal");
});
test("portal ready only when verified AND linked; then there is no next action", () => {
    const i = { enquiry: enq("qualified", "p"), profile: prof({ eligibility_status: "eligible", verification_status: "verified", user_id: "u" }), acceptedDocuments: 1 };
    assert.ok(pipelineSteps(i).every((s) => s.state === "done"));
    assert.equal(nextAction(i), null);
    // linked but not verified is NOT portal ready
    const j = { enquiry: enq("qualified", "p"), profile: prof({ user_id: "u" }), acceptedDocuments: 0 };
    assert.equal(pipelineSteps(j).find((s) => s.key === "portal")?.state !== "done", true);
});
test("an ended enquiry without a profile stops the pipeline", () => {
    for (const st of ["closed", "not_proceeding"]) {
        const i = { enquiry: enq(st), profile: null, acceptedDocuments: 0 };
        assert.ok(!states(i).includes("current"));
        assert.equal(nextAction(i), null);
    }
});
test("a rejected or suspended profile stops verification but a login could still be tidied", () => {
    for (const v of ["rejected", "suspended"]) {
        const i = { enquiry: enq("qualified", "p"), profile: prof({ verification_status: v }), acceptedDocuments: 1 };
        const s = pipelineSteps(i);
        assert.equal(s.find((x) => x.key === "verified")?.state, "stopped");
        assert.ok(!s.some((x) => x.state === "current") || s.find((x) => x.state === "current")?.key === "linked");
    }
});
test("exactly one current step at most, never two", () => {
    for (const st of ["received", "under_review", "qualified", "due_diligence"]) for (const hasP of [false, true]) {
        const s = pipelineSteps({ enquiry: enq(st, hasP ? "p" : null), profile: hasP ? prof() : null, acceptedDocuments: 0 });
        assert.ok(s.filter((x) => x.state === "current").length <= 1);
    }
});
test("follow-up state", () => {
    assert.equal(followUpState(null, "2026-12-07", "received"), "none");
    assert.equal(followUpState("2026-12-06", "2026-12-07", "received"), "overdue");
    assert.equal(followUpState("2026-12-07", "2026-12-07", "qualified"), "today");
    assert.equal(followUpState("2026-12-20", "2026-12-07", "qualified"), "upcoming");
    assert.equal(followUpState("2026-12-01", "2026-12-07", "closed"), "closed");
    assert.equal(followUpState("2026-12-01", "2026-12-07", "not_proceeding"), "closed");
});
test("mailer errors are classified", () => {
    assert.equal(classifyInviteError({ status: 422, code: "email_exists", message: "A user with this email address has already been registered" }), "exists");
    assert.equal(classifyInviteError({ message: "User already registered" }), "exists");
    assert.equal(classifyInviteError({ status: 429, message: "email rate limit exceeded" }), "rate_limited");
    assert.equal(classifyInviteError({ code: "email_address_invalid", message: "Email address is invalid" }), "invalid_email");
    assert.equal(classifyInviteError({ status: 500, message: "boom" }), "other");
    assert.equal(classifyInviteError(null), "other");
});
test("the email link uses a clean http(s) origin only", () => {
    assert.equal(inviteRedirectBase("https://savanna.example/some/path", "http://x"), "https://savanna.example");
    assert.equal(inviteRedirectBase(undefined, "https://req.example"), "https://req.example");
    assert.equal(inviteRedirectBase("javascript:alert(1)", "https://req.example"), "https://req.example");
    assert.equal(inviteRedirectBase("", "not a url"), "");
});
