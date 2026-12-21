import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CHAIN_RPCS: Record<string, string> = {
  ethereum: "https://ethereum-rpc.publicnode.com",
  mainnet: "https://ethereum-rpc.publicnode.com",
  base: "https://base-rpc.publicnode.com",
  arbitrum: "https://arbitrum-one-rpc.publicnode.com",
  optimism: "https://optimism-rpc.publicnode.com",
  polygon: "https://polygon-bor-rpc.publicnode.com",
  sepolia: "https://ethereum-sepolia-rpc.publicnode.com",
  "base-sepolia": "https://sepolia.base.org",
};

async function rpcCall(rpcUrl: string, method: string, params: any[]) {
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || "RPC error");
  return j.result;
}

async function queryOnchain(addressRaw: string, blockRaw: string | number, chainRaw: string) {
  const address = addressRaw.trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return NextResponse.json({ error: "Invalid EVM address." }, { status: 400 });
  }
  const chainKey = (chainRaw || "ethereum").trim().toLowerCase();
  const rpcUrl = CHAIN_RPCS[chainKey] || CHAIN_RPCS.ethereum;

  let blockTag = "latest";
  if (blockRaw !== undefined && blockRaw !== null && String(blockRaw).trim() !== "" && String(blockRaw).toLowerCase() !== "latest") {
    const n = Number(blockRaw);
    if (!Number.isInteger(n) || n < 0) {
      return NextResponse.json({ error: "Invalid block number." }, { status: 400 });
    }
    blockTag = "0x" + n.toString(16);
  }

  const [balHex, nonceHex] = await Promise.all([
    rpcCall(rpcUrl, "eth_getBalance", [address, blockTag]),
    rpcCall(rpcUrl, "eth_getTransactionCount", [address, blockTag]),
  ]);

  const balWei = BigInt(balHex);
  const balanceGwei = Number(balWei / BigInt(1_000_000_000)) + Number(balWei % BigInt(1_000_000_000)) / 1e9;
  const txCount = Number(BigInt(nonceHex));

  return NextResponse.json({
    address,
    chain: chainKey,
    block: blockTag === "latest" ? "latest" : String(parseInt(blockTag, 16)),
    balance: Number((balanceGwei / 1e9).toFixed(6)),
    token_symbol: chainKey === "polygon" ? "POL" : "ETH",
    as_of: new Date().toISOString(),
    balance_gwei: balanceGwei,
    balance_wei: balWei.toString(),
    tx_count: txCount,
    rpc_source: rpcUrl,
  });
}

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address") || "";
  const block = req.nextUrl.searchParams.get("block") || "latest";
  const chain = req.nextUrl.searchParams.get("chain") || "ethereum";
  if (!address.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: address" }, { status: 400 });
  }
  try {
    return await queryOnchain(address, block, chain);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "RPC lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const address = String(body?.address || "");
  const block = body?.block ?? "latest";
  const chain = String(body?.chain || "ethereum");
  if (!address.trim()) {
    return NextResponse.json({ error: "Missing required field: address" }, { status: 400 });
  }
  try {
    return await queryOnchain(address, block, chain);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "RPC lookup failed" }, { status: 502 });
  }
}
