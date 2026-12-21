import { NextRequest, NextResponse } from "next/server";
import { evmRpcCall, resolveChainRpc } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

async function queryTx(txHashRaw: string, chainRaw: string) {
  const txHash = txHashRaw.trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    return NextResponse.json({ error: "Invalid transaction hash; expected 0x + 64 hex characters." }, { status: 400 });
  }
  const net = resolveChainRpc(chainRaw);
  const [tx, receipt] = await Promise.all([
    evmRpcCall(net.rpc, "eth_getTransactionByHash", [txHash]),
    evmRpcCall(net.rpc, "eth_getTransactionReceipt", [txHash]),
  ]);
  if (!tx) {
    return NextResponse.json({
      tx_hash: txHash,
      chain: net.key,
      chain_id: net.chainId,
      status: "not_found",
      block_number: null,
      from: null,
      to: null,
      value_eth: null,
      rpc_source: net.rpc,
    });
  }
  const valueWei = tx.value ? BigInt(tx.value) : BigInt(0);
  const valueEth = Number(valueWei / BigInt(1_000_000_000_000)) / 1e6;
  const gasUsed = receipt?.gasUsed ? Number(BigInt(receipt.gasUsed)) : null;
  const effPriceWei = receipt?.effectiveGasPrice ? BigInt(receipt.effectiveGasPrice) : tx.gasPrice ? BigInt(tx.gasPrice) : null;
  const statusStr = receipt ? (receipt.status === "0x1" ? "confirmed" : "reverted") : "pending";

  return NextResponse.json({
    tx_hash: txHash,
    chain: net.key,
    chain_id: net.chainId,
    status: statusStr,
    block_number: tx.blockNumber ? Number(BigInt(tx.blockNumber)) : null,
    from: tx.from || null,
    to: tx.to || null,
    value_eth: valueEth,
    value_wei: valueWei.toString(),
    gas_used: gasUsed,
    effective_gas_price_gwei: effPriceWei !== null ? Number((Number(effPriceWei / BigInt(1_000_000)) / 1000).toFixed(6)) : null,
    log_count: Array.isArray(receipt?.logs) ? receipt.logs.length : 0,
    rpc_source: net.rpc,
  });
}

export async function GET(req: NextRequest) {
  const txHash = req.nextUrl.searchParams.get("tx_hash") || req.nextUrl.searchParams.get("hash") || "";
  const chain = req.nextUrl.searchParams.get("chain") || req.nextUrl.searchParams.get("network") || "ethereum";
  if (!txHash.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: tx_hash" }, { status: 400 });
  }
  try {
    return await queryTx(txHash, chain);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Transaction lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const txHash = String(body?.tx_hash || body?.hash || "");
  const chain = String(body?.chain || body?.network || "ethereum");
  if (!txHash.trim()) {
    return NextResponse.json({ error: "Missing required field: tx_hash" }, { status: 400 });
  }
  try {
    return await queryTx(txHash, chain);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Transaction lookup failed" }, { status: 502 });
  }
}
