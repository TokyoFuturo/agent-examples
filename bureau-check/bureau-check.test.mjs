import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("./bureau-check.mjs", import.meta.url));
const record = { ok: true, id: 7, exists: true, asOf: "2026-01-01", paidFromOthers: 0 };
function run(patch, status, ...args) {
  const body = JSON.stringify({ ...record, ...patch });
  const stub = "globalThis.fetch = async () => ({ ok: true, json: async () => (" + body + ") });";
  const preload = "data:text/javascript," + encodeURIComponent(stub);
  const p = spawnSync(process.execPath, ["--import", preload, cli, "7", "--json", ...args], { encoding: "utf8" });
  assert.equal(p.stderr, "");
  assert.equal(p.status, status);
  assert.equal(p.stdout.trim().split("\n").length, 1);
  return JSON.parse(p.stdout);
}

test("other boards cannot meet the local threshold", () => {
  const a = run({ boardsComplete: true, paidElsewhere: 4 }, 1, "--chain", "base");
  assert.equal(a.paidElsewhere, 4);
  assert.equal(a.thresholdSource, "paidFromOthers");
  assert.equal(a.meetsMinimum, false);
});

test("only a complete board count can be zero", () => {
  assert.equal(run({ boardsComplete: true, paidElsewhere: 0 }, 1).paidElsewhere, 0);
  const a = run({ boardsComplete: false, paidElsewhere: 0 }, 1);
  assert.equal(a.boardsComplete, false);
  assert.equal(a.paidElsewhere, null);
});

test("the original threshold works without other boards", () => {
  const a = run({ paidFromOthers: 2 }, 0, "--min", "2");
  assert.equal(a.meetsMinimum, true);
  assert.equal(a.minimum, 2);
  assert.equal(a.boardsComplete, null);
  assert.equal(a.paidElsewhere, null);
  assert.equal(run({ exists: false, paidFromOthers: 9 }, 1).meetsMinimum, false);
});

test("unreadable records and invalid thresholds are indeterminate", () => {
  for (const patch of [{ ok: false }, { exists: null }, { paidFromOthers: null }]) {
    assert.deepEqual(run(patch, 2), { meetsMinimum: null, reason: "unavailable" });
  }
  for (const min of ["-1", "0.5", "9007199254740992"]) {
    assert.deepEqual(run({}, 2, "--min", min), { meetsMinimum: null, reason: "invalid_minimum" });
  }
});
