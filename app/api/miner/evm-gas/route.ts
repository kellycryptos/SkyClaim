import { NextRequest, NextResponse } from "next/server";
import { evmRpcCall, resolveChainRpc } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

function hexToGwei(hex: string): number {
  const wei = BigInt(hex);
  return Number(wei / BigInt(1_000_000)) / 1000;
}

async function queryGas(chainRaw: string) {
  const net = resolveChainRpc(chainRaw);
  const [gasHex, blockHex, feeHist] = await Promise.all([
    evmRpcCall(net.rpc, "eth_gasPrice", []),
    evmRpcCall(net.rpc, "eth_blockNumber", []),
    evmRpcCall(net.rpc, "eth_feeHistory", ["0x4", "latest", [10, 50, 90]]).catch(() => null),
  ]);

  const gasGwei = hexToGwei(gasHex);
  const baseFees = Array.isArray(feeHist?.baseFeePerGas) ? feeHist.baseFeePerGas : [];
  const latestBaseWei = baseFees.length ? BigInt(baseFees[baseFees.length - 1]) : null;
  const baseGwei = latestBaseWei !== null ? Number(latestBaseWei / BigInt(1_000_000)) / 1000 : null;
  const rewards = Array.isArray(feeHist?.reward) && feeHist.reward.length ? feeHist.reward[feeHist.reward.length - 1] : null;
  const priorityMedianGwei = rewards?.[1] ? hexToGwei(rewards[1]) : null;

  return NextResponse.json({
    chain: net.key,
    chain_id: net.chainId,
    native_symbol: net.nativeSymbol,
    block_number: Number(BigInt(blockHex)),
    gas_price_gwei: Number(gasGwei.toFixed(6)),
    base_fee_gwei: baseGwei !== null ? Number(baseGwei.toFixed(6)) : null,
    priority_fee_gwei: priorityMedianGwei !== null ? Number(priorityMedianGwei.toFixed(6)) : null,
    rpc_source: net.rpc,
    checked_at: new Date().toISOString(),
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
