import { NextRequest } from "next/server";
import assert from "node:assert";
import { GET as disruptionGet } from "../../app/api/miner/disruption/route";
import { GET as temperatureGet } from "../../app/api/miner/temperature/route";
import { GET as weatherVerifyGet } from "../../app/api/miner/weather-verify/route";
import { GET as cveGet } from "../../app/api/miner/cve/route";
import { GET as sslGet } from "../../app/api/miner/ssl/route";
import { GET as corporateGet } from "../../app/api/miner/corporate/route";
import { GET as academicGet } from "../../app/api/miner/academic/route";
import { GET as fxGet } from "../../app/api/miner/fx/route";
import { GET as clinicalGet } from "../../app/api/miner/clinical-trials/route";
import { GET as onchainGet } from "../../app/api/miner/onchain/route";
import { GET as cryptoPriceGet } from "../../app/api/miner/crypto-price/route";
import { GET as evmGasGet } from "../../app/api/miner/evm-gas/route";
import { GET as evmTxGet } from "../../app/api/miner/evm-tx/route";
import { GET as urlSafetyGet } from "../../app/api/miner/url-safety/route";
import { GET as dnsGet } from "../../app/api/miner/dns/route";
import { GET as ipGeoGet } from "../../app/api/miner/ip-geo/route";
import { GET as airQualityGet } from "../../app/api/miner/air-quality/route";
import { GET as stormAlertGet } from "../../app/api/miner/storm-alert/route";
import { GET as macroGet } from "../../app/api/miner/macro/route";
import { GET as sportsGet } from "../../app/api/miner/sports/route";

async function check(name: string, fn: (req: NextRequest) => Promise<Response>, url: string, validate: (b: any) => void) {
  const res = await fn(new NextRequest(url));
  const body = await res.json();
  console.log(`[${name}] HTTP ${res.status}:`, JSON.stringify(body).slice(0, 220));
  assert.strictEqual(res.status, 200, `${name} expected 200, got ${res.status}`);
  validate(body);
}

