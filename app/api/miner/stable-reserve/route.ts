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

function formatUsd(n: number): string {
  if (!Number.isFinite(n)) return "$0";
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
  return `$${n.toFixed(2)}`;
}

async function handleReserve(assetRaw: string, questionRaw: string) {
  const combined = `${assetRaw} ${questionRaw}`.trim();
  const list = await getStablecoins();
  if (!list.length) {
    return NextResponse.json({ status: "error", error: "Stablecoin feed empty." }, { status: 502 });
  }

  const targetHint = assetRaw.trim().toUpperCase();
  let match = targetHint
    ? list.find((x) => String(x.symbol || "").toUpperCase() === targetHint || String(x.name || "").toUpperCase() === targetHint)
    : null;

  if (!match) {
    // Search longest symbol/name appearing in the query (e.g. USDC, USDT, USDe, PYUSD, DAI, FDUSD).
    const sorted = [...list].sort((a, b) => Number(b.circulating?.peggedUSD || 0) - Number(a.circulating?.peggedUSD || 0));
    match = sorted.find((x) => {
      const sym = String(x.symbol || "").trim();
      const name = String(x.name || "").trim();
      if (sym && sym.length >= 3 && new RegExp(`\\b${sym.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(combined)) return true;
      if (name && name.length >= 4 && new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(combined)) return true;
      return false;
    });
  }

  if (!match) {
    return NextResponse.json(
      { status: "not_found", summary: `No stablecoin reserve profile matched "${combined.slice(0, 60)}".` },
      { status: 404 }
    );
  }

  const circulatingUsd = Number(match.circulating?.peggedUSD || 0);
  const price = Number(match.price ?? 1);
  const pegType = String(match.pegType || "peggedUSD");
  const pegMechanism = String(match.pegMechanism || "unknown");
  const chainEntries = Object.entries(match.chainCirculating || {})
    .map(([chain, obj]: [string, any]) => ({
      chain,
      circulating_usd: Number(obj?.current?.peggedUSD || 0),
    }))
    .filter((c) => c.circulating_usd > 0)
    .sort((a, b) => b.circulating_usd - a.circulating_usd)
    .slice(0, 6);

  const pegDeviationBps = Number.isFinite(price) && pegType === "peggedUSD" ? Math.round((price - 1) * 10000) : null;
  const pegHealthy = pegDeviationBps === null ? true : Math.abs(pegDeviationBps) <= 50;
  const topChainsText = chainEntries.slice(0, 3).map((c) => `${c.chain}: ${formatUsd(c.circulating_usd)}`).join(", ");

  const summary =
    `${match.name} (${match.symbol}) live supply attestation data: circulating ${formatUsd(circulatingUsd)}, ` +
    `peg price $${Number.isFinite(price) ? price.toFixed(4) : "n/a"}${pegDeviationBps !== null ? ` (${pegDeviationBps >= 0 ? "+" : ""}${pegDeviationBps} bps)` : ""}, ` +
    `mechanism ${pegMechanism}. Top chains: ${topChainsText || "n/a"}. ` +
    `Note: DefiLlama tracks on-chain circulating supply and market peg; custodian bank-attestation PDFs must be verified directly with the issuer.`;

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
