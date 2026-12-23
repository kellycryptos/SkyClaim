import { NextRequest, NextResponse } from "next/server";
import { evmRpcCallWithFallback, resolveChainRpc } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

function hexToGwei(hex: string): number {
  const wei = BigInt(hex);
  return Number(wei / BigInt(1_000_000)) / 1000;
}

async function queryGas(chainRaw: string) {
  const net = resolveChainRpc(chainRaw);
  const [gasRes, blockRes, feeRes] = await Promise.all([
    evmRpcCallWithFallback(net, "eth_gasPrice", []),
    evmRpcCallWithFallback(net, "eth_blockNumber", []),
    evmRpcCallWithFallback(net, "eth_feeHistory", ["0x4", "latest", [10, 50, 90]]).catch(() => null),
  ]);

  const gasGwei = Number(hexToGwei(gasRes.result).toFixed(6));
  const blockNumber = Number(BigInt(blockRes.result));
  const feeHist = feeRes?.result;
  const baseFees = Array.isArray(feeHist?.baseFeePerGas) ? feeHist.baseFeePerGas : [];
  const latestBaseWei = baseFees.length ? BigInt(baseFees[baseFees.length - 1]) : null;
  const baseGwei = latestBaseWei !== null ? Number((Number(latestBaseWei / BigInt(1_000_000)) / 1000).toFixed(6)) : null;
  const rewards = Array.isArray(feeHist?.reward) && feeHist.reward.length ? feeHist.reward[feeHist.reward.length - 1] : null;
  const priorityMedianGwei = rewards?.[1] ? Number(hexToGwei(rewards[1]).toFixed(6)) : null;
  const checkedAt = new Date().toISOString();

  const answer = `Current gas on ${net.key} (chain_id ${net.chainId}, block ${blockNumber}): gas_price=${gasGwei} gwei${baseGwei !== null ? `, base_fee=${baseGwei} gwei` : ""}${priorityMedianGwei !== null ? `, priority_fee=${priorityMedianGwei} gwei` : ""} as of ${checkedAt}.`;

  return NextResponse.json({
    chain: net.key,
    chain_id: net.chainId,
    native_symbol: net.nativeSymbol,
    block_number: blockNumber,
    gas_price_gwei: gasGwei,
    base_fee_gwei: baseGwei,
    priority_fee_gwei: priorityMedianGwei,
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
    return NextResponse.json({ error: err?.message || "Gas price lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const chain = String(body?.chain || body?.network || "ethereum");
  try {
    return await queryGas(chain);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Gas price lookup failed" }, { status: 502 });
  }
}