async function main() {
  await check("disruption", disruptionGet, "http://localhost:3000/api/miner/disruption?route_or_flight=ASE", (b) => {
    assert.strictEqual(typeof b.disrupted, "boolean");
    assert.strictEqual(typeof b.delay_minutes, "number");
  });

  await check("temperature", temperatureGet, "http://localhost:3000/api/miner/temperature?location=London", (b) => {
    assert.strictEqual(typeof b.temperature_c, "number");
  });

  await check("weather-verify", weatherVerifyGet, "http://localhost:3000/api/miner/weather-verify?location=London&date=2025-11-01", (b) => {
    assert.strictEqual(typeof b.temp_max_c, "number");
    assert.strictEqual(typeof b.precipitation_mm, "number");
  });

  await check("cve", cveGet, "http://localhost:3000/api/miner/cve?cve_id=CVE-2024-3094", (b) => {
    assert.strictEqual(b.cve_id, "CVE-2024-3094");
    assert.strictEqual(typeof b.cvss_score, "number");
  });

  await check("ssl", sslGet, "http://localhost:3000/api/miner/ssl?host=github.com", (b) => {
    assert.strictEqual(b.certificate_valid, true);
  });

  await check("corporate", corporateGet, "http://localhost:3000/api/miner/corporate?company=Apple%20Inc.&jurisdiction=US", (b) => {
    assert.ok(b.registration_id);
    assert.strictEqual(typeof b.active, "boolean");
  });

  await check("academic", academicGet, "http://localhost:3000/api/miner/academic?query=CRISPR", (b) => {
    assert.ok(Array.isArray(b.paper_titles) && b.paper_titles.length > 0);
  });

  await check("fx", fxGet, "http://localhost:3000/api/miner/fx?from_currency=USD&to_currency=EUR&amount=100", (b) => {
    assert.strictEqual(typeof b.rate, "number");
    assert.strictEqual(typeof b.converted_amount, "number");
  });

  await check("clinical-trials", clinicalGet, "http://localhost:3000/api/miner/clinical-trials?question=CRISPR", (b) => {
    assert.ok(b.source_count > 0);
  });

  await check("onchain", onchainGet, "http://localhost:3000/api/miner/onchain?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&block=latest&chain=ethereum", (b) => {
    assert.strictEqual(typeof b.balance_gwei, "number");
    assert.strictEqual(typeof b.balance, "number");
    assert.strictEqual(typeof b.tx_count, "number");
  });

  await check("crypto-price", cryptoPriceGet, "http://localhost:3000/api/miner/crypto-price?asset=ETH", (b) => {
    assert.strictEqual(typeof b.price_usd, "number");
    assert.ok(b.price_usd > 0);
  });

  await check("evm-gas", evmGasGet, "http://localhost:3000/api/miner/evm-gas?chain=ethereum", (b) => {
    assert.strictEqual(typeof b.gas_price_gwei, "number");
    assert.strictEqual(typeof b.block_number, "number");
  });

  const latestBlockRes = await fetch("https://ethereum-rpc.publicnode.com", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getBlockByNumber", params: ["latest", false] }),
  }).then((r) => r.json());
  const realTxHash = latestBlockRes?.result?.transactions?.[0] || "0x0000000000000000000000000000000000000000000000000000000000000000";

  await check("evm-tx", evmTxGet, `http://localhost:3000/api/miner/evm-tx?chain=ethereum&tx_hash=${realTxHash}`, (b) => {
    assert.strictEqual(b.status, "confirmed");
    assert.strictEqual(typeof b.gas_used, "number");
  });

  await check("url-safety", urlSafetyGet, "http://localhost:3000/api/miner/url-safety?url=https://github.com", (b) => {
    assert.strictEqual(b.safe, true);
    assert.strictEqual(b.verdict, "Safe");
    assert.strictEqual(typeof b.detections, "number");
  });

  await check("dns", dnsGet, "http://localhost:3000/api/miner/dns?name=github.com&record_type=A", (b) => {
    assert.strictEqual(b.has_record, true);
    assert.ok(Array.isArray(b.values) && b.values.length > 0);
  });

  await check("ip-geo", ipGeoGet, "http://localhost:3000/api/miner/ip-geo?ip=8.8.8.8", (b) => {
    assert.strictEqual(b.ip, "8.8.8.8");
    assert.ok(b.country);
  });

  await check("air-quality", airQualityGet, "http://localhost:3000/api/miner/air-quality?location=London", (b) => {
    assert.strictEqual(typeof b.us_aqi, "number");
  });

  await check("storm-alert", stormAlertGet, "http://localhost:3000/api/miner/storm-alert?location=Miami&window_hours=24", (b) => {
    assert.strictEqual(typeof b.risk_score, "number");
    assert.ok(["LOW", "MODERATE", "HIGH", "SEVERE"].includes(b.risk_level));
  });

  await check("macro", macroGet, "http://localhost:3000/api/miner/macro?country=USA&indicator=unemployment%20rate", (b) => {
    assert.strictEqual(typeof b.rate_pct, "number");
  });

  await check("sports", sportsGet, "http://localhost:3000/api/miner/sports?game=Lakers&league=nba", (b) => {
    assert.ok(Array.isArray(b.matches));
    assert.ok(b.home_team);
  });

  await check("sports-unknown-abstain", sportsGet, "http://localhost:3000/api/miner/sports?game=ZzzNonExistentClub999", (b) => {
    assert.strictEqual(b.verdict, "team_not_playing");
    assert.strictEqual(b.available, false);
  });

  await check("onchain-erc20-usdc", onchainGet, "http://localhost:3000/api/miner/onchain?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&chain=ethereum&token=USDC", (b) => {
    assert.strictEqual(b.token_symbol, "USDC");
    assert.strictEqual(typeof b.balance, "number");
  });

  await check("weather-verify-question", weatherVerifyGet, "http://localhost:3000/api/miner/weather-verify?location=Lisbon&question=Yesterday%27s%20forecast%20called%20for%2012%20mm%20of%20rain%20in%20Lisbon", (b) => {
    assert.strictEqual(typeof b.temp_max_c, "number");
    assert.ok(b.answer.includes("Verification assessment"));
  });

  await check("academic-keywords", academicGet, "http://localhost:3000/api/miner/academic?query=Summarize%20what%20the%20latest%20studies%20say%20about%20coffee%20and%20longevity", (b) => {
    assert.ok(Array.isArray(b.paper_titles) && b.paper_titles.length > 0);
    assert.ok(!/Abstract Book/i.test(b.paper_titles[0]));
  });

  console.log("\nALL 24 MINER ENDPOINT CHECKS PASSED.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
