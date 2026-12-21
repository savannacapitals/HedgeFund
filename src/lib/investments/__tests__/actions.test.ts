import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { ACTIONS, ActionInputError, buildArgs, isActionKey, type ActionSpec } from "../actions";
import { PERMISSION_MATRIX } from "../permissions/investmentPermissions";

const migDir = path.resolve(__dirname, "../../../../supabase/migrations");
const sql = fs.readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort().map((f) => fs.readFileSync(path.join(migDir, f), "utf8")).join("\n");

/** function name -> parameters (name, hasDefault), from the LAST definition in the migrations */
function functions(): Map<string, { name: string; hasDefault: boolean }[]> {
    const out = new Map<string, { name: string; hasDefault: boolean }[]>();
    const re = /create or replace function public\.([a-z_0-9]+)\(([\s\S]*?)\)\s*returns/gi;
    for (const m of sql.matchAll(re)) {
        const params = m[2].split(",").map((p) => p.trim()).filter(Boolean).map((p) => ({ name: p.split(/\s+/)[0], hasDefault: /\bdefault\b/i.test(p) }));
        out.set(m[1], params);
    }
    return out;
}
const fns = functions();
const specs = Object.entries(ACTIONS) as [string, ActionSpec][];

test("every action maps to a real database function, with exactly the right parameters", () => {
    assert.ok(specs.length >= 38);
    for (const [key, spec] of specs) {
        const params = fns.get(spec.rpc);
        assert.ok(params, `${key}: function ${spec.rpc} not found in migrations`);
        const provided = new Set([...spec.fields.map((f) => f.param), ...Object.keys(spec.fixed || {})]);
        const declared = new Set(params!.map((p) => p.name));
        for (const p of provided) assert.ok(declared.has(p), `${key}: ${p} is not a parameter of ${spec.rpc}`);
        for (const p of params!) if (!p.hasDefault && p.name !== "p_correlation") assert.ok(provided.has(p.name), `${key}: required parameter ${p.name} of ${spec.rpc} is never supplied`);
    }
});

test("every action is permitted for the investment administrator in the permission matrix", () => {
    for (const [key, spec] of specs) assert.ok(PERMISSION_MATRIX.investment_admin.includes(`${spec.permission[0]}:${spec.permission[1]}`), `${key}: ${spec.permission.join(":")}`);
});

test("data_status and source references can never be chosen by the client", () => {
    for (const [key, spec] of specs) {
        assert.ok(!spec.fields.some((f) => /data_?status/i.test(f.name) || f.param === "p_data_status"), key);
        const params = fns.get(spec.rpc)!;
        if (params.some((p) => p.name === "p_data_status")) assert.ok("p_data_status" in (spec.fixed || {}), `${key} must force p_data_status to null`);
    }
    const args = buildArgs(ACTIONS.create_journal_draft, { fundId: U, periodId: U, reference: "J-1", postingDate: "2026-01-01", lines: [L, L], dataStatus: "operational", sourceType: "x" });
    assert.equal(args.p_data_status, null);
    assert.equal(args.p_source_type, null);
});

test("activating a fund is the only way a fund's status changes, and only investment_admin holds it", () => {
    for (const [key, spec] of specs) { assert.ok(!/set_fund_status/.test(key + spec.rpc), key); if (/activate/.test(key)) assert.equal(key, "activate_fund"); }
    assert.deepEqual(ACTIONS.activate_fund.permission, ["funds", "activate"]);
    for (const [role, perms] of Object.entries(PERMISSION_MATRIX)) assert.equal(perms.includes("funds:activate"), role === "investment_admin", role);
    const files = fs.readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
    for (const f of files) {
        const body = fs.readFileSync(path.join(migDir, f), "utf8").replace(/--.*$/gm, "");
        const sets = /update public\.funds set status/i.test(body);
        assert.equal(sets, f.startsWith("00041_"), `${f}: only 00041 may set a fund's status`);
    }
    const fn = fs.readFileSync(path.join(migDir, "00041_activate_fund.sql"), "utf8");
    assert.match(fn, /v_status <> 'proposed'/, "one-way: only a proposed fund can be activated");
    assert.doesNotMatch(fn.replace(/--.*$/gm, ""), /set status = 'proposed'/i, "nothing sets a fund back to proposed");
});

test("operational recording is a per-fund, one-way, administrator-only switch and the client never picks a status", () => {
    assert.deepEqual(ACTIONS.start_operational_recording.permission, ["funds", "activate"]);
    const body = fs.readFileSync(path.join(migDir, "00042_operational_recording.sql"), "utf8").replace(/--.*$/gm, "");
    assert.match(body, /coalesce\(nullif\(btrim\(p_requested\), ''\), v_mode\)/, "a blank request follows the fund's recording mode");
    assert.match(body, /v_mode <> 'simulated'/, "one-way: only a simulated fund can be switched");
    assert.match(body, /check \(recording_mode = 'simulated' or status = 'active'\)/, "operational needs an active fund");
    assert.doesNotMatch(body, /set recording_mode = 'simulated'/i, "nothing switches a fund back");
    for (const spec of Object.values(ACTIONS) as ActionSpec[]) assert.ok(!spec.fields.some((f) => /data_?status|recording_?mode/i.test(f.name)));
});

