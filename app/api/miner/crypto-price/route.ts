import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SYMBOL_TO_CG: Record<string, string> = {
  BTC: "bitcoin",
  BITCOIN: "bitcoin",
  ETH: "ethereum",
  ETHEREUM: "ethereum",
  SOL: "solana",
  SOLANA: "solana",
  USDC: "usd-coin",
  USDT: "tether",
  BNB: "binancecoin",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
  AVAX: "avalanche-2",
  TRX: "tron",
  DOT: "polkadot",
  LINK: "chainlink",
  MATIC: "matic-network",
  POL: "polygon-ecosystem-token",
  ARB: "arbitrum",
  OP: "optimism",
  UNI: "uniswap",
  AAVE: "aave",
  SUI: "sui",
  APT: "aptos",
  TON: "the-open-network",
  NEAR: "near",
  LTC: "litecoin",
  BCH: "bitcoin-cash",
  ATOM: "cosmos",
  FIL: "filecoin",
  MKR: "maker",
  LDO: "lido-dao",
  PEPE: "pepe",
  SHIB: "shiba-inu",
  WIF: "dogwifcoin",
  ENA: "ethena",
  ONDO: "ondo-finance",
  TIA: "celestia",
  SEI: "sei-network",
  INJ: "injective-protocol",
  RENDER: "render-token",
  TAO: "bittensor",
  WLD: "worldcoin-wld",
  STETH: "staked-ether",
  WBTC: "wrapped-bitcoin",
};

function normalizeCoinKey(raw: string): { display: string; llamaKey: string; cgId: string } {
  const s = raw.trim();
  const up = s.toUpperCase();
  if (/^[a-z0-9-]+:0x[0-9a-fA-F]{40}$/i.test(s)) {
    return { display: up, llamaKey: s.toLowerCase(), cgId: "" };
  }
  const cgId = SYMBOL_TO_CG[up] || s.toLowerCase().replace(/\s+/g, "-");
  return { display: up, llamaKey: `coingecko:${cgId}`, cgId };
}

async function queryCryptoPrice(assetRaw: string) {
  const { display, llamaKey, cgId } = normalizeCoinKey(assetRaw);

  try {
    const res = await fetch(`https://coins.llama.fi/prices/current/${encodeURIComponent(llamaKey)}`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      const entry = data?.coins?.[llamaKey];
      if (entry && typeof entry.price === "number") {
        return NextResponse.json({
          asset: assetRaw,
          symbol: entry.symbol || display,
          coin_key: llamaKey,
          price_usd: entry.price,
          confidence: entry.confidence ?? null,
          timestamp: entry.timestamp ?? Math.floor(Date.now() / 1000),
          source: "defillama",
        });
      }
    }
  } catch {}

  if (cgId) {
    const cgRes = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(cgId)}&vs_currencies=usd&include_last_updated_at=true`,
      { signal: AbortSignal.timeout(5000), cache: "no-store" }
    );
    if (cgRes.ok) {
      const cgData = await cgRes.json();
      const hit = cgData?.[cgId];
      if (hit && typeof hit.usd === "number") {
        return NextResponse.json({
          asset: assetRaw,
          symbol: display,
          coin_key: llamaKey,
          price_usd: hit.usd,
          confidence: 0.99,
          timestamp: hit.last_updated_at ?? Math.floor(Date.now() / 1000),
          source: "coingecko",
        });
      }
    }
  }

  return NextResponse.json({ error: `Asset not found: ${assetRaw}` }, { status: 404 });
}

export async function GET(req: NextRequest) {
  const asset = req.nextUrl.searchParams.get("asset") || req.nextUrl.searchParams.get("symbol") || req.nextUrl.searchParams.get("coin") || "";
  if (!asset.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: asset" }, { status: 400 });
  }
  try {
    return await queryCryptoPrice(asset);
  } catch (err: any) {
    console.error("[app/api/miner/crypto-price/route.ts] Crypto price lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Crypto price lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const asset = String(body?.asset || body?.symbol || body?.coin || "");
  if (!asset.trim()) {
    return NextResponse.json({ error: "Missing required field: asset" }, { status: 400 });
  }
  try {
    return await queryCryptoPrice(asset);
  } catch (err: any) {
    console.error("[app/api/miner/crypto-price/route.ts] Crypto price lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Crypto price lookup failed" }, { status: 502 });
  }
}
