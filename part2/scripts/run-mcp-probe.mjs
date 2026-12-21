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
if (!privKey && !apiKey) {
  console.error("Missing PRIVATE_KEY/AGENT_PRIVATE_KEY or TELEGRAPH_API_KEY");
  process.exit(1);
}

const mcpBin = path.resolve("part2/mcp/node_modules/@telegraphprotocol/telegraph-protocol-mcp/dist/index.js");
const childEnv = { ...process.env, TELEGRAPH_URL: "https://devnode.telegraphprotocol.com" };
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

child.stderr.on("data", (d) => {
  // Suppress raw stderr noise unless debugging
});

function rpc(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`Timeout waiting for ${method}`));
      }
    }, 30000);
  });
}

async function main() {
  const init = await rpc("initialize", {
    protocolVersion: "2024-11-05",
    capabilities: {},
    clientInfo: { name: "skyclaim-part2-probe", version: "1.0.0" },
  });
  child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  console.log("MCP Server:", JSON.stringify(init.serverInfo));

  const tools = await rpc("tools/list");
  console.log("Tools:", tools.tools.map((t) => t.name).join(", "));

  const acct = await rpc("tools/call", { name: "telegraph_account", arguments: {} });
  console.log("\n=== telegraph_account ===");
  console.log(acct.content?.map((c) => c.text).join("\n"));

  const intentInfo = await rpc("tools/call", {
    name: "telegraph_intent",
    arguments: { intent: "TRAVEL_DISRUPTION_GENERAL" },
  });
  console.log("\n=== telegraph_intent (TRAVEL_DISRUPTION_GENERAL) ===");
  console.log(intentInfo.content?.map((c) => c.text).join("\n")?.slice(0, 1500));

  const ranking = await rpc("tools/call", {
    name: "telegraph_ranking",
    arguments: { intent: "TRAVEL_DISRUPTION_GENERAL" },
  });
  console.log("\n=== telegraph_ranking (TRAVEL_DISRUPTION_GENERAL) ===");
  console.log(ranking.content?.map((c) => c.text).join("\n")?.slice(0, 1500));

  child.kill();
}

main().catch((e) => {
  console.error(e);
  child.kill();
  process.exit(1);
});
