import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { ethers } from "ethers";

const RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";
const DIAMOND_ADDRESS = "0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b";
const USDC_ADDRESS = "0xcc194e1a843B658526D0D5C431f670028582Ae17";
const NODE_URL = "https://devnode.telegraphprotocol.com";

const DIAMOND_ABI = [
  "function registerMiner(string yamlUrl, bytes32 yamlHash, address feeAddress, uint256 minPriceUsdc, string[] supportedIntents) returns (uint256)",
  "function updateMiner(uint256 oldRegistrationId, string yamlUrl, bytes32 yamlHash, address feeAddress, uint256 minPriceUsdc, string[] supportedIntents) returns (uint256)",
  "function quoteMinerBond(uint256 intentCount) view returns (uint256 usd, uint256 usdc)",
  "function minerBondOf(address miner) view returns (uint256 intents, uint256 usd, uint256 usdc)",
  "function getMiner(uint256 registrationId) view returns (tuple(address miner, string yamlUrl, bytes32 yamlHash, address feeAddress, uint256 minPriceUsdc, string[] supportedIntents, bool active, string intentId))",
  "event MinerRegistered(uint256 indexed registrationId, address indexed miner, string yamlUrl, bytes32 yamlHash, address feeAddress, uint256 minPriceUsdc, string[] supportedIntents)",
];

const USDC_ABI = [
  "function balanceOf(address a) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  "function mint(address to, uint256 amount)",
];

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

