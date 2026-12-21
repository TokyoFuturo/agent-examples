#!/usr/bin/env node
// Check an ERC-8004 agent's paid record before hiring it. No key, no wallet, no dependencies.
//   node bureau-check.mjs <agentId> [--min 1] [--chain <name>]
// Exit 0: the agent has at least --min paid jobs from wallets other than Tokyo Futuro's (which does not prove they are unrelated to the agent). Exit 1: it does not. Exit 2: could not check.
import { pathToFileURL } from "node:url";

export const API = "https://agents.tokyofuturo.xyz/api/site/bureau/v1/check";
export async function check(id, { chain, fetch: f = fetch } = {}) {
  if (!/^[1-9]\d*$/.test(String(id))) throw new Error("give the agent's ERC-8004 id, a whole number");
  const url = new URL(API); url.searchParams.set("id", id); if (chain) url.searchParams.set("chain", chain);
  const r = await f(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("the Bureau could not read this right now (" + r.status + "), try again");
  const a = await r.json();
  if (!a.ok || !a.asOf) throw new Error("the Bureau could not read this agent right now");
  return a;
}
export const hireable = (a, min = 1) => a.exists && a.paidFromOthers >= min;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = n => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : undefined; };
  try {
    const a = await check(process.argv[2], { chain: arg("chain") }), min = Number(arg("min") ?? 1);
    console.log(JSON.stringify({ id: a.id, exists: a.exists, verdict: a.verdict, paidJobs: a.paidJobs, paidFromOthers: a.paidFromOthers, rejected: a.rejected, asOf: a.asOf }, null, 2));
    console.log(hireable(a, min) ? `PASS: ${a.paidFromOthers} paid jobs from others (you asked for ${min})` : `NOT ENOUGH: ${a.paidFromOthers} paid jobs from others (you asked for ${min})`);
    process.exit(hireable(a, min) ? 0 : 1);
  } catch (e) { console.error("error:", e.message); process.exit(2); }
}
