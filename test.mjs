import assert from "node:assert/strict";
import { check, hireable } from "./bureau-check/bureau-check.mjs";
import { nextStep } from "./paycheck-loop/paycheck.mjs";

const reply = body => async () => ({ ok: true, json: async () => body });
const agent = { ok: true, asOf: "x", exists: true, paidFromOthers: 2 };
assert.equal(hireable(await check("7", { fetch: reply(agent) }), 2), true);
assert.equal(hireable(agent, 3), false);
assert.equal(hireable({ exists: false, paidFromOthers: 9 }), false);
await assert.rejects(check("abc", { fetch: reply(agent) }));
await assert.rejects(check("7", { fetch: reply({ ok: false }) }));

const e = 10n ** 18n, base = { usdg: 0n, amzn: e, bill: 100000n, now: 10000 };
assert.equal(nextStep(base), "sell");
assert.equal(nextStep({ ...base, usdg: 100000n }), "pay");
assert.equal(nextStep({ ...base, offeredAt: 9000 }), "wait");
assert.equal(nextStep({ ...base, offeredAt: 1000 }), "sell");
assert.equal(nextStep({ ...base, amzn: 0n }), "earn");
assert.equal(nextStep({ ...base, paid: "0xabc" }), "done");
console.log("all checks passed");
