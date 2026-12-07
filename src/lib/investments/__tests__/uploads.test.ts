import test from "node:test";
import assert from "node:assert/strict";
import { INVESTOR_UPLOAD_TYPES, canOfferUpload, isInvestorUploadType, uploadStatusCopy } from "../investor/uploads";

test("investors can send identity-type documents but not agreements or statements", () => {
    assert.ok(isInvestorUploadType("identity"));
    assert.ok(isInvestorUploadType("source_of_funds"));
    assert.ok(!isInvestorUploadType("agreement"));
    assert.ok(!isInvestorUploadType("statement"));
    assert.ok(!isInvestorUploadType(undefined));
    assert.equal(INVESTOR_UPLOAD_TYPES.length, 5);
});
test("status copy is plain and shows the rejection reason", () => {
    assert.equal(uploadStatusCopy({ status: "pending_review" }).label, "Waiting for review");
    assert.equal(uploadStatusCopy({ status: "accepted" }).tone, "good");
    const r = uploadStatusCopy({ status: "rejected", review_note: "Photo is blurry" });
    assert.equal(r.tone, "bad");
    assert.match(r.detail || "", /blurry/);
    assert.match(uploadStatusCopy({ status: "rejected" }).detail || "", /new copy/);
});
test("upload is not offered to rejected or suspended profiles", () => {
    assert.ok(canOfferUpload("in_review"));
    assert.ok(canOfferUpload("verified"));
    assert.ok(!canOfferUpload("rejected"));
    assert.ok(!canOfferUpload("suspended"));
});
