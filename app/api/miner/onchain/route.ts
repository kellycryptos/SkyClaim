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

const WELL_KNOWN_TOKENS: Record<string, Record<string, { address: string; decimals: number }>> = {
  ethereum: {
    USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
    USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    DAI: { address: "0x6B175474E89094C44Da98b954EedeAC495271d0F", decimals: 18 },
    WETH: { address: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18 },
    WBTC: { address: "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", decimals: 8 },
    LINK: { address: "0x514910771AF9Ca656af840dff83E8264EcF986CA", decimals: 18 },
    UNI: { address: "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984", decimals: 18 },
    STETH: { address: "0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84", decimals: 18 },
    WSTETH: { address: "0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0", decimals: 18 },
  },
  base: {
    USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    USDBC: { address: "0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA", decimals: 6 },
    WETH: { address: "0x4200000000000000000000000000000000000006", decimals: 18 },
    DAI: { address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", decimals: 18 },
  },
  arbitrum: {
    USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
    USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    WETH: { address: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", decimals: 18 },
    WBTC: { address: "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f", decimals: 8 },
    ARB: { address: "0x912CE59144191C1204E64559FE8253a0e49E6548", decimals: 18 },
  },
  optimism: {
    USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
    USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    WETH: { address: "0x4200000000000000000000000000000000000006", decimals: 18 },
    OP: { address: "0x4200000000000000000000000000000000000042", decimals: 18 },
  },
  polygon: {
    USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
    USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    WETH: { address: "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619", decimals: 18 },
  },
  sepolia: {
    USDC: { address: "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238", decimals: 6 },
  },
};

function detectTokenRequest(chainKey: string, tokenRaw: string, metricRaw: string, questionRaw: string): { symbol: string; address: string; decimals: number } | null {
  const combined = `${tokenRaw} ${metricRaw} ${questionRaw}`.trim();
  if (!combined) return null;
  const addrMatches = combined.match(/0x[0-9a-fA-F]{40}/g);
  // If second 0x address explicitly appears as token_address/tokenRaw
  if (/^0x[0-9a-fA-F]{40}$/.test(tokenRaw.trim())) {
    return { symbol: "ERC20", address: tokenRaw.trim(), decimals: 18 };
  }
  const tokens = WELL_KNOWN_TOKENS[chainKey] || {};
  for (const sym of Object.keys(tokens)) {
    if (new RegExp(`\\b${sym}\\b`, "i").test(combined)) {
      return { symbol: sym, ...tokens[sym] };
    }
  }
  void addrMatches;
  return null;
}

async function queryOnchain(addressRaw: string, blockRaw: string | number, chainRaw: string, metricRaw = "", tokenRaw = "", questionRaw = "") {
  let address = "";
  const sourceText = `${addressRaw} ${questionRaw}`.trim();
  const hexMatch = sourceText.match(/0x[0-9a-fA-F]{40}/);
  if (hexMatch) {
    address = hexMatch[0];
  } else {
    const ensMatch = sourceText.match(/([a-zA-Z0-9-]+\.eth)/i);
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

  const inferredChain = chainRaw && chainRaw !== "ethereum"
    ? chainRaw
    : /\bpolygon\b/i.test(questionRaw)
      ? "polygon"
      : /\barbitrum\b/i.test(questionRaw)
        ? "arbitrum"
        : /\bbase\b/i.test(questionRaw)
          ? "base"
          : /\boptimism\b/i.test(questionRaw)
            ? "optimism"
            : chainRaw;
  const net = resolveChainRpc(inferredChain);
  const erc20 = detectTokenRequest(net.key, tokenRaw, metricRaw, questionRaw);

  if (erc20) {
    const paddedAddr = address.slice(2).toLowerCase().padStart(64, "0");
    const callData = `0x70a08231${paddedAddr}`; // balanceOf(address)
    const [tokBalRes, decRes, symRes] = await Promise.all([
      evmRpcCallWithFallback(net, "eth_call", [{ to: erc20.address, data: callData }, parsedBlock.blockTag]),
      evmRpcCallWithFallback(net, "eth_call", [{ to: erc20.address, data: "0x313ce567" }, parsedBlock.blockTag]).catch(() => null),
      erc20.symbol === "ERC20"
        ? evmRpcCallWithFallback(net, "eth_call", [{ to: erc20.address, data: "0x95d89b41" }, parsedBlock.blockTag]).catch(() => null)
        : Promise.resolve(null),
    ]);
    let decimals = erc20.decimals;
    if (decRes?.result && /^0x[0-9a-fA-F]{1,64}$/.test(decRes.result)) {
      const parsedDec = Number(BigInt(decRes.result));
      if (parsedDec >= 0 && parsedDec <= 36) decimals = parsedDec;
    }
    let tokSymbol = erc20.symbol;
    if (symRes?.result && symRes.result.length > 130) {
      try {
        const hexStr = symRes.result.slice(130).replace(/00+$/, "");
        const decoded = Buffer.from(hexStr, "hex").toString("utf8").replace(/[^\x20-\x7E]/g, "").trim();
        if (decoded) tokSymbol = decoded;
      } catch {}
    }
    const rawUnits = BigInt(tokBalRes.result);
    const balDecStr = formatWeiDecimal(rawUnits, decimals);
    const balance = Number(Number(balDecStr).toFixed(6));
    const asOf = new Date().toISOString();
    const answer = `On ${net.key} at block ${parsedBlock.display}, address ${address} holds ${balDecStr} ${tokSymbol} (token ${erc20.address}).`;
    return NextResponse.json({
      address,
      chain: net.key,
      block: parsedBlock.display,
      balance,
      token_symbol: tokSymbol,
      token_address: erc20.address,
      as_of: asOf,
      balance_gwei: balance,
      tx_count: null,
      answer,
      rpc_source: tokBalRes.rpcUsed,
    });
  }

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
  const token = req.nextUrl.searchParams.get("token") || req.nextUrl.searchParams.get("token_symbol") || "";
  const question = req.nextUrl.searchParams.get("question") || req.nextUrl.searchParams.get("query") || "";
  if (!address.trim() && !question.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: address" }, { status: 400 });
  }
  try {
    return await queryOnchain(address, block, chain, metric, token, question);
  } catch (err: any) {
    console.error("[app/api/miner/onchain/route.ts] RPC lookup failed:", err?.message || err);
    return NextResponse.json({ error: "RPC lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const address = String(body?.address || "");
  const block = body?.block ?? "latest";
  const chain = String(body?.chain || "ethereum");
  const metric = String(body?.metric || "");
  const token = String(body?.token || body?.token_symbol || "");
  const question = String(body?.question || body?.query || "");
  if (!address.trim() && !question.trim()) {
    return NextResponse.json({ error: "Missing required field: address" }, { status: 400 });
  }
  try {
    return await queryOnchain(address, block, chain, metric, token, question);
  } catch (err: any) {
    console.error("[app/api/miner/onchain/route.ts] RPC lookup failed:", err?.message || err);
    return NextResponse.json({ error: "RPC lookup failed" }, { status: 502 });
  }
}
