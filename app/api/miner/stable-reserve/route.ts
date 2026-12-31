import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

let cachedStables: { fetchedAt: number; list: any[] } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000;

async function getStablecoins(): Promise<any[]> {
  if (cachedStables && Date.now() - cachedStables.fetchedAt < CACHE_TTL_MS) {
    return cachedStables.list;
  }
  const res = await fetch("https://stablecoins.llama.fi/stablecoins?includePrices=true", {
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`DefiLlama stablecoins HTTP ${res.status}`);
  const data = await res.json();
  const list = Array.isArray(data?.peggedAssets) ? data.peggedAssets : [];
  cachedStables = { fetchedAt: Date.now(), list };
  return list;
}

const RWA_COINGECKO_IDS: Record<string, string> = {
  paxg: "pax-gold",
  "pax gold": "pax-gold",
  xaut: "tether-gold",
  "tether gold": "tether-gold",
  wbtc: "wrapped-bitcoin",
  cbbtc: "coinbase-wrapped-btc",
  tbtc: "tbtc",
  steth: "staked-ether",
  wsteth: "wrapped-steth",
  usdy: "ondo-us-dollar-yield",
  ousg: "ousg",
  buidl: "blackrock-usd-institutional-digital-liquidity-fund",
  eurc: "euro-coin",
  rlusd: "ripple-usd",
};

function formatUsd(n: number): string {
  if (!Number.isFinite(n)) return "$0";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  return `$${n.toFixed(2)}`;
}

async function lookupTokenizedAssetFallback(combined: string) {
  const low = combined.toLowerCase();
  const matchedKey = Object.keys(RWA_COINGECKO_IDS).find((k) => new RegExp(`\\b${k}\\b`, "i").test(low));
  if (!matchedKey) return null;
  const cgId = RWA_COINGECKO_IDS[matchedKey];
  const res = await fetch(
    `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(cgId)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`,
    { signal: AbortSignal.timeout(5500), cache: "no-store" }
  ).catch(() => null);
  if (!res || !res.ok) return null;
  const coin = await res.json().catch(() => null);
  if (!coin?.market_data) return null;
  const circ = Number(coin.market_data.circulating_supply || 0);
  const total = Number(coin.market_data.total_supply || 0);
  const price = Number(coin.market_data.current_price?.usd || 0);
  const mcap = Number(coin.market_data.market_cap?.usd || 0);
  const summary =
    `${coin.name} (${String(coin.symbol || "").toUpperCase()}): circulating supply ${circ.toLocaleString("en-US")}, ` +
    `total supply ${total.toLocaleString("en-US")}, market cap ${formatUsd(mcap)}, price $${price.toFixed(4)} via CoinGecko. ` +
    `Issuer custodian proof-of-reserves attestation must be checked directly against the issuer's official report.`;
  return {
    status: "ok",
    symbol: String(coin.symbol || "").toUpperCase(),
    name: coin.name,
    circulating_usd: Number(mcap.toFixed(2)),
    circulating_supply: circ,
    total_supply: total,
    price_usd: price,
    peg_healthy: true,
    custodian_attestation_verified: false,
    summary,
    answer: summary,
    source: "coingecko-api",
    as_of: new Date().toISOString(),
  };
}

async function handleReserve(assetRaw: string, questionRaw: string) {
  const combined = `${assetRaw} ${questionRaw}`.trim();
  const list = await getStablecoins();

  const targetHint = assetRaw.trim().toUpperCase().replace(/^\$/, "");
  let match = targetHint
    ? list.find(
        (x) =>
          String(x.symbol || "").toUpperCase() === targetHint ||
          String(x.name || "").toUpperCase() === targetHint ||
          String(x.name || "").toUpperCase().includes(targetHint)
      )
    : null;

  if (!match && list.length) {
    const sorted = [...list].sort((a, b) => Number(b.circulating?.peggedUSD || 0) - Number(a.circulating?.peggedUSD || 0));
    // Exact symbol/name match first (skip 2-letter English words like "US" unless uppercase ticker matched above)
    match = sorted.find((x) => {
      const sym = String(x.symbol || "").trim();
      const name = String(x.name || "").trim();
      if (sym && sym.length >= 3 && new RegExp(`\\b${sym.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(combined)) return true;
      if (name && name.length >= 4 && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(combined)) return true;
      return false;
    });
  }

  if (!match) {
    const rwa = await lookupTokenizedAssetFallback(combined);
    if (rwa) return NextResponse.json(rwa);

    const summary =
      `No matching stablecoin or tokenized reserve profile found in DefiLlama/CoinGecko for "${combined.slice(0, 80)}". ` +
      `Custodian bank-reserve attestations require verifying the issuer's signed proof-of-reserves report directly.`;
    return NextResponse.json({
      status: "unverified",
      custodian_attestation_verified: false,
      summary,
      answer: summary,
      source: "defillama-stablecoins-api",
      as_of: new Date().toISOString(),
    });
  }

  const circObj = match.circulating || {};
  const circulatingUsd = Number(circObj.peggedUSD || circObj.peggedEUR || Object.values(circObj)[0] || 0);
  const price = Number(match.price ?? 1);
  const pegType = String(match.pegType || "peggedUSD");
  const pegMechanism = String(match.pegMechanism || "unknown");
  const chainEntries = Object.entries(match.chainCirculating || {})
    .map(([chain, obj]: [string, any]) => ({
      chain,
      circulating_usd: Number(obj?.current?.peggedUSD || obj?.current?.peggedEUR || 0),
    }))
    .filter((c) => c.circulating_usd > 0)
    .sort((a, b) => b.circulating_usd - a.circulating_usd)
    .slice(0, 6);

  const pegDeviationBps = Number.isFinite(price) && pegType === "peggedUSD" ? Math.round((price - 1) * 10000) : null;
  const pegHealthy = pegDeviationBps === null ? true : Math.abs(pegDeviationBps) <= 50;
  const topChainsText = chainEntries.slice(0, 3).map((c) => `${c.chain}: ${formatUsd(c.circulating_usd)}`).join(", ");

  const summary =
    `${match.name} (${match.symbol}): live circulating supply ${formatUsd(circulatingUsd)}, ` +
    `peg price $${Number.isFinite(price) ? price.toFixed(4) : "n/a"}${pegDeviationBps !== null ? ` (${pegDeviationBps >= 0 ? "+" : ""}${pegDeviationBps} bps)` : ""}, ` +
    `backing mechanism ${pegMechanism}, peg ${pegHealthy ? "HEALTHY" : "DEVIATED"}. Top chains: ${topChainsText || "n/a"}. ` +
    `Note: On-chain circulating supply is live-verified via DefiLlama; off-chain custodian attestation PDFs must be verified directly with the issuer.`;

  return NextResponse.json({
    status: pegHealthy ? "ok" : "peg_warning",
    symbol: match.symbol,
    name: match.name,
    circulating_usd: Number(circulatingUsd.toFixed(2)),
    circulating_formatted: formatUsd(circulatingUsd),
    price_usd: Number.isFinite(price) ? Number(price.toFixed(5)) : null,
    peg_deviation_bps: pegDeviationBps,
    peg_healthy: pegHealthy,
    peg_type: pegType,
    peg_mechanism: pegMechanism,
    custodian_attestation_verified: false,
    top_chains: chainEntries,
    summary,
    answer: summary,
    source: "defillama-stablecoins-api",
    as_of: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const asset = sp.get("asset") || sp.get("symbol") || sp.get("stablecoin") || sp.get("token") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  if (!asset.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing asset or question parameter." }, { status: 400 });
  }
  try {
    return await handleReserve(asset, q);
  } catch (err: any) {
    console.error("[stable-reserve] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "Stablecoin reserve lookup failed." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const asset = String(body?.asset || body?.symbol || body?.stablecoin || body?.token || "");
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  if (!asset.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing asset or question field." }, { status: 400 });
  }
  try {
    return await handleReserve(asset, q);
  } catch (err: any) {
    console.error("[stable-reserve] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "Stablecoin reserve lookup failed." }, { status: 502 });
  }
}
