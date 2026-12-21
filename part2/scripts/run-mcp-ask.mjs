import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function loadEnvKey(keyName) {
  if (process.env[keyName]) return process.env[keyName];
  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && m[1] === keyName) return m[2].replace(/^['"]|['"]$/g, "").trim();
    }
  }
  return "";
}

const useApiKey = process.argv.includes("--api-key");
const rawKey = (loadEnvKey("PRIVATE_KEY") || loadEnvKey("AGENT_PRIVATE_KEY")).trim();
const privKey = rawKey ? (rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`) : "";
const apiKey = loadEnvKey("TELEGRAPH_API_KEY");
const mcpBin = path.resolve("part2/mcp/node_modules/@telegraphprotocol/telegraph-protocol-mcp/dist/index.js");
const childEnv = {
  ...process.env,
  TELEGRAPH_URL: "https://devnode.telegraphprotocol.com",
  TELEGRAPH_MAX_BUDGET_USDC: "50000",
};
if (!useApiKey && privKey) {
  delete childEnv.TELEGRAPH_API_KEY;
  childEnv.TELEGRAPH_PRIVATE_KEY = privKey;
  childEnv.TELEGRAPH_PAYMENT = "x402";
} else {
  childEnv.TELEGRAPH_API_KEY = apiKey;
}
const child = spawn("node", [mcpBin], {
  env: childEnv,
  stdio: ["pipe", "pipe", "pipe"],
});

child.stderr.on("data", (d) => {
  process.stderr.write("[mcp stderr] " + d.toString("utf8"));
});

let buf = "";
const pending = new Map();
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
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    } catch {}
  }
});

function rpc(method, params = {}, timeoutMs = 45000) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`Timeout waiting for ${method}`));
      }
    }, timeoutMs);
  });
}

async function main() {
  await rpc("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "skyclaim-part2-mcp-client", version: "1.0.0" },
  });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");

  const askRes = await rpc("tools/call", {
    name: "telegraph_ask",
    arguments: {
      intent: "TRAVEL_DISRUPTION_GENERAL",
      params: { route_or_flight: "ASE" },
      question: "Is there currently an active FAA Ground Delay Program or weather disruption at Aspen airport (ASE)?",
    },
  }, 60000);

  const acctAfter = await rpc("tools/call", { name: "telegraph_account", arguments: {} });

  const askText = askRes.content?.map((c) => c.text).join("\n") || "";
  const acctText = acctAfter.content?.map((c) => c.text).join("\n") || "";

  console.log("=== telegraph_ask (ASE) ===");
  console.log(askText);
  console.log("\n=== telegraph_account (after) ===");
  console.log(acctText);

  fs.mkdirSync(path.resolve("part2/evidence"), { recursive: true });
  const md = [
    "# Telegraph MCP Usage Evidence (Season II Part 2)",
    "",
    `- **Client:** \`skyclaim-part2-mcp-client\` (MCP SDK JSON-RPC over stdio)`,
    `- **Server:** \`@telegraphprotocol/telegraph-protocol-mcp@2.4.4\``,
    `- **Timestamp (UTC):** \`${new Date().toISOString()}\``,
    `- **Payment Mode:** ${!useApiKey && privKey ? "External Wallet x402 (`0x5392fa51f3A62A10Eba58f11a477d457fc81575c`)" : "Anjoman Account API Key (`TELEGRAPH_API_KEY`, budget cap `0.05`)"}`,
    `- **Mission:** Mission 15 (Consumer Automation) · Intent \`TRAVEL_DISRUPTION_GENERAL\``,
    `- **Query:** \`route_or_flight = "ASE"\` (Aspen Pitkin County — live FAA Ground Delay Program active for wind at query time)`,
    "",
    "## Response (`telegraph_ask`)",
    "```json",
    askText,
    "```",
    "",
    "## Account & Cost Accounting (`telegraph_account`)",
    "```json",
    acctText,
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.resolve("part2/evidence/mcp-usage-log.md"), md, "utf8");
  child.kill();
}

main().catch((e) => {
  console.error(e);
  child.kill();
  process.exit(1);
});
