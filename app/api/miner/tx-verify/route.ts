import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const RPCS: Record<string, { url: string; symbol: string }> = {
  ethereum: { url: "https://ethereum-rpc.publicnode.com", symbol: "ETH" },
  eth: { url: "https://ethereum-rpc.publicnode.com", symbol: "ETH" },
  mainnet: { url: "https://ethereum-rpc.publicnode.com", symbol: "ETH" },
  base: { url: "https://base-rpc.publicnode.com", symbol: "ETH" },
  arbitrum: { url: "https://arbitrum-one-rpc.publicnode.com", symbol: "ETH" },
  arb: { url: "https://arbitrum-one-rpc.publicnode.com", symbol: "ETH" },
  optimism: { url: "https://optimism-rpc.publicnode.com", symbol: "ETH" },
  op: { url: "https://optimism-rpc.publicnode.com", symbol: "ETH" },
  polygon: { url: "https://polygon-bor-rpc.publicnode.com", symbol: "POL" },
  matic: { url: "https://polygon-bor-rpc.publicnode.com", symbol: "POL" },
  bsc: { url: "https://bsc-rpc.publicnode.com", symbol: "BNB" },
  avalanche: { url: "https://avalanche-c-chain-rpc.publicnode.com", symbol: "AVAX" },
};

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

function hexToBigInt(h?: string | null): bigint {
  if (!h || h === "0x") return BigInt(0);
  return BigInt(h);
}

