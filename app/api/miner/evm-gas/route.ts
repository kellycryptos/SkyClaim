import { NextRequest, NextResponse } from "next/server";
import { evmRpcCallWithFallback, resolveChainRpc } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

function hexToGwei(hex: string): number {
  const wei = BigInt(hex);
  const gwei = Number(wei) / 1e9;
  if (gwei > 0 && gwei < 0.001) return Number(gwei.toFixed(9));
  return Number(gwei.toFixed(6));
}

const LLAMA_COINGECKO_BY_SYMBOL: Record<string, string> = {
  ETH: "coingecko:ethereum",
  POL: "coingecko:polygon-ecosystem-token",
  BNB: "coingecko:binancecoin",
  AVAX: "coingecko:avalanche-2",
};

async function fetchNativeUsdPrice(symbol: string): Promise<number | null> {
  const key = LLAMA_COINGECKO_BY_SYMBOL[symbol];
  if (!key) return null;
  try {
    const res = await fetch(`https://coins.llama.fi/prices/current/${key}`, {
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const j = await res.json().catch(() => ({}));
    const p = j?.coins?.[key]?.price;
    return typeof p === "number" ? p : null;
  } catch {
    return null;
  }
}

async function queryGas(chainRaw: string) {
  const net = resolveChainRpc(chainRaw);
  const [gasRes, blockRes, feeRes, nativeUsd] = await Promise.all([
    evmRpcCallWithFallback(net, "eth_gasPrice", []),
    evmRpcCallWithFallback(net, "eth_blockNumber", []),
    evmRpcCallWithFallback(net, "eth_feeHistory", ["0x4", "latest", [10, 50, 90]]).catch(() => null),
    net.key.includes("sepolia") ? Promise.resolve(null) : fetchNativeUsdPrice(net.nativeSymbol),
  ]);

  const gasGwei = hexToGwei(gasRes.result);
  const blockNumber = Number(BigInt(blockRes.result));
  const feeHist = feeRes?.result;
  const baseFees = Array.isArray(feeHist?.baseFeePerGas) ? feeHist.baseFeePerGas : [];
  const latestBaseWei = baseFees.length ? BigInt(baseFees[baseFees.length - 1]) : null;
  const baseGwei = latestBaseWei !== null ? hexToGwei("0x" + latestBaseWei.toString(16)) : null;
  const rewards = Array.isArray(feeHist?.reward) && feeHist.reward.length ? feeHist.reward[feeHist.reward.length - 1] : null;
  const priorityMedianGwei = rewards?.[1] ? hexToGwei(rewards[1]) : null;
  const transferFeeUsd =
    nativeUsd !== null ? Number(((gasGwei * 21_000 * 1e-9) * nativeUsd).toFixed(6)) : null;
  const checkedAt = new Date().toISOString();

  const answer = `Current gas on ${net.key} (chain_id ${net.chainId}, block ${blockNumber}): gas_price=${gasGwei} gwei${baseGwei !== null ? `, base_fee=${baseGwei} gwei` : ""}${priorityMedianGwei !== null ? `, priority_fee=${priorityMedianGwei} gwei` : ""}${transferFeeUsd !== null ? `, est_transfer_fee=$${transferFeeUsd} USD` : ""} as of ${checkedAt}.`;

  return NextResponse.json({
    chain: net.key,
    chain_id: net.chainId,
    native_symbol: net.nativeSymbol,
    block_number: blockNumber,
    gas_price_gwei: gasGwei,
    base_fee_gwei: baseGwei,
    priority_fee_gwei: priorityMedianGwei,
    transfer_fee_usd: transferFeeUsd,
    as_of: checkedAt,
    answer,
    rpc_source: gasRes.rpcUsed,
    checked_at: checkedAt,
  });
}

export async function GET(req: NextRequest) {
  const chain = req.nextUrl.searchParams.get("chain") || req.nextUrl.searchParams.get("network") || "ethereum";
  try {
    return await queryGas(chain);
  } catch (err: any) {
    console.error("[app/api/miner/evm-gas/route.ts] Gas price lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Gas price lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const chain = String(body?.chain || body?.network || "ethereum");
  try {
    return await queryGas(chain);
  } catch (err: any) {
    console.error("[app/api/miner/evm-gas/route.ts] Gas price lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Gas price lookup failed" }, { status: 502 });
  }
}
