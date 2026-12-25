import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ethers } from "ethers";

const NODE_URL = "https://devnode.telegraphprotocol.com";
const CHAIN_ID = "11155111";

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

function normalizeEvalText(s: string): string {
  return s.normalize("NFC").replace(/\s+/g, " ").trim();
}

function goJsonEscape(s: string): string {
  return JSON.stringify(s).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

function rowHashHex(row: { prompt: string; chosen: string; rejected: string; truth?: string }) {
  const parts = [
    `"prompt":${goJsonEscape(normalizeEvalText(row.prompt))}`,
    `"chosen":${goJsonEscape(normalizeEvalText(row.chosen))}`,
    `"rejected":${goJsonEscape(normalizeEvalText(row.rejected))}`,
  ];
  if (row.truth && normalizeEvalText(row.truth).length > 0) {
    parts.push(`"truth":${goJsonEscape(normalizeEvalText(row.truth))}`);
  }
  return ethers.keccak256(ethers.toUtf8Bytes(`{${parts.join(",")}}`)).slice(2);
}

async function main() {
  const wallet = new ethers.Wallet(loadEnvKey("PRIVATE_KEY"));
  const intent = "DNS_RECORD_LOOKUP_GENERAL";
  const baseRows = [
    {
      label: "with-0x-utf8",
      prompt: "Resolve the IPv4 A record for cloudflare.com via DNS over HTTPS.",
      truth: "cloudflare.com resolves to active Anycast IPv4 addresses such as 104.16.132.229 and 104.16.133.229 via authoritative Cloudflare nameservers.",
      chosen: JSON.stringify({ domain: "cloudflare.com", record_type: "A", values: ["104.16.132.229", "104.16.133.229"], dns_status: 0 }),
      rejected: JSON.stringify({ domain: "cloudflare.com", record_type: "A", values: ["127.0.0.1"], dns_status: 3 }),
      signMode: "0x-string",
    },
    {
      label: "no-0x-utf8",
      prompt: "Look up the MX mail exchange records for github.com using public DNS.",
      truth: "github.com uses Google Workspace MX records including aspmx.l.google.com, alt1.aspmx.l.google.com, and alt2.aspmx.l.google.com.",
      chosen: JSON.stringify({ domain: "github.com", record_type: "MX", values: ["1 aspmx.l.google.com.", "5 alt1.aspmx.l.google.com."], dns_status: 0 }),
      rejected: JSON.stringify({ domain: "github.com", record_type: "MX", values: ["10 mail.invalid-localhost.test."], dns_status: 3 }),
      signMode: "bare-string",
    },
    {
      label: "raw-32-bytes",
      prompt: "Query the authoritative NS nameserver records for stripe.com via DNS.",
      truth: "stripe.com delegates authoritative DNS resolution to AWS Route 53 nameserver records.",
      chosen: JSON.stringify({ domain: "stripe.com", record_type: "NS", values: ["ns-1037.awsdns-01.org.", "ns-1607.awsdns-08.co.uk."], dns_status: 0 }),
      rejected: JSON.stringify({ domain: "stripe.com", record_type: "NS", values: ["ns1.localhost.localdomain."], dns_status: 3 }),
      signMode: "raw-bytes",
    },
  ];

  const lines: string[] = [];
  for (const r of baseRows) {
    const h = rowHashHex(r);
    let sig = "";
    if (r.signMode === "0x-string") sig = await wallet.signMessage(`0x${h}`);
    else if (r.signMode === "bare-string") sig = await wallet.signMessage(h);
    else sig = await wallet.signMessage(ethers.getBytes(`0x${h}`));
    console.log(r.label, "row_hash:", h);
    lines.push(JSON.stringify({
      prompt: r.prompt,
      truth: r.truth,
      chosen: r.chosen,
      rejected: r.rejected,
      label_kind: "preference_pair",
      provenance: {
        source_kind: "synthetic",
        source_url: `https://dns.google/resolve?name=github.com&type=A`,
        source_signer: wallet.address,
        source_signature: sig,
      },
    }));
  }

  const bodyBytes = Buffer.from(lines.join("\n") + "\n", "utf8");
  const bodySha256 = crypto.createHash("sha256").update(bodyBytes).digest("hex");
  const nonce = crypto.randomBytes(16).toString("hex");
  const msg = ["Telegraph eval-pool submission v1", `intent_id: ${intent}`, `body_sha256: ${bodySha256}`, `nonce: ${nonce}`, `chain_id: ${CHAIN_ID}`].join("\n");
  const headerSig = await wallet.signMessage(msg);
  const up = await fetch(`${NODE_URL}/api/evalpool/submissions?intent_id=${intent}&submitter=${wallet.address}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-ndjson", "X-Evalpool-Signature": headerSig, "X-Evalpool-Nonce": nonce },
    body: bodyBytes,
  });
  console.log("UPLOAD:", up.status, await up.text());
  const mine = await fetch(`${NODE_URL}/api/evalpool/submissions/mine?submitter=${wallet.address}&intent_id=${intent}`).then((r) => r.json());
  console.log("MINE:", JSON.stringify(mine, null, 2));
}

main().catch(console.error);
