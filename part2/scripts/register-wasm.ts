import fs from "node:fs";
import path from "node:path";
import { ethers } from "ethers";

const RPC_URL = "https://ethereum-sepolia-rpc.publicnode.com";
const DIAMOND_ADDRESS = "0x72a70e949362670Bf8bceAd24eFC5b8f950aa08b";
const USDC_ADDRESS = "0xcc194e1a843B658526D0D5C431f670028582Ae17";

const DIAMOND_ABI = [
  "function registerWasm(bytes32 wasmHash, string wasmUrl, string intent, address feeAddress, string wasmRunnableUrl) returns (uint256)",
  "function entityBonds() view returns (uint64 adapterUsd, uint64 contributorUsd)",
  "event IntentRegistered(uint256 indexed registrationId, address indexed registrant, uint8 entityType, bytes32 intentId, string contentUrl, bytes32 contentHash)",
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

async function main() {
  const args = process.argv.slice(2);
  const arg = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.split("=").slice(1).join("=") || "";
  const intent = arg("intent");
  const pkgPath = arg("package-file");
  const wasmUrl = arg("wasm-url");
  const runnableUrl = arg("runnable-url");
  const dryRun = args.includes("--dry-run");

  if (!intent || !wasmUrl || !runnableUrl || (!pkgPath && !arg("wasm-hash"))) {
    console.error("Usage: npx tsx part2/scripts/register-wasm.ts --intent=<FAMILY> --wasm-url=<HTTPS_OR_IPFS> --runnable-url=<HTTPS_ENDPOINT> (--package-file=<LOCAL.safetensors> | --wasm-hash=0x...) [--dry-run]");
    process.exit(1);
  }

  const wasmHash = arg("wasm-hash") || ethers.keccak256(fs.readFileSync(path.resolve(pkgPath)));
  const privKey = loadEnvKey("PRIVATE_KEY") || loadEnvKey("AGENT_PRIVATE_KEY");
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const wallet = new ethers.Wallet(privKey, provider);
  const diamond = new ethers.Contract(DIAMOND_ADDRESS, DIAMOND_ABI, wallet);
  const usdc = new ethers.Contract(USDC_ADDRESS, USDC_ABI, wallet);

  const [[adapterUsd], usdcBal, allowance] = await Promise.all([
    diamond.entityBonds().catch(() => [0n, 0n]),
    usdc.balanceOf(wallet.address),
    usdc.allowance(wallet.address, DIAMOND_ADDRESS),
  ]);

  console.log({ wallet: wallet.address, intent, wasmHash, wasmUrl, runnableUrl, adapterUsd: ethers.formatUnits(adapterUsd, 6) });
  if (dryRun) return;

  if (BigInt(adapterUsd) > 0n) {
    if (BigInt(usdcBal) < BigInt(adapterUsd)) {
      const mintTx = await usdc.mint(wallet.address, BigInt(adapterUsd) - BigInt(usdcBal) + 1_000_000n);
      await mintTx.wait();
    }
    if (BigInt(allowance) < BigInt(adapterUsd)) {
      const appTx = await usdc.approve(DIAMOND_ADDRESS, BigInt(adapterUsd) + 2_000_000n);
      await appTx.wait();
    }
  }

  const regId = await diamond.registerWasm.staticCall(wasmHash, wasmUrl, intent, wallet.address, runnableUrl);
  const tx = await diamond.registerWasm(wasmHash, wasmUrl, intent, wallet.address, runnableUrl);
  await tx.wait();
  console.log(`REGISTERED ADAPTER ${intent} -> id=${regId}, tx=${tx.hash}`);
}

main().catch((e) => {
  console.error(e?.shortMessage || e?.message || e);
  process.exit(1);
});
