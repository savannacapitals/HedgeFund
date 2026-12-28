import { test } from "node:test";
import assert from "node:assert/strict";
import { createVerify, generateKeyPairSync } from "crypto";
import { assertion, parseServiceAccount, push, sameSecret, titleFor } from "../founderAlerts";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const account = { project_id: "p", client_email: "s@p.example", private_key: privateKey as string };

test("the webhook secret must be long and match exactly", () => {
    const secret = "a".repeat(32);
    assert.equal(sameSecret(secret, secret), true);
    assert.equal(sameSecret("a".repeat(31) + "b", secret), false);
    assert.equal(sameSecret(null, secret), false);
    assert.equal(sameSecret("short", "short"), false);
    assert.equal(sameSecret("", undefined), false);
});

test("a key file is checked, and its token request is signed", () => {
    assert.equal(parseServiceAccount("{}"), null);
    assert.equal(parseServiceAccount(undefined), null);
    assert.ok(parseServiceAccount(JSON.stringify(account)));
    const [h, p, s] = assertion(account, 1000).split(".");
    assert.ok(createVerify("RSA-SHA256").update(`${h}.${p}`).verify(publicKey as string, Buffer.from(s, "base64url")));
    assert.equal(JSON.parse(Buffer.from(p, "base64url").toString()).exp, 4600);
});

test("each phone gets a generic message, and dead phones are reported", async () => {
    const bodies: string[] = [];
    const send = (async (url: string, init: RequestInit) => {
        if (url.includes("oauth2")) return new Response('{"access_token":"t"}');
        bodies.push(String(init.body));
        const token = JSON.parse(String(init.body)).message.token;
        return token === "dead" ? new Response('{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}', { status: 404 }) : new Response("{}", { status: token === "bad" ? 500 : 200 });
    }) as unknown as typeof fetch;
    assert.deepEqual(await push(account, ["good", "dead", "bad"], titleFor("order_new"), send), { sent: 1, gone: ["dead"], failed: 1 });
    assert.equal(JSON.parse(bodies[0]).message.notification.title, "New order");
    assert.equal(titleFor("something_else"), "New activity");
});
