import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const NODE_URL = "https://devnode.telegraphprotocol.com";

function loadEnvKey(keyName: string): string {
  if (process.env[keyName]) return process.env[keyName]!;
  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && m[1] === keyName) return m[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
  return "";
}

async function runMcpCalls(calls: Array<{ name: string; args: any }>, useApiKey = false) {
  const rawKey = (loadEnvKey("PRIVATE_KEY") || loadEnvKey("AGENT_PRIVATE_KEY")).trim();
  const privKey = rawKey ? (rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`) : "";
  const apiKey = loadEnvKey("TELEGRAPH_API_KEY");
  const mcpBin = path.resolve("part2/mcp/node_modules/@telegraphprotocol/telegraph-protocol-mcp/dist/index.js");
  const childEnv: Record<string, string | undefined> = {
    ...process.env,
    TELEGRAPH_URL: NODE_URL,
    TELEGRAPH_MAX_BUDGET_USDC: "150000",
  };
  if (!useApiKey && privKey) {
    delete childEnv.TELEGRAPH_API_KEY;
    childEnv.TELEGRAPH_PRIVATE_KEY = privKey;
    childEnv.TELEGRAPH_PAYMENT = "x402";
  } else if (apiKey) {
    childEnv.TELEGRAPH_API_KEY = apiKey;
  }
  const child = spawn("node", [mcpBin], {
    env: childEnv as NodeJS.ProcessEnv,
    stdio: ["pipe", "pipe", "pipe"],
  });

  let buf = "";
  const pending = new Map<number, { resolve: (v: any) => void; reject: (e: any) => void }>();
  let nextId = 1;

  child.stdout.on("data", (chunk) => {
    buf += chunk.toString("utf8");
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() || "";
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const msg = JSON.parse(line);
        if (msg.id && pending.has(msg.id)) {
          const { resolve, reject } = pending.get(msg.id)!;
          pending.delete(msg.id);
          if (msg.error) reject(new Error(JSON.stringify(msg.error)));
          else resolve(msg.result);
        }
      } catch {}
    }
  });

  const rpc = (method: string, params: any = {}, timeoutMs = 45000) => {
    const id = nextId++;
    return new Promise<any>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
      setTimeout(() => {
        if (pending.has(id)) {
          pending.delete(id);
          reject(new Error(`Timeout waiting for ${method}`));
        }
      }, timeoutMs);
    });
  };

  await rpc("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "skyclaim-part2-mcp-verifier", version: "1.0.0" },
  });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

  const out: Array<{ name: string; args: any; resultText: string }> = [];
  for (const c of calls) {
    try {
      const res = await rpc("tools/call", { name: c.name, arguments: c.args }, 105000);
      const txt = res?.content?.map((x: any) => x.text).join("\n") || JSON.stringify(res);
      out.push({ name: c.name, args: c.args, resultText: txt });
    } catch (err: any) {
      out.push({ name: c.name, args: c.args, resultText: `ERROR: ${err?.message || err}` });
    }
  }
  child.kill();
  return out;
}

async function main() {
  const regPath = path.resolve("part2/evidence/registered-miners.json");
  const miners: Array<{ slug: string; registrationId: string; intents: string[] }> = JSON.parse(
    fs.readFileSync(regPath, "utf8")
  );

  const statuses: any[] = [];
  for (const m of miners) {
    const minInfo = await fetch(`${NODE_URL}/api/miners/${m.registrationId}`)
      .then((r) => r.json())
      .catch(() => null);
    const miner = minInfo?.miner || minInfo;
    const st = miner?.activation_status || miner?.status || "unknown";
    const disqualified = miner?.disqualified_intents || [];
    const validation = miner?.validation || [];
    statuses.push({ ...m, activation_status: st, disqualified, validation });
    const summary = Array.isArray(validation)
      ? validation.map((v: any) => `${v.intent_id}:${v.state}${v.position != null ? "#" + v.position : ""}`).join(", ")
      : "";
    console.log(`id=${m.registrationId} | ${m.slug.padEnd(29)} | status=${st} | ${summary}`);
  }

  fs.writeFileSync(path.resolve("part2/evidence/miner-statuses.json"), JSON.stringify(statuses, null, 2), "utf8");

  const activeSet = new Set(statuses.filter((s) => s.activation_status === "active").map((s) => s.slug));
  const candidates = [
    { slug: "skyclaim-air-storm-v1", intent: "AIR_QUALITY_INDEX_GENERAL", params: { location: "London" }, question: "Check US AQI and PM2.5 in London" },
    { slug: "skyclaim-archive-wx-v1", intent: "WEATHER_FORECAST_VERIFY_GENERAL", params: { location: "London", date: "2025-11-01" }, question: "Verify observed weather in London on 2025-11-01" },
    { slug: "skyclaim-clinical-trials-v1", intent: "RESEARCH_QUERY_GENERAL", params: { question: "CRISPR" }, question: "Find clinical trials for CRISPR" },
    { slug: "skyclaim-cve-nvd-osv-v1", intent: "VULNERABILITY_TRIAGE_GENERAL", params: { cve_id: "CVE-2024-3094" }, question: "Triage vulnerability CVE-2024-3094" },
    { slug: "skyclaim-defillama-crypto-v1", intent: "CRYPTO_PRICE_USD", params: { symbol: "ETH" }, question: "What is the current USD price of ETH?" },
    { slug: "skyclaim-dns-ip-v1", intent: "DNS_RECORD_LOOKUP_GENERAL", params: { name: "github.com", record_type: "A" }, question: "Resolve A records for github.com" },
    { slug: "skyclaim-espn-sports-v1", intent: "SPORTS_SCORE_GENERAL", params: { game: "Lakers" }, question: "Check latest Lakers NBA scoreboard" },
    { slug: "skyclaim-evm-gas-tx-v1", intent: "GAS_PRICE_GENERAL", params: { chain: "ethereum" }, question: "Check current Ethereum gas fee in gwei" },
    { slug: "skyclaim-faa-metar-v1", intent: "TRAVEL_DISRUPTION_GENERAL", params: { route_or_flight: "ASE" }, question: "Check FAA delay status at Aspen (ASE)" },
    { slug: "skyclaim-frankfurter-fx-v1", intent: "CURRENCY_EXCHANGE_CONVERT", params: { from_currency: "USD", to_currency: "EUR", amount: 100 }, question: "Convert 100 USD to EUR" },
    { slug: "skyclaim-gleif-corp-v1", intent: "CORPORATE_REGISTRY_LOOKUP_GENERAL", params: { company: "Apple Inc.", jurisdiction: "US" }, question: "Look up LEI and active status of Apple Inc." },
    { slug: "skyclaim-onchain-rpc-v1", intent: "WALLET_BALANCE_CHECK_GENERAL", params: { address: "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", chain: "ethereum" }, question: "Check ETH balance of vitalik.eth" },
    { slug: "skyclaim-scholar-epmc-v1", intent: "ACADEMIC_SEARCH_GENERAL", params: { query: "CRISPR" }, question: "Search scholarly papers on CRISPR" },
    { slug: "skyclaim-tls-cert-v1", intent: "SSL_VERIFICATION_CERT", params: { host: "github.com" }, question: "Inspect TLS certificate validity for github.com" },
    { slug: "skyclaim-url-phish-v1", intent: "URL_SCAN_VERDICT", params: { url: "https://github.com" }, question: "Check whether https://github.com is safe" },
    { slug: "skyclaim-worldbank-macro-v1", intent: "MACRO_ECONOMIC_INDICATOR_GENERAL", params: { country: "USA", indicator: "unemployment rate" }, question: "Latest US unemployment rate percent" },
  ].filter((c) => activeSet.has(c.slug));

  const calls: Array<{ name: string; args: any }> = [];
  if (candidates.length > 0) {
    for (const c of candidates) {
      const m = miners.find((x) => x.slug === c.slug)!;
      calls.push({
        name: "telegraph_ask_miner",
        args: { miner: c.slug, intent: c.intent, params: c.params, question: c.question },
      });
    }
  } else {
    console.log("\nMiners still pending activation — running network-wide mission MCP asks for evidence...");
    calls.push(
      { name: "telegraph_ask", args: { intent: "CRYPTO_PRICE_USD", params: { symbol: "ETH" }, question: "Current USD price of Ethereum (ETH)" } },
      { name: "telegraph_ask", args: { intent: "DNS_RECORD_LOOKUP_GENERAL", params: { name: "github.com", record_type: "A" }, question: "A record of github.com" } },
      { name: "telegraph_ask", args: { intent: "CVE_LOOKUP_CVSS", params: { cve_id: "CVE-2024-3094" }, question: "CVSS v3 base score of CVE-2024-3094" } },
    );
  }
  calls.push({ name: "telegraph_account", args: {} });

  const useApiKey = process.argv.includes("--api-key");
  const results = await runMcpCalls(calls, useApiKey);
  const modeLabel = useApiKey ? "Anjoman API Key (escrow)" : "External Wallet x402 (0x5392fa51f3A62A10Eba58f11a477d457fc81575c)";
  const section = [
    "",
    `## Batch Verification (${new Date().toISOString()}) · ${modeLabel}`,
    ...results.map((r) => [
      `### ${r.name} — ${r.args.intent || "account"}`,
      "```json",
      r.resultText.slice(0, 2200),
      "```",
    ].join("\n")),
  ].join("\n");
  fs.appendFileSync(path.resolve("part2/evidence/mcp-usage-log.md"), section + "\n", "utf8");
  console.log(`\nAppended ${results.length} MCP call logs to part2/evidence/mcp-usage-log.md`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
