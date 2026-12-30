import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const US_ALIASES: Record<string, string> = {
  APPLE: "AAPL",
  MICROSOFT: "MSFT",
  ALPHABET: "GOOGL",
  GOOGLE: "GOOGL",
  AMAZON: "AMZN",
  NVIDIA: "NVDA",
  META: "META",
  FACEBOOK: "META",
  TESLA: "TSLA",
  BERKSHIRE: "BRK-B",
  JPMORGAN: "JPM",
  VISA: "V",
  MASTERCARD: "MA",
  NETFLIX: "NFLX",
  BROADCOM: "AVGO",
  ORACLE: "ORCL",
  AMD: "AMD",
  INTEL: "INTC",
  QUALCOMM: "QCOM",
  ADOBE: "ADBE",
  SALESFORCE: "CRM",
  PALANTIR: "PLTR",
  COINBASE: "COIN",
  ROBINHOOD: "HOOD",
  UBER: "UBER",
  AIRBNB: "ABNB",
  SHOPIFY: "SHOP",
  SPOTIFY: "SPOT",
  WALMART: "WMT",
  COSTCO: "COST",
  EXXON: "XOM",
  CHEVRON: "CVX",
  DISNEY: "DIS",
  BOEING: "BA",
  FORD: "F",
  IBM: "IBM",
  CISCO: "CSCO",
  PAYPAL: "PYPL",
  MICROSTRATEGY: "MSTR",
  STRATEGY: "MSTR",
};

const STOP_TICKERS = new Set(["THE", "FOR", "AND", "USD", "USA", "NOW", "WHAT", "PRICE", "STOCK", "SHARE", "CURRENT", "OF", "IS", "IN", "TODAY", "AT", "NYSE", "NASDAQ", "QUOTE", "CHECK", "GET", "TELL", "ME", "HOW", "MUCH"]);

function extractUsTicker(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const up = s.toUpperCase();
  if (/^[A-Z]{1,5}(?:[.-][A-Z]{1,2})?$/.test(up) && !STOP_TICKERS.has(up)) {
    return up.replace(".", "-");
  }
  const dollar = up.match(/\$([A-Z]{1,5})\b/);
  if (dollar) return dollar[1];
  const paren = up.match(/\((?:NYSE|NASDAQ|AMEX)?[:\s]*([A-Z]{1,5}(?:[.-][A-Z]{1,2})?)\)/);
  if (paren && !STOP_TICKERS.has(paren[1])) return paren[1].replace(".", "-");
  const exch = up.match(/\b(?:NYSE|NASDAQ|AMEX)[:\s]+([A-Z]{1,5}(?:[.-][A-Z]{1,2})?)\b/);
  if (exch) return exch[1].replace(".", "-");
  for (const [name, sym] of Object.entries(US_ALIASES)) {
    if (up.includes(name)) return sym;
  }
  const tokens = up.match(/\b[A-Z]{1,5}\b/g) || [];
  const rawTokens = s.match(/\b[A-Z]{1,5}\b/g) || [];
  for (const t of rawTokens) {
    if (!STOP_TICKERS.has(t) && t.length >= 2) return t;
  }
  for (const t of tokens) {
    if (US_ALIASES[t]) return US_ALIASES[t];
  }
  return null;
}

async function fetchYahooQuote(symbol: string) {
  for (const host of ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
      const res = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 SkyClaim/1.0", Accept: "application/json" },
        signal: AbortSignal.timeout(5500),
        cache: "no-store",
      });
      if (!res.ok) continue;
      const data = await res.json();
      const meta = data?.chart?.result?.[0]?.meta;
      if (meta && typeof meta.regularMarketPrice === "number") {
        return { meta, host };
      }
    } catch {}
  }
  return null;
}

async function handle(rawInput: string) {
  const symbol = extractUsTicker(rawInput);
  if (!symbol) {
    return NextResponse.json({ error: "Could not identify a valid US equity ticker." }, { status: 400 });
  }
  const hit = await fetchYahooQuote(symbol);
  if (!hit) {
    return NextResponse.json({ error: `US equity not found: ${symbol}` }, { status: 404 });
  }
  const { meta, host } = hit;
  const price = Number(meta.regularMarketPrice);
  const prevClose = typeof meta.chartPreviousClose === "number" ? Number(meta.chartPreviousClose) : (typeof meta.previousClose === "number" ? Number(meta.previousClose) : null);
  const change = prevClose !== null ? Number((price - prevClose).toFixed(4)) : null;
  const changePct = prevClose && prevClose !== 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : null;
  const currency = String(meta.currency || "USD");
  const asOf = meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : new Date().toISOString();
  const formatted = `${meta.symbol || symbol}: ${currency} $${price.toFixed(2)}${changePct !== null ? ` (${changePct >= 0 ? "+" : ""}${changePct}%)` : ""}`;

  return NextResponse.json({
    available: true,
    symbol: meta.symbol || symbol,
    ticker: symbol,
    exchange: meta.fullExchangeName || meta.exchangeName || "US",
    currency,
    price,
    price_usd: currency === "USD" ? price : null,
    previous_close: prevClose,
    change,
    change_pct: changePct,
    day_high: typeof meta.regularMarketDayHigh === "number" ? meta.regularMarketDayHigh : null,
    day_low: typeof meta.regularMarketDayLow === "number" ? meta.regularMarketDayLow : null,
    volume: typeof meta.regularMarketVolume === "number" ? meta.regularMarketVolume : null,
    market_state: meta.marketState || null,
    verdict: formatted,
    signal: formatted,
    answer: `${formatted} (${meta.fullExchangeName || meta.exchangeName || "US"}) as of ${asOf}.`,
    reason: `Live Yahoo Finance quote (${host}) for ${symbol}.`,
    confidence: 0.99,
    as_of: asOf,
    source: host,
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = sp.get("symbol") || sp.get("ticker") || sp.get("asset") || sp.get("query") || sp.get("question") || sp.get("prompt") || "";
  if (!raw.trim()) return NextResponse.json({ error: "Missing required query parameter: symbol" }, { status: 400 });
  try {
    return await handle(raw);
  } catch (err: any) {
    console.error("[app/api/miner/stock-price/route.ts] lookup failed:", err?.message || err);
    return NextResponse.json({ error: "US equity quote lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = String(body?.symbol || body?.ticker || body?.asset || body?.query || body?.question || body?.prompt || "");
  if (!raw.trim()) return NextResponse.json({ error: "Missing required field: symbol" }, { status: 400 });
  try {
    return await handle(raw);
  } catch (err: any) {
    console.error("[app/api/miner/stock-price/route.ts] lookup failed:", err?.message || err);
    return NextResponse.json({ error: "US equity quote lookup failed" }, { status: 502 });
  }
}