const U = "11111111-1111-4111-8111-111111111111";
const L = { accountId: U, side: "debit", amount: "10.00", currency: "KES" };

test("unknown action keys are rejected, including prototype keys", () => {
    for (const k of ["nope", "__proto__", "constructor", "toString", ""]) assert.equal(isActionKey(k), false, k);
});

const fails = (fn: () => unknown, re?: RegExp) => assert.throws(fn, (e: unknown) => e instanceof ActionInputError && (!re || re.test(e.message)));

test("amounts, rates and quantities must be plain decimal STRINGS", () => {
    const ok = { commitmentId: U, amount: "1000.50", dueDate: "2026-12-31" };
    assert.equal(buildArgs(ACTIONS.create_capital_call, ok).p_amount, "1000.50");
    for (const bad of [1000.5, "1e3", "1,000", " 5", "-5", "5.", ".5", "0x10", "1000.123456789", null as unknown as string]) fails(() => buildArgs(ACTIONS.create_capital_call, { ...ok, amount: bad }), /amount|required/i);
    fails(() => buildArgs(ACTIONS.create_fx_rate, { base: "USD", quote: "KES", rate: 130, effectiveDate: "2026-01-01", source: "x", rateType: "spot" }), /rate/i);
    assert.equal(buildArgs(ACTIONS.create_fx_rate, { base: "USD", quote: "KES", rate: "130.25", effectiveDate: "2026-01-01", source: "CBK", rateType: "spot" }).p_rate, "130.25");
});

test("ids, dates, enums and booleans are validated", () => {
    fails(() => buildArgs(ACTIONS.post_journal_entry, { entryId: "not-a-uuid" }), /valid/i);
    fails(() => buildArgs(ACTIONS.post_journal_entry, {}), /required/i);
    fails(() => buildArgs(ACTIONS.close_accounting_period, { periodId: "'; drop table funds; --" }));
    fails(() => buildArgs(ACTIONS.create_accounting_period, { fundId: U, name: "P", start: "01/02/2026", end: "2026-03-01" }), /date/i);
    fails(() => buildArgs(ACTIONS.create_account, { fundId: U, code: "1000", name: "Cash", type: "revenue" }), /type/i);
    fails(() => buildArgs(ACTIONS.decide_fx_rate, { rateId: U, approve: "yes" }), /yes or no/i);
    assert.equal(buildArgs(ACTIONS.decide_fx_rate, { rateId: U, approve: false, note: "  stale  " }).p_note, "stale");
    assert.equal(buildArgs(ACTIONS.decide_fx_rate, { rateId: U, approve: false }).p_note, null);
});

test("bool false is accepted (not treated as missing)", () => {
    assert.equal(buildArgs(ACTIONS.set_account_active, { accountId: U, active: false }).p_active, false);
    fails(() => buildArgs(ACTIONS.set_account_active, { accountId: U }), /yes or no|required/i);
});

test("integers are bounded and never floats", () => {
    assert.equal(buildArgs(ACTIONS.set_fund_fx_max_age, { fundId: U, days: "3" }).p_days, 3);
    for (const d of [-1, 31, 1.5, "abc", "1e2"]) fails(() => buildArgs(ACTIONS.set_fund_fx_max_age, { fundId: U, days: d }), /whole number/i);
    fails(() => buildArgs(ACTIONS.set_fund_price_max_age, { fundId: U, days: 91 }));
});

test("text is trimmed, required fields enforced, length capped", () => {
    fails(() => buildArgs(ACTIONS.discard_journal_draft, { entryId: U, reason: "   " }), /required/i);
    fails(() => buildArgs(ACTIONS.discard_journal_draft, { entryId: U, reason: "x".repeat(501) }), /too long/i);
    assert.equal(buildArgs(ACTIONS.discard_journal_draft, { entryId: U, reason: "  typo " }).p_reason, "typo");
});

test("undeclared fields are ignored, never forwarded", () => {
    const a = buildArgs(ACTIONS.post_journal_entry, { entryId: U, p_correlation: "x", approved_by: "someone", p_actor: U, status: "posted" });
    assert.deepEqual(Object.keys(a), ["p_entry"]);
});

