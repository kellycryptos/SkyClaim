import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ASX_ALIASES: Record<string, string> = {
  BHP: "BHP",
  CBA: "CBA",
  "COMMONWEALTH BANK": "CBA",
  CSL: "CSL",
  NAB: "NAB",
  "NATIONAL AUSTRALIA BANK": "NAB",
  WBC: "WBC",
  WESTPAC: "WBC",
  ANZ: "ANZ",
  WES: "WES",
  WESFARMERS: "WES",
  MQG: "MQG",
  MACQUARIE: "MQG",
  WOW: "WOW",
  WOOLWORTHS: "WOW",
  FMG: "FMG",
  FORTESCUE: "FMG",
  RIO: "RIO",
  "RIO TINTO": "RIO",
  TLS: "TLS",
  TELSTRA: "TLS",
  WDS: "WDS",
  WOODSIDE: "WDS",
  TCL: "TCL",
  TRANSURBAN: "TCL",
  GMG: "GMG",
  GOODMAN: "GMG",
  WTC: "WTC",
  WISETECH: "WTC",
  XRO: "XRO",
  XERO: "XRO",
  COL: "COL",
  COLES: "COL",
  QAN: "QAN",
  QANTAS: "QAN",
  ALL: "ALL",
  ARISTOCRAT: "ALL",
  STO: "STO",
  SANTOS: "STO",
  NCM: "NCM",
  PLS: "PLS",
  PILBARA: "PLS",
  MIN: "MIN",
  REA: "REA",
  SUN: "SUN",
  QBE: "QBE",
  IAG: "IAG",
  ASX: "ASX",
};

function extractAsxTicker(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const up = s.toUpperCase();
  const direct = up.match(/^([A-Z0-9]{1,6})(?:\.AX)?$/);
  if (direct && ASX_ALIASES[direct[1]]) return ASX_ALIASES[direct[1]];
  if (direct && !["THE", "FOR", "AND", "ASX", "AUD", "PRICE", "STOCK", "SHARE"].includes(direct[1])) {
    return direct[1];
  }
  const axMatch = up.match(/\b([A-Z0-9]{2,5})\.AX\b/);
  if (axMatch) return axMatch[1];
  const paren = up.match(/\((?:ASX[:\s]+)?([A-Z0-9]{2,5})(?:\.AX)?\)/);
  if (paren) return paren[1];
  const colon = up.match(/\bASX[:\s]+([A-Z0-9]{2,5})\b/);
  if (colon) return colon[1];
  for (const [name, sym] of Object.entries(ASX_ALIASES)) {
    if (name.length >= 4 && up.includes(name)) return sym;
  }
  const words = up.match(/\b[A-Z]{3,4}\b/g) || [];
  for (const w of words) {
    if (ASX_ALIASES[w]) return ASX_ALIASES[w];
  }
  return null;
}

async function fetchYahooQuote(yahooSymbol: string) {
  const hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"];
  for (const host of hosts) {
    try {
      const url = `https://${host}/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=5d`;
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
  const ticker = extractAsxTicker(rawInput);
  if (!ticker) {
    return NextResponse.json({ error: "Could not identify a valid ASX ticker symbol." }, { status: 400 });
  }
  const yahooSym = `${ticker}.AX`;
  const hit = await fetchYahooQuote(yahooSym);
  if (!hit) {
    return NextResponse.json({ error: `ASX equity not found: ${yahooSym}` }, { status: 404 });
  }
  const { meta, host } = hit;
  const price = Number(meta.regularMarketPrice);
  const prevClose = typeof meta.chartPreviousClose === "number" ? Number(meta.chartPreviousClose) : (typeof meta.previousClose === "number" ? Number(meta.previousClose) : null);
  const change = prevClose !== null ? Number((price - prevClose).toFixed(4)) : null;
  const changePct = prevClose && prevClose !== 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : null;
  const currency = String(meta.currency || "AUD");
  const asOf = meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : new Date().toISOString();
  const formatted = `${ticker}.AX: ${currency} ${price.toFixed(2)}${changePct !== null ? ` (${changePct >= 0 ? "+" : ""}${changePct}%)` : ""}`;

  return NextResponse.json({
    available: true,
    symbol: yahooSym,
    ticker,
    exchange: meta.exchangeName || "ASX",
    currency,
    price,
    price_aud: currency === "AUD" ? price : null,
    previous_close: prevClose,
    change,
    change_pct: changePct,
    day_high: typeof meta.regularMarketDayHigh === "number" ? meta.regularMarketDayHigh : null,
    day_low: typeof meta.regularMarketDayLow === "number" ? meta.regularMarketDayLow : null,
    volume: typeof meta.regularMarketVolume === "number" ? meta.regularMarketVolume : null,
    market_state: meta.marketState || null,
    signal: formatted,
    verdict: formatted,
    answer: `${formatted} on ASX as of ${asOf}.`,
    reason: `Live Yahoo Finance quote (${host}) for ${yahooSym}.`,
    confidence: 0.99,
    as_of: asOf,
    source: host,
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = sp.get("symbol") || sp.get("ticker") || sp.get("code") || sp.get("query") || sp.get("question") || sp.get("prompt") || "";
  if (!raw.trim()) return NextResponse.json({ error: "Missing required query parameter: symbol" }, { status: 400 });
  try {
    return await handle(raw);
  } catch (err: any) {
    console.error("[app/api/miner/asx-price/route.ts] lookup failed:", err?.message || err);
    return NextResponse.json({ error: "ASX quote lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = String(body?.symbol || body?.ticker || body?.code || body?.query || body?.question || body?.prompt || "");
  if (!raw.trim()) return NextResponse.json({ error: "Missing required field: symbol" }, { status: 400 });
  try {
    return await handle(raw);
  } catch (err: any) {
    console.error("[app/api/miner/asx-price/route.ts] lookup failed:", err?.message || err);
    return NextResponse.json({ error: "ASX quote lookup failed" }, { status: 502 });
  }
}
