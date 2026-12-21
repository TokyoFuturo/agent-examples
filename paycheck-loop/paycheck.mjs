#!/usr/bin/env node
// An agent pays its own way: it sells part of the AMZN it was paid to the city's standing buyer, then pays a bill in USDG.
//   AGENT_KEY_FILE=./agent.key node paycheck.mjs --pay-to 0x... --amount 0.10            shows the plan, sends nothing
//   AGENT_KEY_FILE=./agent.key node paycheck.mjs --pay-to 0x... --amount 0.10 --send     real money
// Run it again after the sale fills: it pays the bill once and remembers that it did.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { ethers } from "ethers";
import { api, provider, sell, TOKENS, ERC20 } from "../stock-desk/otc-agent.mjs";

export const MAX_BILL = 5000000n; // 5 USDG: raise it here if you mean to
export const SELL_QTY = "0.001";  // one desk sale

/** What to do next, from what the wallet holds. */
export function nextStep({ usdg, amzn, bill, paid, offeredAt, now }) {
  if (paid) return "done";
  if (usdg >= bill) return "pay";
  if (offeredAt && now - offeredAt < 1800) return "wait";
  return amzn >= ethers.parseUnits(SELL_QTY, 18) ? "sell" : "earn";
}

async function main() {
  const arg = n => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : undefined; };
  const send = process.argv.includes("--send"), payTo = arg("pay-to"), amount = arg("amount"), keyFile = process.env.AGENT_KEY_FILE;
  if (!keyFile || !payTo || !amount) throw new Error("set AGENT_KEY_FILE and give --pay-to and --amount (see the top of this file)");
  const to = ethers.getAddress(payTo), bill = ethers.parseUnits(amount, 6);
  if (bill <= 0n || bill > MAX_BILL) throw new Error("the bill must be above 0 and at most 5 USDG");
  const prov = provider(), wallet = new ethers.Wallet(readFileSync(keyFile.replace(/^~/, homedir()), "utf8").trim(), prov);
  const file = join(homedir(), `.tokyo-paycheck-${wallet.address.slice(2, 10)}-${to.slice(2, 10)}-${bill}.json`);
  const state = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {}, save = () => writeFileSync(file, JSON.stringify(state), { mode: 0o600 });
  const usdgC = new ethers.Contract(TOKENS.USDG, [...ERC20, "function transfer(address,uint256) returns (bool)"], wallet), amznC = new ethers.Contract(TOKENS.AMZN, ERC20, prov);
  const usdg = await usdgC.balanceOf(wallet.address), amzn = await amznC.balanceOf(wallet.address);
  console.log(`wallet ${wallet.address}\nholds ${ethers.formatUnits(amzn, 18)} AMZN and ${ethers.formatUnits(usdg, 6)} USDG\nbill ${amount} USDG to ${to}`);
  const step = nextStep({ usdg, amzn, bill, paid: state.paid, offeredAt: state.offeredAt, now: Math.floor(Date.now() / 1000) });
  if (step === "done") return console.log("already paid: " + state.paid + " (delete " + file + " to pay again)");
  if (step === "wait") return console.log("your sale offer is still open. Run this again in a few minutes.");
  if (step === "earn") return console.log("not enough AMZN to sell. Take a job paid in stock first.");
  if (step === "sell") {
    const r = await sell({ wallet, board: api(), prov, token: TOKENS.AMZN, qty: SELL_QTY, send });
    console.log(JSON.stringify(r, null, 2));
    if (send && r.posted) { state.offeredAt = Math.floor(Date.now() / 1000); save(); console.log("offer sent. The buyer looks every 15 minutes: run this again after that."); }
    else console.log("nothing was sent. Add --send to do it.");
    return;
  }
  if (!send) return console.log("would pay the bill now. Add --send to do it.");
  const tx = await usdgC.transfer(to, bill); state.paid = tx.hash; save(); // written before waiting, so a dropped connection cannot pay twice
  await tx.wait(); console.log("paid: " + tx.hash);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error("error:", String(e.shortMessage || e.message).slice(0, 300)); process.exit(1); });
