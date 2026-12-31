import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PROTOCOL_SLUGS: Record<string, string> = {
  aave: "aave",
  uniswap: "uniswap",
  lido: "lido",
  makerdao: "makerdao",
  sky: "sky",
  compound: "compound-finance",
  curve: "curve-dex",
  pendle: "pendle",
  eigenlayer: "eigenlayer",
  ethena: "ethena",
  morpho: "morpho",
  jito: "jito",
  raydium: "raydium",
  aerodrome: "aerodrome",
  pancakeswap: "pancakeswap",
  sushiswap: "sushiswap",
  gmx: "gmx",
  hyperliquid: "hyperliquid",
  rocketpool: "rocket-pool",
  "rocket pool": "rocket-pool",
  spark: "spark",
  kamino: "kamino",
  meteora: "meteora",
  balancer: "balancer",
  convex: "convex-finance",
};

const CHAIN_NAMES = new Set([
  "ethereum", "base", "arbitrum", "optimism", "polygon", "bsc", "solana",
  "avalanche", "tron", "sui", "linea", "scroll", "gnosis", "mantle", "celo", "hyperliquid", "berachain",
]);

function formatUsd(n: number): string {
  if (!Number.isFinite(n)) return "$0";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(2)}K`;
  return `$${n.toFixed(2)}`;
}

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
}

async function lookupDexTokenLiquidity(tokenAddr: string, chainHint: string) {
  const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(tokenAddr)}`, {
    signal: AbortSignal.timeout(5500),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const data = await res.json();
  let pairs: any[] = Array.isArray(data?.pairs) ? data.pairs : [];
  if (chainHint) {
    const filtered = pairs.filter((p) => String(p.chainId || "").toLowerCase() === chainHint.toLowerCase());
    if (filtered.length > 0) pairs = filtered;
  }
  if (!pairs.length) return null;
  pairs.sort((a, b) => Number(b.liquidity?.usd || 0) - Number(a.liquidity?.usd || 0));
  const totalLiquidityUsd = pairs.reduce((sum, p) => sum + Number(p.liquidity?.usd || 0), 0);
  const topPairs = pairs.slice(0, 5).map((p) => ({
    dex: p.dexId,
    chain: p.chainId,
    pair: `${p.baseToken?.symbol || "?"}/${p.quoteToken?.symbol || "?"}`,
    liquidity_usd: Number(p.liquidity?.usd || 0),
    volume_24h_usd: Number(p.volume?.h24 || 0),
    pair_address: p.pairAddress,
  }));
  const sym = pairs[0]?.baseToken?.symbol || tokenAddr.slice(0, 10);
  const summary = `DexScreener liquidity for ${sym} (${tokenAddr}${chainHint ? ` on ${chainHint}` : ""}): ${formatUsd(totalLiquidityUsd)} across ${pairs.length} pool(s). Top pool: ${topPairs[0].pair} on ${topPairs[0].dex} (${formatUsd(topPairs[0].liquidity_usd)}).`;
  return {
    status: "ok",
    kind: "token_dex_liquidity",
    token_address: tokenAddr,
    chain: chainHint || pairs[0]?.chainId || null,
    tvl_usd: Number(totalLiquidityUsd.toFixed(2)),
    tvl_formatted: formatUsd(totalLiquidityUsd),
    pool_count: pairs.length,
    top_pools: topPairs,
    summary,
    answer: summary,
    source: "dexscreener-api",
    as_of: new Date().toISOString(),
  };
}

async function handleTvl(protocolRaw: string, chainRaw: string, tokenRaw: string, questionRaw: string) {
  const combined = `${protocolRaw} ${chainRaw} ${tokenRaw} ${questionRaw}`.trim();
  const addrMatch = (tokenRaw || combined).match(/\b(0x[0-9a-fA-F]{40})\b/);
  const low = combined.toLowerCase();
  const detectedChain = chainRaw.trim().toLowerCase() || [...CHAIN_NAMES].find((c) => new RegExp(`\\b${c}\\b`, "i").test(low)) || "";

  if (addrMatch) {
    const dex = await lookupDexTokenLiquidity(addrMatch[1], detectedChain);
    if (dex) return NextResponse.json(dex);
  }

  let protoKey = slugify(protocolRaw);
  if (!protoKey) {
    for (const [k, v] of Object.entries(PROTOCOL_SLUGS)) {
      if (new RegExp(`\\b${k}\\b`, "i").test(low)) {
        protoKey = v;
        break;
      }
    }
  } else if (PROTOCOL_SLUGS[protocolRaw.trim().toLowerCase()]) {
    protoKey = PROTOCOL_SLUGS[protocolRaw.trim().toLowerCase()];
  }

  // Try protocol TVL first when a protocol is specified/detected.
  if (protoKey) {
    const tvlRes = await fetch(`https://api.llama.fi/tvl/${encodeURIComponent(protoKey)}`, {
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    if (tvlRes.ok) {
      const val = Number(await tvlRes.text());
      if (Number.isFinite(val) && val > 0) {
        const summary = `${protoKey} current Total Value Locked (TVL): ${formatUsd(val)} ($${val.toFixed(2)}) via DefiLlama.`;
        return NextResponse.json({
          status: "ok",
          kind: "protocol_tvl",
          protocol: protoKey,
          tvl_usd: Number(val.toFixed(2)),
          tvl_formatted: formatUsd(val),
          summary,
          answer: summary,
          source: "defillama-api",
          as_of: new Date().toISOString(),
        });
      }
    }
  }

  // Fallback to chain TVL via /v2/chains.
  if (detectedChain) {
    const chRes = await fetch("https://api.llama.fi/v2/chains", { signal: AbortSignal.timeout(5500), cache: "no-store" });
    if (chRes.ok) {
      const chains: any[] = await chRes.json();
      const match = chains.find((c) => String(c.name || "").toLowerCase() === detectedChain);
      if (match && Number.isFinite(Number(match.tvl))) {
        const tvl = Number(match.tvl);
        const summary = `${match.name} chain Total Value Locked (TVL): ${formatUsd(tvl)} ($${tvl.toFixed(2)}) via DefiLlama.`;
        return NextResponse.json({
          status: "ok",
          kind: "chain_tvl",
          chain: match.name,
          tvl_usd: Number(tvl.toFixed(2)),
          tvl_formatted: formatUsd(tvl),
          summary,
          answer: summary,
          source: "defillama-chains-api",
          as_of: new Date().toISOString(),
        });
      }
    }
  }

  return NextResponse.json(
    { status: "not_found", summary: "Could not match a DeFi protocol, chain, or token address with live TVL data." },
    { status: 404 }
  );
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const proto = sp.get("protocol") || sp.get("slug") || "";
  const chain = sp.get("chain") || "";
  const token = sp.get("token") || sp.get("address") || sp.get("contract") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  if (!proto.trim() && !chain.trim() && !token.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing protocol, chain, token, or question parameter." }, { status: 400 });
  }
  try {
    return await handleTvl(proto, chain, token, q);
  } catch (err: any) {
    console.error("[defi-tvl] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "TVL lookup failed." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const proto = String(body?.protocol || body?.slug || "");
  const chain = String(body?.chain || "");
  const token = String(body?.token || body?.address || body?.contract || "");
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  if (!proto.trim() && !chain.trim() && !token.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing protocol, chain, token, or question field." }, { status: 400 });
  }
  try {
    return await handleTvl(proto, chain, token, q);
  } catch (err: any) {
    console.error("[defi-tvl] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "TVL lookup failed." }, { status: 502 });
  }
}
