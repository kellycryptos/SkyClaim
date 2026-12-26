import { NextRequest, NextResponse } from "next/server";
import { evmRpcCallWithFallback, formatWeiDecimal, resolveChainRpc } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

const FALLBACK_CHAINS = ["ethereum", "base", "arbitrum", "optimism", "polygon", "sepolia"];

async function fetchTxOnChain(txHash: string, chainKey: string) {
  const net = resolveChainRpc(chainKey);
  const [txRes, receiptRes] = await Promise.all([
    evmRpcCallWithFallback(net, "eth_getTransactionByHash", [txHash]),
    evmRpcCallWithFallback(net, "eth_getTransactionReceipt", [txHash]),
  ]);
  return { net, tx: txRes.result, receipt: receiptRes.result, rpcUsed: txRes.rpcUsed };
}

async function queryTx(txHashRaw: string, chainRaw: string, chainExplicit: boolean) {
  const match = txHashRaw.match(/0x[0-9a-fA-F]{64}/);
  const txHash = match ? match[0] : txHashRaw.trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
    return NextResponse.json({ error: "Invalid transaction hash; expected 0x + 64 hex characters." }, { status: 400 });
  }

  let found = await fetchTxOnChain(txHash, chainRaw);
  if (!found.tx && !chainExplicit) {
    for (const c of FALLBACK_CHAINS) {
      if (c === found.net.key) continue;
      try {
        const probe = await fetchTxOnChain(txHash, c);
        if (probe.tx) {
          found = probe;
          break;
        }
      } catch {}
    }
  }

  const { net, tx, receipt, rpcUsed } = found;
  if (!tx) {
    const answer = `Transaction ${txHash} was not found on ${net.key}${!chainExplicit ? " (or fallback EVM chains)" : ""}.`;
    return NextResponse.json({
      tx_hash: txHash,
      chain: net.key,
      chain_id: net.chainId,
      status: "not_found",
      block_number: null,
      from: null,
      to: null,
      value_eth: null,
      answer,
      rpc_source: rpcUsed,
    });
  }

  const valueWei = tx.value ? BigInt(tx.value) : BigInt(0);
  const valueEthStr = formatWeiDecimal(valueWei, 18);
  const valueEth = Number(valueEthStr);
  const gasUsed = receipt?.gasUsed ? Number(BigInt(receipt.gasUsed)) : null;
  const effPriceWei = receipt?.effectiveGasPrice ? BigInt(receipt.effectiveGasPrice) : tx.gasPrice ? BigInt(tx.gasPrice) : null;
  const effGwei = effPriceWei !== null ? Number(formatWeiDecimal(effPriceWei, 9)) : null;
  const statusStr = receipt ? (receipt.status === "0x1" ? "confirmed" : "reverted") : "pending";
  const blockNum = tx.blockNumber ? Number(BigInt(tx.blockNumber)) : null;
  const logCount = Array.isArray(receipt?.logs) ? receipt.logs.length : 0;

  const answer = `Transaction ${txHash} on ${net.key} (chain_id ${net.chainId}): status=${statusStr}, block_number=${blockNum ?? "pending"}, from=${tx.from || "unknown"}, to=${tx.to || "contract_creation"}, value=${valueEthStr} ${net.nativeSymbol}, gas_used=${gasUsed ?? "n/a"}, effective_gas_price_gwei=${effGwei ?? "n/a"}, logs=${logCount}.`;

  return NextResponse.json({
    tx_hash: txHash,
    chain: net.key,
    chain_id: net.chainId,
    status: statusStr,
    block_number: blockNum,
    from: tx.from || null,
    to: tx.to || null,
    value_eth: valueEth,
    value_wei: valueWei.toString(),
    gas_used: gasUsed,
    effective_gas_price_gwei: effGwei !== null ? Number(effGwei.toFixed(6)) : null,
    log_count: logCount,
    answer,
    rpc_source: rpcUsed,
  });
}

export async function GET(req: NextRequest) {
  const txHash = req.nextUrl.searchParams.get("tx_hash") || req.nextUrl.searchParams.get("hash") || "";
  const explicitChain = req.nextUrl.searchParams.get("chain") || req.nextUrl.searchParams.get("network") || "";
  if (!txHash.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: tx_hash" }, { status: 400 });
  }
  try {
    return await queryTx(txHash, explicitChain || "ethereum", Boolean(explicitChain.trim()));
  } catch (err: any) {
    console.error("[app/api/miner/evm-tx/route.ts] Transaction lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Transaction lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const txHash = String(body?.tx_hash || body?.hash || "");
  const explicitChain = String(body?.chain || body?.network || "");
  if (!txHash.trim()) {
    return NextResponse.json({ error: "Missing required field: tx_hash" }, { status: 400 });
  }
  try {
    return await queryTx(txHash, explicitChain || "ethereum", Boolean(explicitChain.trim()));
  } catch (err: any) {
    console.error("[app/api/miner/evm-tx/route.ts] Transaction lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Transaction lookup failed" }, { status: 502 });
  }
}
