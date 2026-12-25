import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ethers } from "ethers";

const NODE_URL = process.env.TELEGRAPH_NODE_URL || "https://devnode.telegraphprotocol.com";
const CHAIN_ID = "11155111"; // Ethereum Sepolia (evalpool signing chain ID)

function loadEnvKey(keyName: string): string {
  if (process.env[keyName]) return process.env[keyName]!;
  const envPath = path.resolve(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && m[1] === keyName) {
        return m[2].replace(/^['"]|['"]$/g, "").trim();
      }
    }
  }
  return "";
}

function normalizeEvalText(s: string): string {
  return s.normalize("NFC").replace(/\s+/g, " ").trim();
}

function goJsonEscape(s: string): string {
  return JSON.stringify(s)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

export function computeGoRowHash(row: {
  prompt: string;
  chosen: string;
  rejected: string;
  truth?: string;
}): string {
  const parts = [
    `"prompt":${goJsonEscape(normalizeEvalText(row.prompt))}`,
    `"chosen":${goJsonEscape(normalizeEvalText(row.chosen))}`,
    `"rejected":${goJsonEscape(normalizeEvalText(row.rejected))}`,
  ];
  if (row.truth && normalizeEvalText(row.truth).length > 0) {
    parts.push(`"truth":${goJsonEscape(normalizeEvalText(row.truth))}`);
  }
  const canonical = `{${parts.join(",")}}`;
  return ethers.keccak256(ethers.toUtf8Bytes(canonical)).slice(2);
}

export async function signRowProvenance(wallet: ethers.Wallet, row: any) {
  if (row.label_kind === "truth_source") return row;
  const sourceKind = row.provenance?.source_kind || "synthetic";
  const rowHash = computeGoRowHash(row);
  const sig = await wallet.signMessage(`0x${rowHash}`);
  return {
    ...row,
    provenance: {
      ...(row.provenance || {}),
      source_kind: sourceKind,
      source_signer: wallet.address,
      source_signature: sig,
    },
  };
}

export async function submitEvalFile(intentId: string, filePath: string, dryRun = false) {
  const privKey = loadEnvKey("PRIVATE_KEY") || loadEnvKey("AGENT_PRIVATE_KEY");
  if (!privKey) {
    throw new Error("Missing PRIVATE_KEY or AGENT_PRIVATE_KEY in environment or .env");
  }
  const wallet = new ethers.Wallet(privKey);
  const lines = fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const signedLines: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const obj = JSON.parse(lines[i]);
    if (obj.label_kind !== "truth_source") {
      const prompt = normalizeEvalText(obj.prompt || "");
      const truth = normalizeEvalText(obj.truth || "");
      const chosen = normalizeEvalText(obj.chosen || "");
      const rejected = normalizeEvalText(obj.rejected || "");
      if (prompt.length < 16 || prompt.length > 16000) {
        throw new Error(`Row ${i + 1}: prompt length ${prompt.length} out of bounds [16, 16000]`);
      }
      if (truth.length < 8 || chosen.length < 8 || rejected.length < 8) {
        throw new Error(`Row ${i + 1}: truth/chosen/rejected must be >= 8 chars`);
      }
      if (chosen === rejected || truth === rejected) {
        throw new Error(`Row ${i + 1}: rejected must differ from chosen and truth`);
      }
    }
    const signed = await signRowProvenance(wallet, obj);
    signedLines.push(JSON.stringify(signed));
  }

  const bodyStr = signedLines.join("\n") + "\n";
  const bodyBytes = Buffer.from(bodyStr, "utf8");
  const bodySha256 = crypto.createHash("sha256").update(bodyBytes).digest("hex");
  const nonce = crypto.randomBytes(16).toString("hex");

  const msg = [
    "Telegraph eval-pool submission v1",
    `intent_id: ${intentId}`,
    `body_sha256: ${bodySha256}`,
    `nonce: ${nonce}`,
    `chain_id: ${CHAIN_ID}`,
  ].join("\n");

  const signature = await wallet.signMessage(msg);

  console.log(`Intent:      ${intentId}`);
  console.log(`Submitter:   ${wallet.address}`);
  console.log(`Rows:        ${signedLines.length}`);
  console.log(`Body SHA256: ${bodySha256}`);

  if (dryRun) {
    console.log("DRY RUN OK — signed payload validated locally, not uploaded.");
    return { dryRun: true, rows: signedLines.length, submitter: wallet.address };
  }

  const url = `${NODE_URL}/api/evalpool/submissions?intent_id=${encodeURIComponent(intentId)}&submitter=${encodeURIComponent(wallet.address)}`;
  let res: Response | null = null;
  let lastErr: any = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-ndjson",
          "X-Evalpool-Signature": signature,
          "X-Evalpool-Nonce": nonce,
        },
        body: bodyBytes,
      });
      break;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  if (!res) throw lastErr || new Error("fetch failed after retries");

  const text = await res.text();
  let parsed: any = text;
  try {
    parsed = JSON.parse(text);
  } catch {}
  console.log(`HTTP ${res.status}:`, JSON.stringify(parsed, null, 2));
  if (!res.ok) {
    throw new Error(`Upload failed (${res.status}): ${text}`);
  }
  return parsed;
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];
  if (cmd === "submit") {
    const intentId = args[1];
    const filePath = args[2];
    const dryRun = args.includes("--dry-run");
    if (!intentId || !filePath) {
      console.error("Usage: npx tsx part2/scripts/evalpool.ts submit <INTENT_ID> <FILE.jsonl> [--dry-run]");
      process.exit(1);
    }
    await submitEvalFile(intentId, filePath, dryRun);
  } else if (cmd === "mine") {
    const privKey = loadEnvKey("PRIVATE_KEY") || loadEnvKey("AGENT_PRIVATE_KEY");
    const wallet = new ethers.Wallet(privKey);
    const intentFilter = args[1] ? `&intent_id=${encodeURIComponent(args[1])}` : "";
    const res = await fetch(`${NODE_URL}/api/evalpool/submissions/mine?submitter=${wallet.address}${intentFilter}`);
    console.log(JSON.stringify(await res.json(), null, 2));
  } else {
    console.error("Commands: submit <INTENT_ID> <FILE.jsonl> [--dry-run] | mine [INTENT_ID]");
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("evalpool.ts")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
