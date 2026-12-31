import test from "node:test";
import assert from "node:assert/strict";
import { MESSAGE_OFFICES, REPLY_BODY, REPLY_TITLE, officeLabel, readsAny, unreadForInvestor } from "../messages";
import { PERMISSION_MATRIX } from "../permissions/investmentPermissions";

test("a reply is unread until the investor looks after it", () => {
    assert.ok(unreadForInvestor({ last_sender: "staff", last_message_at: "2026-12-31T10:00:00Z", investor_read_at: null }));
    assert.ok(unreadForInvestor({ last_sender: "staff", last_message_at: "2026-12-31T10:00:00Z", investor_read_at: "2026-12-31T09:00:00Z" }));
    assert.ok(!unreadForInvestor({ last_sender: "staff", last_message_at: "2026-12-31T10:00:00Z", investor_read_at: "2026-12-31T10:00:00Z" }));
    assert.ok(!unreadForInvestor({ last_sender: "investor", last_message_at: "2026-12-31T10:00:00Z", investor_read_at: null }));
});

test("each office has a name and only its own staff can reply", () => {
    for (const o of MESSAGE_OFFICES) assert.ok(officeLabel(o).length > 3);
    assert.ok(PERMISSION_MATRIX.fund_accountant.includes("messages_accounts:reply"));
    assert.ok(!PERMISSION_MATRIX.fund_accountant.includes("messages_compliance:reply"));
    assert.ok(PERMISSION_MATRIX.compliance_officer.includes("messages_compliance:reply"));
    assert.ok(!PERMISSION_MATRIX.compliance_officer.includes("messages_accounts:read"));
    assert.ok(!PERMISSION_MATRIX.auditor.some((p) => p.startsWith("messages_")));
});

test("the Messages module shows to anyone who covers one office", () => {
    const all = ["messages_investor_relations", "messages_accounts", "messages_compliance"];
    assert.ok(readsAny(all, (r) => r === "messages_accounts"));
    assert.ok(!readsAny(all, () => false));
});

test("the phone notification names no one and carries no message", () => {
    assert.ok(!/@|\d{3}/.test(REPLY_TITLE + REPLY_BODY));
});