test("journal lines: shape, strings, sides, ids; mapped to the database's names", () => {
    const base = { fundId: U, periodId: U, reference: "J-1", postingDate: "2026-01-01" };
    const a = buildArgs(ACTIONS.create_journal_draft, { ...base, lines: [{ ...L, fxRateId: U, currency: "usd" }, { ...L, side: "credit" }] });
    assert.deepEqual((a.p_lines as any[])[0], { account_id: U, side: "debit", original_amount: "10.00", original_currency: "USD", fx_rate_id: U });
    assert.equal("fx_rate_id" in (a.p_lines as any[])[1], false);
    fails(() => buildArgs(ACTIONS.create_journal_draft, { ...base, lines: [L] }), /between 2 and 200/);
    fails(() => buildArgs(ACTIONS.create_journal_draft, { ...base, lines: [L, { ...L, amount: 10 }] }), /plain number/);
    fails(() => buildArgs(ACTIONS.create_journal_draft, { ...base, lines: [L, { ...L, side: "both" }] }), /debit or credit/);
    fails(() => buildArgs(ACTIONS.create_journal_draft, { ...base, lines: [L, { ...L, accountId: "x" }] }), /account/);
    fails(() => buildArgs(ACTIONS.create_journal_draft, { ...base, lines: [L, { ...L, currency: "KESX" }] }), /currency/);
    fails(() => buildArgs(ACTIONS.create_journal_draft, { ...base, lines: "[]" }), /between 2 and 200/);
    fails(() => buildArgs(ACTIONS.create_journal_draft, { ...base, lines: new Array(201).fill(L) }), /between 2 and 200/);
    // client-supplied functional amounts are not part of the shape and never forwarded
    const b = buildArgs(ACTIONS.create_journal_draft, { ...base, lines: [{ ...L, functionalAmount: "999", fx_rate: "9" }, { ...L, side: "credit" }] });
    assert.deepEqual(Object.keys((b.p_lines as any[])[0]).sort(), ["account_id", "original_amount", "original_currency", "side"]);
});

test("valuation lines carry prices only: no quantity, no functional value", () => {
    const line = { instrumentId: U, unitPrice: "10.5", priceDate: "2026-01-01", priceSource: "Sim sheet" };
    const a = buildArgs(ACTIONS.create_valuation_batch, { fundId: U, valuationDate: "2026-01-01", method: "Last price", lines: [{ ...line, quantity: "999", valueFunctional: "1", fxRateId: U }] });
    assert.deepEqual(Object.keys((a.p_lines as any[])[0]).sort(), ["fx_rate_id", "instrument_id", "price_date", "price_source", "unit_price"]);
    fails(() => buildArgs(ACTIONS.create_valuation_batch, { fundId: U, valuationDate: "2026-01-01", method: "Last price", lines: [{ ...line, unitPrice: 10.5 }] }), /plain number/);
    fails(() => buildArgs(ACTIONS.create_valuation_batch, { fundId: U, valuationDate: "2026-01-01", method: "Last price", lines: [{ ...line, priceSource: "" }] }), /source/);
    fails(() => buildArgs(ACTIONS.create_valuation_batch, { fundId: U, valuationDate: "2026-01-01", method: "Last price", lines: [] }), /between 1 and 500/);
});

test("optional fields become null when blank", () => {
    const a = buildArgs(ACTIONS.record_capital_receipt, { fundId: U, investorId: U, currency: "KES", amount: "10", receivedDate: "2026-01-01", callId: "", reference: "" });
    assert.equal(a.p_call, null); assert.equal(a.p_reference, null); assert.equal(a.p_data_status, null);
});

test("strategy actions: text lists are split per line, trimmed and bounded; nothing can approve or activate a strategy", () => {
    const base = { slug: "african-equities", name: "African equities", summary: "A one line summary.", description: "Longer description text.", thesis: "Thesis text here.", scope: "Africa" };
    const a = buildArgs(ACTIONS.create_strategy, { ...base, assetClasses: " Listed equities \n\n Depositary receipts ", principalRisks: ["Liquidity", "Currency"] });
    assert.deepEqual(a.p_asset_classes, ["Listed equities", "Depositary receipts"]);
    assert.deepEqual(a.p_principal_risks, ["Liquidity", "Currency"]);
    assert.throws(() => buildArgs(ACTIONS.create_strategy, { ...base, assetClasses: "   ", principalRisks: "x" }), ActionInputError);
    assert.throws(() => buildArgs(ACTIONS.create_strategy, { ...base, assetClasses: [1, 2], principalRisks: "x" }), ActionInputError);
    assert.throws(() => buildArgs(ACTIONS.create_strategy, { ...base, assetClasses: Array(21).fill("x"), principalRisks: "x" }), ActionInputError);
    assert.throws(() => buildArgs(ACTIONS.create_strategy, { ...base, assetClasses: "x".repeat(301), principalRisks: "x" }), ActionInputError);
    assert.ok(!Object.keys(ACTIONS).some((k) => /strateg/.test(k) && /(approve|activate|allocate)/.test(k)));
});