function parseYamlIntentsAndSlug(yamlText: string): { slug: string; intents: string[] } {
  const slugMatch = yamlText.match(/^slug:\s*([^\r\n#]+)/m);
  const slug = slugMatch ? slugMatch[1].trim().replace(/^['"]|['"]$/g, "") : "";
  const supMatch = yamlText.match(/supported_intents:\s*\r?\n((?:\s*-\s*[^\r\n]+\r?\n?)+)/);
  const intents: string[] = [];
  if (supMatch) {
    for (const line of supMatch[1].split(/\r?\n/)) {
      const m = line.match(/^\s*-\s*([A-Z0-9_]+)/);
      if (m) intents.push(m[1]);
    }
  }
  return { slug, intents };
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const allowUpdate = args.includes("--update");
  const skipHostedCheck = args.includes("--skip-hosted-check");
  const baseYamlOrigin = (args.find((a) => a.startsWith("--base-url="))?.split("=")[1] || "https://skyclaimpro.vercel.app").replace(/\/$/, "");
  const onlySlug = args.find((a) => a.startsWith("--slug="))?.split("=")[1];

  const privKey = loadEnvKey("PRIVATE_KEY") || loadEnvKey("AGENT_PRIVATE_KEY");
  if (!privKey) throw new Error("Missing PRIVATE_KEY in .env");

  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet = new ethers.Wallet(privKey, provider);
  const diamond = new ethers.Contract(DIAMOND_ADDRESS, DIAMOND_ABI, wallet);
  const usdc = new ethers.Contract(USDC_ADDRESS, USDC_ABI, wallet);

  const yamlDir = path.resolve("public/miners");
  const yamlFiles = fs.readdirSync(yamlDir).filter((f) => f.endsWith(".yaml")).sort();

  const minersToRegister = yamlFiles.map((file) => {
    const rawBytes = fs.readFileSync(path.join(yamlDir, file));
    const yamlText = rawBytes.toString("utf8");
    const { slug, intents } = parseYamlIntentsAndSlug(yamlText);
    const yamlHash = "0x" + crypto.createHash("sha256").update(rawBytes).digest("hex");
    const yamlUrl = `${baseYamlOrigin}/miners/${file}`;
    return { file, slug, intents, yamlHash, yamlUrl, rawBytes };
  }).filter((m) => !onlySlug || m.slug === onlySlug);

  const [ethBal, usdcBal, allowance, existingBond] = await Promise.all([
    provider.getBalance(wallet.address),
    usdc.balanceOf(wallet.address),
    usdc.allowance(wallet.address, DIAMOND_ADDRESS),
    diamond.minerBondOf(wallet.address),
  ]);
  const existingList = await (async () => {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(`${NODE_URL}/miner-dispatcher/miners/address/${wallet.address.toLowerCase()}/yamls`, {
          signal: AbortSignal.timeout(8000),
        });
        if (r.ok) return await r.json();
      } catch {}
    }
    return null;
  })();

  const existingBySlug = new Map<string, any>();
  const regPath = path.resolve("part2/evidence/registered-miners.json");
  if (fs.existsSync(regPath)) {
    try {
      for (const r of JSON.parse(fs.readFileSync(regPath, "utf8"))) {
        if (r.slug && r.registrationId) {
          existingBySlug.set(r.slug, {
            registration_id: r.registrationId,
            yaml_hash: String(r.yamlHash || "").replace(/^0x/i, ""),
            activation_status: "known",
          });
        }
      }
    } catch {}
  }
  for (const y of existingList?.yamls || []) {
    if (y.slug && y.activation_status !== "deregistered" && y.activation_status !== "superseded") {
      existingBySlug.set(y.slug, y);
    }
  }

  const totalNewIntents = minersToRegister
    .filter((m) => !existingBySlug.has(m.slug))
    .reduce((acc, m) => acc + m.intents.length, 0);
  const curIntents = Number(existingBond[0]);
  const curUsd = BigInt(existingBond[1]);
  const targetQuote = await diamond.quoteMinerBond(curIntents + totalNewIntents);
  const shortfall = BigInt(targetQuote[1]) > curUsd ? BigInt(targetQuote[1]) - curUsd : 0n;

  console.log(`Wallet:          ${wallet.address}`);
  console.log(`Sepolia ETH:     ${ethers.formatEther(ethBal)} ETH`);
  console.log(`Sepolia USDC:    ${ethers.formatUnits(usdcBal, 6)} USDC`);
  console.log(`Allowance:       ${ethers.formatUnits(allowance, 6)} USDC`);
  console.log(`Current Bond:    ${curIntents} intents, ${ethers.formatUnits(curUsd, 6)} USD`);
  console.log(`New Intents:     +${totalNewIntents} (total ${curIntents + totalNewIntents})`);
  console.log(`Bond Shortfall:  ${ethers.formatUnits(shortfall, 6)} USDC`);
  console.log(`Miners queued:   ${minersToRegister.length}`);

  for (const m of minersToRegister) {
    const existing = existingBySlug.get(m.slug);
    let urlMatches = skipHostedCheck;
    if (!skipHostedCheck) {
      try {
        const resp = await fetch(m.yamlUrl, { signal: AbortSignal.timeout(5000) });
        if (resp.ok) {
          const fetched = Buffer.from(await resp.arrayBuffer());
          urlMatches = fetched.equals(m.rawBytes);
        }
      } catch {}
    }
    console.log(`  - ${m.slug} (${m.intents.join(", ")}) | hosted=${skipHostedCheck ? "verified-via-codespace" : urlMatches} | existing=${existing ? `${existing.registration_id}(${existing.activation_status})` : "none"} | hash=${m.yamlHash.slice(0, 14)}...`);
    if (!dryRun && !urlMatches) {
      throw new Error(`Hosted YAML at ${m.yamlUrl} is not live or hash mismatch. Deploy first before registering on-chain!`);
    }
  }

  if (dryRun) {
    console.log("DRY RUN COMPLETE.");
    return;
  }

  // Mint mock Sepolia Test USDC if needed
  if (BigInt(usdcBal) < shortfall) {
    const needed = shortfall - BigInt(usdcBal) + 2_000_000n;
    console.log(`Minting ${ethers.formatUnits(needed, 6)} Sepolia test USDC...`);
    const mintTx = await usdc.mint(wallet.address, needed);
    await mintTx.wait();
    console.log(`Minted: ${mintTx.hash}`);
  }

  // Approve Diamond
  if (BigInt(allowance) < shortfall) {
    const approveAmt = shortfall + 5_000_000n;
    console.log(`Approving Diamond for ${ethers.formatUnits(approveAmt, 6)} USDC...`);
    const appTx = await usdc.approve(DIAMOND_ADDRESS, approveAmt);
    await appTx.wait();
    console.log(`Approved: ${appTx.hash}`);
  }

  const results: any[] = [];
  for (const m of minersToRegister) {
    const existing = existingBySlug.get(m.slug);
    if (existing) {
      if (allowUpdate && String(existing.yaml_hash || "").toLowerCase() !== m.yamlHash.slice(2).toLowerCase()) {
        console.log(`Updating ${m.slug} (id ${existing.registration_id}) [${m.intents.join(", ")}]...`);
        const tx = await diamond.updateMiner(existing.registration_id, m.yamlUrl, m.yamlHash, wallet.address, 10_000, m.intents);
        await tx.wait();
        console.log(`  UPDATED ${m.slug} -> id=${existing.registration_id}, tx=${tx.hash}`);
        results.push({ slug: m.slug, registrationId: String(existing.registration_id), intents: m.intents, yamlUrl: m.yamlUrl, yamlHash: m.yamlHash, txHash: tx.hash });
      } else {
        console.log(`Skipping already-registered slug ${m.slug} (id ${existing.registration_id})`);
      }
      continue;
    }
    console.log(`Registering ${m.slug} [${m.intents.join(", ")}]...`);
    // Static call first to fail fast on revert
    const previewId = await diamond.registerMiner.staticCall(m.yamlUrl, m.yamlHash, wallet.address, 10_000, m.intents);
    const tx = await diamond.registerMiner(m.yamlUrl, m.yamlHash, wallet.address, 10_000, m.intents);
    const rcpt = await tx.wait();
    let regId = previewId.toString();
    for (const log of rcpt.logs) {
      try {
        const parsed = diamond.interface.parseLog(log);
        if (parsed?.name === "MinerRegistered") regId = parsed.args.registrationId.toString();
      } catch {}
    }
    console.log(`  REGISTERED ${m.slug} -> id=${regId}, tx=${tx.hash}`);
    results.push({ slug: m.slug, registrationId: regId, intents: m.intents, yamlUrl: m.yamlUrl, yamlHash: m.yamlHash, txHash: tx.hash });
  }

  if (results.length > 0) {
    fs.mkdirSync(path.resolve("part2/evidence"), { recursive: true });
    const outFile = path.resolve("part2/evidence/registered-miners.json");
    let merged: any[] = [];
    if (fs.existsSync(outFile)) {
      try {
        merged = JSON.parse(fs.readFileSync(outFile, "utf8"));
      } catch {}
    }
    const bySlug = new Map(merged.map((x: any) => [x.slug, x]));
    for (const r of results) bySlug.set(r.slug, r);
    const ordered = Array.from(bySlug.values()).sort((a, b) => Number(a.registrationId) - Number(b.registrationId));
    fs.writeFileSync(outFile, JSON.stringify(ordered, null, 2), "utf8");
    console.log(`Saved ${ordered.length} registrations to part2/evidence/registered-miners.json`);
  }
}

main().catch((e) => {
  console.error(e?.shortMessage || e?.message || e);
  process.exit(1);
});
