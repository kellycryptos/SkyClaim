import { NextRequest, NextResponse } from "next/server";
import { evmRpcCallWithFallback, formatWeiDecimal, resolveChainRpc } from "@/lib/miner-rpc";

export const dynamic = "force-dynamic";

async function resolveEnsAddress(name: string): Promise<string | null> {
  const clean = name.trim().toLowerCase();
  if (!clean.endsWith(".eth")) return null;
  const endpoints = [
    `https://api.ensideas.com/ens/resolve/${encodeURIComponent(clean)}`,
    `https://api.ensdata.net/${encodeURIComponent(clean)}`,
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(4500), cache: "no-store" });
      if (!res.ok) continue;
      const d = await res.json().catch(() => ({}));
      const addr = d?.address;
      if (typeof addr === "string" && /^0x[0-9a-fA-F]{40}$/.test(addr)) return addr;
    } catch {}
  }
  return null;
}

function parseBlockTag(blockRaw: string | number): { blockTag: string; display: string } | null {
  if (blockRaw === undefined || blockRaw === null) return { blockTag: "latest", display: "latest" };
  const s = String(blockRaw).trim();
  if (!s || s.toLowerCase() === "latest") return { blockTag: "latest", display: "latest" };
  if (/^0x[0-9a-fA-F]+$/i.test(s)) {
    return { blockTag: s.toLowerCase(), display: String(parseInt(s, 16)) };
  }
  const numMatch = s.match(/\b(\d+)\b/);
  if (numMatch) {
    const n = Number(numMatch[1]);
    if (Number.isInteger(n) && n >= 0) {
      return { blockTag: "0x" + n.toString(16), display: String(n) };
    }
  }
  return null;
}

async function queryOnchain(addressRaw: string, blockRaw: string | number, chainRaw: string, metricRaw = "") {
  let address = "";
  const hexMatch = addressRaw.match(/0x[0-9a-fA-F]{40}/);
  if (hexMatch) {
    address = hexMatch[0];
  } else {
    const ensMatch = addressRaw.match(/([a-zA-Z0-9-]+\.eth)/i);
    if (ensMatch) {
      const resolved = await resolveEnsAddress(ensMatch[1]);
      if (resolved) address = resolved;
    }
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    return NextResponse.json({ error: "Invalid EVM address or unresolvable ENS name." }, { status: 400 });
  }

  const parsedBlock = parseBlockTag(blockRaw);
  if (!parsedBlock) {
    return NextResponse.json({ error: "Invalid block number." }, { status: 400 });
  }

  const net = resolveChainRpc(chainRaw);
  const [balRes, nonceRes] = await Promise.all([
    evmRpcCallWithFallback(net, "eth_getBalance", [address, parsedBlock.blockTag]),
    evmRpcCallWithFallback(net, "eth_getTransactionCount", [address, parsedBlock.blockTag]),
  ]);

  const balWei = BigInt(balRes.result);
  const balanceNativeStr = formatWeiDecimal(balWei, 18);
  const balanceGweiStr = formatWeiDecimal(balWei, 9);
  const balanceGwei = Number(balanceGweiStr);
  const balance = Number(Number(balanceNativeStr).toFixed(6));
  const txCount = Number(BigInt(nonceRes.result));
  const asOf = new Date().toISOString();

  const answer = `On ${net.key} at block ${parsedBlock.display}, address ${address} has balance ${balanceNativeStr} ${net.nativeSymbol} (${balanceGweiStr} gwei) and transaction count (nonce) ${txCount}.${metricRaw ? ` Requested metric: ${metricRaw}.` : ""}`;

  return NextResponse.json({
    address,
    chain: net.key,
    block: parsedBlock.display,
    balance,
    token_symbol: net.nativeSymbol,
    as_of: asOf,
    balance_gwei: balanceGwei,
    balance_wei: balWei.toString(),
    tx_count: txCount,
    answer,
    rpc_source: balRes.rpcUsed,
  });
}

export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address") || "";
  const block = req.nextUrl.searchParams.get("block") || "latest";
  const chain = req.nextUrl.searchParams.get("chain") || "ethereum";
  const metric = req.nextUrl.searchParams.get("metric") || "";
  if (!address.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: address" }, { status: 400 });
  }
  try {
    return await queryOnchain(address, block, chain, metric);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "RPC lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const address = String(body?.address || "");
  const block = body?.block ?? "latest";
  const chain = String(body?.chain || "ethereum");
  const metric = String(body?.metric || "");
  if (!address.trim()) {
    return NextResponse.json({ error: "Missing required field: address" }, { status: 400 });
  }
  try {
    return await queryOnchain(address, block, chain, metric);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "RPC lookup failed" }, { status: 502 });
  }
}
