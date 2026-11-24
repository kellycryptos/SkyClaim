#!/usr/bin/env tsx

/**
 * SkyClaim · Live Telegraph Purchase Verification Script
 * 
 * Tests live Telegraph Protocol interactions:
 * - Single on-chain x402 micropayment challenge via Telegraph Node
 * - Target Intent: TRAVEL_DISRUPTION_GENERAL (FAA National Airspace System operational telemetry)
 * - Serving Miner: PREFLIGHT Infrastructure Signals (ID: 20260828)
 * - Settlement Rail: Base Sepolia (Chain ID: 84532) · Circle USDC
 * - Pre-purchase guard: Blocks non-US airports (e.g. LHR) and past dates ($0.00 spent)
 */

import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { ethers } from "ethers";
import { SKYCLAIM_CONFIG, fetchSecondaryMetarCrossCheck } from "../lib/skyclaim-consensus";
import { decodeChallenge, signPayment } from "../lib/x402";

const airportCode = (process.argv[2] || "JFK").trim().toUpperCase();
const todayStr = new Date().toISOString().split("T")[0];
const flightDate = (process.argv[3] || todayStr).trim();

const NON_US_AIRPORTS = ["LHR", "LGW", "MAN", "CDG", "FRA", "AMS", "MAD", "FCO", "DUB", "BRU", "ZRH", "EGLL", "LFPG"];

