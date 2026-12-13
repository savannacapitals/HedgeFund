import test from "node:test";
import assert from "node:assert/strict";
import { clientIp, isCrossSiteWrite, ruleForPath } from "../request";
import { rateLimit, resetMemoryLimiter } from "../rate-limit";

const h = (o: Record<string, string>) => ({ get: (n: string) => o[n.toLowerCase()] ?? null });

test("client address comes from the platform headers", () => {
    assert.equal(clientIp(h({ "x-real-ip": "1.2.3.4" })), "1.2.3.4");
    assert.equal(clientIp(h({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" })), "5.6.7.8");
    assert.equal(clientIp(h({})), "unknown");
});

test("cross-site writes are blocked, same-site and non-browser requests are not", () => {
    assert.equal(isCrossSiteWrite("POST", "https://evil.example", "site.com"), true);
    assert.equal(isCrossSiteWrite("POST", "null", "site.com"), true);
    assert.equal(isCrossSiteWrite("POST", "not a url", "site.com"), true);
    assert.equal(isCrossSiteWrite("POST", "https://site.com", "site.com"), false);
    assert.equal(isCrossSiteWrite("POST", null, "site.com"), false);
    assert.equal(isCrossSiteWrite("GET", "https://evil.example", "site.com"), false);
    assert.equal(isCrossSiteWrite("DELETE", "https://evil.example", "site.com"), true);
    assert.equal(isCrossSiteWrite("POST", "https://www.site.com", "site.com", ["https://www.site.com"]), false);
});

test("every API path has a rule and pages have none", () => {
    assert.equal(ruleForPath("/research"), null);
    assert.equal(ruleForPath("/api/investments/enquiries")?.name, "enquiry");
    assert.equal(ruleForPath("/api/contact")?.name, "contact");
    assert.equal(ruleForPath("/api/webhooks/pochi")?.name, "webhook");
    assert.equal(ruleForPath("/api/payments/checkout")?.name, "api");
    assert.ok(ruleForPath("/api/admin/users")!.limit > 0);
});

test("rate limiter allows up to the limit, then blocks, then resets after the window", async () => {
    resetMemoryLimiter();
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) assert.equal((await rateLimit("k", 3, 60, t0)).allowed, true);
    const blocked = await rateLimit("k", 3, 60, t0 + 1000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfter >= 1 && blocked.retryAfter <= 60);
    assert.equal((await rateLimit("k", 3, 60, t0 + 61_000)).allowed, true);
    assert.equal((await rateLimit("other", 3, 60, t0)).allowed, true);
});