function formatUnits(val: bigint, decimals = 18): string {
  const neg = val < BigInt(0);
  const abs = neg ? -val : val;
  const base = BigInt(10) ** BigInt(decimals);
  const whole = abs / base;
  const frac = (abs % base).toString().padStart(decimals, "0").slice(0, 8).replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole}${frac ? "." + frac : ""}`;
}

async function rpcCall(url: string, method: string, params: any[]) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(5500),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || "RPC error");
  return j.result;
}

function parseTxHash(raw: string): string | null {
  const m = raw.match(/0x[a-fA-F0-9]{64}/);
  return m ? m[0].toLowerCase() : null;
}

function parseChain(raw: string): string | null {
  const low = raw.toLowerCase();
  for (const k of Object.keys(RPCS)) {
    if (new RegExp(`\\b${k}\\b`).test(low)) {
      if (k === "eth" || k === "mainnet") return "ethereum";
      if (k === "arb") return "arbitrum";
      if (k === "op") return "optimism";
      if (k === "matic") return "polygon";
      return k;
    }
  }
  return null;
}

const PROBE_ORDER = ["ethereum", "base", "arbitrum", "optimism", "polygon", "bsc", "avalanche"];

async function findTxOnChain(txHash: string, preferredChain: string | null) {
  if (preferredChain) {
    const cfg = RPCS[preferredChain] || RPCS.ethereum;
    const tx = await rpcCall(cfg.url, "eth_getTransactionByHash", [txHash]).catch(() => null);
    if (tx) return { chain: preferredChain, cfg, tx };
  }
  // Probe all major EVM chains in parallel if preferred chain wasn't specified or missed
  const candidates = await Promise.all(
    PROBE_ORDER.filter((c) => c !== preferredChain).map(async (c) => {
      const cfg = RPCS[c];
      try {
        const tx = await rpcCall(cfg.url, "eth_getTransactionByHash", [txHash]);
        return tx ? { chain: c, cfg, tx } : null;
      } catch {
        return null;
      }
    })
  );
  return candidates.find(Boolean) || null;
}

async function handle(txHash: string, preferredChain: string | null) {
  const hit = await findTxOnChain(txHash, preferredChain);
  if (!hit) {
    return NextResponse.json({ error: `Transaction not found across supported EVM chains: ${txHash}`, status: "not_found", verified: false }, { status: 404 });
  }
  const { chain, cfg, tx } = hit;
  const [receipt, latestHex] = await Promise.all([
    rpcCall(cfg.url, "eth_getTransactionReceipt", [txHash]),
    rpcCall(cfg.url, "eth_blockNumber", []),
  ]);

  const latestBlock = Number(hexToBigInt(latestHex));
  const blockNum = receipt?.blockNumber ? Number(hexToBigInt(receipt.blockNumber)) : null;
  const confirmations = blockNum !== null ? Math.max(0, latestBlock - blockNum + 1) : 0;
  const status = !receipt ? "pending" : receipt.status === "0x1" ? "confirmed" : "reverted";

  const gasUsed = receipt?.gasUsed ? hexToBigInt(receipt.gasUsed) : BigInt(0);
  const effectiveGasPrice = receipt?.effectiveGasPrice ? hexToBigInt(receipt.effectiveGasPrice) : hexToBigInt(tx.gasPrice);
  const feeWei = gasUsed * effectiveGasPrice;

  // Fetch block baseFeePerGas for EIP-1559 burned fee calculation
  let feeBurned: string | null = null;
  let timestamp: string | null = null;
  if (receipt?.blockNumber) {
    try {
      const blk = await rpcCall(cfg.url, "eth_getBlockByNumber", [receipt.blockNumber, false]);
      if (blk?.baseFeePerGas) {
        feeBurned = `${formatUnits(gasUsed * hexToBigInt(blk.baseFeePerGas), 18)} ${cfg.symbol}`;
      }
      if (blk?.timestamp) timestamp = new Date(Number(hexToBigInt(blk.timestamp)) * 1000).toISOString();
    } catch {}
  }

  const nativeValue = formatUnits(hexToBigInt(tx.value), 18);
  const erc20Transfers = (receipt?.logs || [])
    .filter((l: any) => l.topics?.[0]?.toLowerCase() === TRANSFER_TOPIC && l.topics.length >= 3)
    .slice(0, 10)
    .map((l: any) => ({
      token: l.address,
      from: "0x" + l.topics[1].slice(26),
      to: "0x" + l.topics[2].slice(26),
      raw_amount: hexToBigInt(l.data).toString(),
    }));

  const answer = `${chain} tx ${txHash.slice(0, 10)}...: ${status}, block=${blockNum ?? "pending"}, confirmations=${confirmations}, value=${nativeValue} ${cfg.symbol}, fee=${formatUnits(feeWei, 18)} ${cfg.symbol}${erc20Transfers.length ? `, erc20_transfers=${erc20Transfers.length}` : ""}.`;

  return NextResponse.json({
    verified: status === "confirmed",
    status,
    verdict: status,
    chain,
    tx_hash: txHash,
    from: tx.from,
    to: tx.to,
    block: blockNum,
    block_hash: receipt?.blockHash || null,
    confirmations,
    amount: nativeValue,
    currency: cfg.symbol,
    gas_used: gasUsed.toString(),
    fee_native: `${formatUnits(feeWei, 18)} ${cfg.symbol}`,
    fee_burned: feeBurned,
    erc20_transfers: erc20Transfers,
    timestamp,
    answer,
    reason: answer,
    confidence: 0.99,
    as_of: new Date().toISOString(),
    source: cfg.url,
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = [sp.get("tx_hash"), sp.get("hash"), sp.get("tx"), sp.get("reference"), sp.get("transaction"), sp.get("query"), sp.get("question"), sp.get("prompt")].filter(Boolean).join(" ");
  const txHash = parseTxHash(raw);
  if (!txHash) return NextResponse.json({ error: "Missing valid 0x 64-hex transaction hash (tx_hash)." }, { status: 400 });
  const chain = parseChain(sp.get("chain") || raw);
  try {
    return await handle(txHash, chain);
  } catch (err: any) {
    console.error("[app/api/miner/tx-verify/route.ts] RPC failed:", err?.message || err);
    return NextResponse.json({ error: "Transaction verification RPC failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = [body?.tx_hash, body?.hash, body?.tx, body?.reference, body?.transaction, body?.query, body?.question, body?.prompt].filter(Boolean).join(" ");
  const txHash = parseTxHash(raw);
  if (!txHash) return NextResponse.json({ error: "Missing valid 0x 64-hex transaction hash (tx_hash)." }, { status: 400 });
  const chain = parseChain(String(body?.chain || raw));
  try {
    return await handle(txHash, chain);
  } catch (err: any) {
    console.error("[app/api/miner/tx-verify/route.ts] RPC failed:", err?.message || err);
    return NextResponse.json({ error: "Transaction verification RPC failed" }, { status: 502 });
  }
}
