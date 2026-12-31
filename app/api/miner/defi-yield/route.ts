import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface SlimPool {
  pool: string;
  chain: string;
  project: string;
  symbol: string;
  tvlUsd: number;
  apy: number;
  apyBase: number | null;
  apyReward: number | null;
  stablecoin: boolean;
}

let cachedPools: { fetchedAt: number; pools: SlimPool[] } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

async function getPools(): Promise<SlimPool[]> {
  if (cachedPools && Date.now() - cachedPools.fetchedAt < CACHE_TTL_MS) {
    return cachedPools.pools;
  }
  const res = await fetch("https://yields.llama.fi/pools", {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`DefiLlama yields HTTP ${res.status}`);
  const data = await res.json();
  const raw: any[] = Array.isArray(data?.data) ? data.data : [];
  // Keep top liquid pools (>= $1M TVL) to minimize memory and keep responses fast.
  const slim: SlimPool[] = raw
    .filter((p) => Number(p?.tvlUsd || 0) >= 1_000_000 && Number.isFinite(Number(p?.apy)))
    .map((p) => ({
      pool: String(p.pool || ""),
      chain: String(p.chain || ""),
      project: String(p.project || ""),
      symbol: String(p.symbol || ""),
      tvlUsd: Number(p.tvlUsd || 0),
      apy: Number(p.apy || 0),
      apyBase: p.apyBase !== null && p.apyBase !== undefined ? Number(p.apyBase) : null,
      apyReward: p.apyReward !== null && p.apyReward !== undefined ? Number(p.apyReward) : null,
      stablecoin: Boolean(p.stablecoin),
    }))
    .sort((a, b) => b.tvlUsd - a.tvlUsd);
  cachedPools = { fetchedAt: Date.now(), pools: slim };
  return slim;
}

function formatUsd(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  return `$${n.toFixed(0)}`;
}

const KNOWN_PROJECTS = ["aave-v3", "aave", "lido", "compound-v3", "compound", "morpho", "spark", "pendle", "ethena", "jito", "curve", "sky", "maker", "kamino", "raydium", "uniswap-v3", "aerodrome"];
const KNOWN_CHAINS = ["ethereum", "base", "arbitrum", "optimism", "polygon", "solana", "bsc", "avalanche", "linea", "scroll", "gnosis"];
const KNOWN_SYMBOLS = ["USDC", "USDT", "DAI", "USDE", "SUSDE", "ETH", "WETH", "STETH", "WSTETH", "WBTC", "SOL", "JSOL", "JITOSOL", "PYUSD", "CBBTC"];

async function handleYield(assetRaw: string, projectRaw: string, chainRaw: string, questionRaw: string) {
  const combined = `${assetRaw} ${projectRaw} ${chainRaw} ${questionRaw}`.trim();
  const pools = await getPools();

  const symHint = assetRaw.trim().toUpperCase() || KNOWN_SYMBOLS.find((s) => new RegExp(`\\b${s}\\b`, "i").test(combined)) || "";
  const projHint = projectRaw.trim().toLowerCase() || KNOWN_PROJECTS.find((p) => new RegExp(`\\b${p.replace(/-/g, "[- ]?")}\\b`, "i").test(combined)) || "";
  const chainHint = chainRaw.trim().toLowerCase() || KNOWN_CHAINS.find((c) => new RegExp(`\\b${c}\\b`, "i").test(combined)) || "";
  const wantsStable = /\bstable(?:coin)?s?\b/i.test(combined);

  let filtered = pools;
  if (symHint) {
    const bySym = filtered.filter((p) => p.symbol.toUpperCase().includes(symHint));
    if (bySym.length) filtered = bySym;
  }
  if (projHint) {
    const byProj = filtered.filter((p) => p.project.toLowerCase().includes(projHint.replace(/ /g, "-")));
    if (byProj.length) filtered = byProj;
  }
  if (chainHint) {
    const byChain = filtered.filter((p) => p.chain.toLowerCase() === chainHint);
    if (byChain.length) filtered = byChain;
  }
  if (wantsStable && !symHint) {
    const byStable = filtered.filter((p) => p.stablecoin);
    if (byStable.length) filtered = byStable;
  }

  const top = filtered.slice(0, 6).map((p) => ({
    project: p.project,
    chain: p.chain,
    symbol: p.symbol,
    apy_pct: Number(p.apy.toFixed(2)),
    apy_base_pct: p.apyBase !== null ? Number(p.apyBase.toFixed(2)) : null,
    apy_reward_pct: p.apyReward !== null ? Number(p.apyReward.toFixed(2)) : null,
    tvl_usd: Math.round(p.tvlUsd),
    tvl_formatted: formatUsd(p.tvlUsd),
  }));

  if (!top.length) {
    return NextResponse.json({ status: "not_found", summary: "No matching DeFi yield pools found." }, { status: 404 });
  }

  const desc = top
    .slice(0, 4)
    .map((p) => `${p.project} (${p.chain}) ${p.symbol}: ${p.apy_pct}% APY, TVL ${p.tvl_formatted}`)
    .join("; ");
  const summary = `Live DefiLlama yields${symHint ? ` for ${symHint}` : ""}${projHint ? ` on ${projHint}` : ""}${chainHint ? ` (${chainHint})` : ""}: ${desc}.`;

  return NextResponse.json({
    status: "ok",
    filter: { symbol: symHint || null, project: projHint || null, chain: chainHint || null },
    count: top.length,
    pools: top,
    best_pool: top[0],
    summary,
    answer: summary,
    source: "defillama-yields-api",
    as_of: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const asset = sp.get("asset") || sp.get("symbol") || sp.get("token") || "";
  const project = sp.get("project") || sp.get("protocol") || "";
  const chain = sp.get("chain") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  try {
    return await handleYield(asset, project, chain, q);
  } catch (err: any) {
    console.error("[defi-yield] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "DeFi yield lookup failed." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const asset = String(body?.asset || body?.symbol || body?.token || "");
  const project = String(body?.project || body?.protocol || "");
  const chain = String(body?.chain || "");
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  try {
    return await handleYield(asset, project, chain, q);
  } catch (err: any) {
    console.error("[defi-yield] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "DeFi yield lookup failed." }, { status: 502 });
  }
}
