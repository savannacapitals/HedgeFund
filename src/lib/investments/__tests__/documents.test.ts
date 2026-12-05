// SIMULATED bytes only.
import test from "node:test";
import assert from "node:assert/strict";
import { detectFileType, buildStoragePath, cleanFilename, asciiFilename, MAX_DOCUMENT_BYTES } from "../documents";

test("detects pdf, png, jpeg by magic bytes", () => {
    assert.equal(detectFileType(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))?.ext, "pdf");
    assert.equal(detectFileType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.ext, "png");
    assert.equal(detectFileType(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))?.ext, "jpg");
});

test("rejects html, scripts, executables and empty input regardless of name", () => {
    const enc = (s: string) => new TextEncoder().encode(s);
    assert.equal(detectFileType(enc("<html><script>alert(1)</script>")), null);
    assert.equal(detectFileType(enc("MZ\u0090\u0000")), null);
    assert.equal(detectFileType(new Uint8Array()), null);
    assert.equal(detectFileType(enc("%PDF")), null); // truncated header
});

test("storage path ignores the user's filename entirely", () => {
    const p = buildStoragePath("11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222", "pdf");
    assert.equal(p, "11111111-1111-1111-1111-111111111111/22222222-2222-2222-2222-222222222222.pdf");
    assert.ok(!p.includes(".."));
});

test("filename cleaning removes paths and control characters", () => {
    assert.equal(cleanFilename("../../etc/passwd"), "passwd");
    assert.equal(cleanFilename("C:\\temp\\id card.pdf"), "id card.pdf");
    assert.equal(cleanFilename("a\u0000b\nc.pdf"), "abc.pdf");
    assert.equal(cleanFilename(""), "document");
    assert.ok(cleanFilename("x".repeat(500)).length <= 200);
    assert.equal(asciiFilename("résumé.pdf"), "r_sum_.pdf");
});

test("size cap is 10 MB", () => assert.equal(MAX_DOCUMENT_BYTES, 10485760));