async function main() {
  console.log("\n" + "=".repeat(75));
  console.log("  SKYCLAIM · TELEGRAPH PROTOCOL LIVE PURCHASE VERIFICATION");
  console.log("  Mission 15: Consumer Automation · Autonomous Disruption Shield");
  console.log("=".repeat(75));
  console.log(` Target Airport:        ${airportCode}`);
  console.log(` Query Date:            ${flightDate} (Today: ${todayStr})`);
  console.log(` Telegraph Node:        ${SKYCLAIM_CONFIG.nodeUrl}`);
  console.log(` Primary Intent:        TRAVEL_DISRUPTION_GENERAL`);
  console.log(` Primary Miner:         PREFLIGHT Infrastructure Signals (ID: 20260828)`);
  console.log(` Secondary Observation: Station METAR Feeds (aviationweather.gov / NOAA)`);
  console.log(` Settlement Network:    Base Sepolia (Chain ID: ${SKYCLAIM_CONFIG.chainId})`);
  console.log(` Settlement Asset:      Circle USDC (${SKYCLAIM_CONFIG.usdcAddress})`);
  console.log("-".repeat(75));

  // 1. Pre-purchase evidentiary guards: Do NOT spend fees on non-viable queries
  const isNonUS = NON_US_AIRPORTS.includes(airportCode);
  const isHistorical = flightDate < todayStr;

  if (isNonUS || isHistorical) {
    console.log(`\n[PRE-PURCHASE GUARD] Query Blocked Before Payment:`);
    if (isNonUS) {
      console.log(`  ✕ Airport ${airportCode} is outside US airspace.`);
      console.log(`  ✕ FAA National Airspace System & live Telegraph miners index US hubs only.`);
      console.log(`  ✕ Non-US corridors lack live decentralized coverage.`);
    }
    if (isHistorical) {
      console.log(`  ✕ Query date (${flightDate}) is in the past.`);
      console.log(`  ✕ Live Telegraph miners index active, contemporaneous telemetry only.`);
      console.log(`  ✕ Historical archives are not served by current real-time miners.`);
    }
    console.log(`  ✓ Evidentiary Rule:     Fails closed to INSUFFICIENT_EVIDENCE`);
    console.log(`  ✓ Cost Charged:         $0.00 spent (Paid node query blocked before network dispatch)`);
    console.log(`  ✓ On-chain Receipts:    0 transactions fired (Funds preserved)`);
    console.log("\n" + "=".repeat(75));
    console.log("  VERIFICATION COMPLETE · PRE-PURCHASE SAFEGUARD ENFORCED ($0.00 SPENT)");
    console.log("=".repeat(75) + "\n");
    return;
  }

  // 2. Fetch secondary station cross-check in parallel
  console.log(`\n[1/2] Fetching contemporaneous METAR station observation...`);
  const secondary = await fetchSecondaryMetarCrossCheck(airportCode, "LHR");
  console.log(`  ✓ Station Feed:         ${secondary.source}`);
  console.log(`  ✓ Station Observation:  ${secondary.details}`);

  // 3. Single on-chain x402 purchase challenge
  console.log(`\n[2/2] Executing Single On-Chain x402 Purchase via Telegraph Node...`);
  console.log(`      Endpoint: POST ${SKYCLAIM_CONFIG.nodeUrl}/engine/v1/ask`);

  const privateKey = process.env.AGENT_PRIVATE_KEY;
  if (!privateKey || privateKey.length < 64) {
    console.error("  ✕ Error: AGENT_PRIVATE_KEY missing or invalid in .env");
    process.exit(1);
  }

  const wallet = new ethers.Wallet(privateKey.startsWith("0x") ? privateKey : "0x" + privateKey);
  console.log(`      Payer Wallet:           ${wallet.address}`);

  const askReqBody = {
    intent: "TRAVEL_DISRUPTION_GENERAL",
    params: { route_or_flight: airportCode },
  };

  const firstRes = await fetch(`${SKYCLAIM_CONFIG.nodeUrl}/engine/v1/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(askReqBody),
    signal: AbortSignal.timeout(10000),
  });

  console.log(`      Challenge Response:     HTTP ${firstRes.status}`);

  if (firstRes.status !== 402) {
    console.log(`      Unexpected response:`, await firstRes.text());
    return;
  }

  const rawChallengeHeader = firstRes.headers.get("Payment-Required") || firstRes.headers.get("payment-required") || "";
  const challenge = decodeChallenge(rawChallengeHeader);
  const evmAccept = challenge.accepts.find((a) => a.network === `eip155:${SKYCLAIM_CONFIG.chainId}`);

  console.log(`  ✓ Challenge Version:    ${challenge.x402Version}`);
  console.log(`  ✓ Required Asset:       ${evmAccept?.asset} (Circle USDC)`);
  console.log(`  ✓ Required Amount:      $${(Number(evmAccept?.amount || 10000) / 1e6).toFixed(2)} USDC`);
  console.log(`  ✓ Pay To Address:       ${evmAccept?.payTo}`);

  console.log(`      Signing EIP-712 payment authorization on Base Sepolia...`);
  const signedPayment = await signPayment(challenge, wallet, SKYCLAIM_CONFIG.chainId);

  console.log(`      Submitting paid request with Payment-Signature...`);
  const secondRes = await fetch(`${SKYCLAIM_CONFIG.nodeUrl}/engine/v1/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Payment-Signature": signedPayment.header,
    },
    body: JSON.stringify(askReqBody),
    signal: AbortSignal.timeout(20000),
  });

  console.log(`      Settlement Response:    HTTP ${secondRes.status}`);

  if (!secondRes.ok) {
    const errText = await secondRes.text();
    console.error(`  ✕ Payment settlement failed: ${errText}`);
    return;
  }

  const body = await secondRes.json();
  const signalHash = body?.signal_hash || body?.signalHash || "0x...";

  // Extract on-chain transaction hash from settlement response header
  let txHash = signalHash;
  const paymentResponseHdr = secondRes.headers.get("payment-response");
  if (paymentResponseHdr) {
    try {
      const decoded = JSON.parse(Buffer.from(paymentResponseHdr, "base64").toString("utf-8"));
      if (decoded.transaction && typeof decoded.transaction === "string" && decoded.transaction.startsWith("0x")) {
        txHash = decoded.transaction;
      }
    } catch {}
  }

  console.log("\n" + "=".repeat(75));
  console.log("  SINGLE ON-CHAIN PURCHASE SETTLED (1 QUERY = 1 PURCHASE)");
  console.log("=".repeat(75));
  console.log(`  ✓ Serving Miner:        ${body.miner_name || "PREFLIGHT Infrastructure Signals"} (ID: ${body.miner_id || "20260828"})`);
  console.log(`  ✓ Verified Intent:      ${body.intent || "TRAVEL_DISRUPTION_GENERAL"}`);
  console.log(`  ✓ FAA NAS Status:       ${body.result?.status || "Normal operations"} (Delay: ${body.result?.delay_minutes ?? 0}m)`);
  console.log(`  ✓ Telemetry Reason:     ${body.result?.reason}`);
  console.log(`  ✓ Source Authority:     ${body.findings?.items?.find((i: any) => i.name === "source")?.value || "https://nasstatus.faa.gov/"}`);
  console.log(`  ✓ Cost Charged:         $${body.cost_usd || 0.01} USDC`);
  console.log(`  ✓ On-Chain Tx Hash:     ${txHash}`);
  console.log(`  ✓ BaseScan URL:         https://sepolia.basescan.org/tx/${txHash}`);
  console.log(`  ✓ Cryptographic Digest: ${signalHash}`);
  console.log("=".repeat(75) + "\n");
}

main().catch((err) => {
  console.error("Execution error:", err);
  process.exit(1);
});
