import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function handleFx(fromRaw: string, toRaw: string, amountRaw: number) {
  const from = fromRaw.trim().toUpperCase();
  const to = toRaw.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) {
    return NextResponse.json({ error: "Invalid ISO-4217 currency code(s)." }, { status: 400 });
  }
  if (!Number.isFinite(amountRaw) || amountRaw <= 0) {
    return NextResponse.json({ error: "Amount must be a positive number." }, { status: 400 });
  }
  if (from === to) {
    return NextResponse.json({
      base: from,
      currency: to,
      from_currency: from,
      to_currency: to,
      amount: amountRaw,
      rate: 1,
      converted_amount: amountRaw,
      date: new Date().toISOString().slice(0, 10),
      source: "https://api.frankfurter.app/latest",
    });
  }

  const sources = [
    async () => {
      const url = `https://api.frankfurter.app/latest?from=${from}&to=${to}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
        signal: AbortSignal.timeout(3500),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rate = data?.rates?.[to];
      if (typeof rate !== "number") throw new Error("missing rate");
      return { rate, date: data.date || new Date().toISOString().slice(0, 10), url };
    },
    async () => {
      const url = `https://api.frankfurter.dev/v1/latest?base=${from}&symbols=${to}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
        signal: AbortSignal.timeout(3500),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rate = data?.rates?.[to];
      if (typeof rate !== "number") throw new Error("missing rate");
      return { rate, date: data.date || new Date().toISOString().slice(0, 10), url };
    },
    async () => {
      const url = `https://open.er-api.com/v6/latest/${from}`;
      const res = await fetch(url, {
        headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const rate = data?.rates?.[to];
      if (typeof rate !== "number") throw new Error("missing rate");
      return { rate, date: new Date().toISOString().slice(0, 10), url };
    },
  ];

  let missingRateSeen = false;
  for (const fn of sources) {
    try {
      const { rate, date, url } = await fn();
      return NextResponse.json({
        base: from,
        currency: to,
        from_currency: from,
        to_currency: to,
        amount: amountRaw,
        rate,
        converted_amount: Number((amountRaw * rate).toFixed(6)),
        date,
        source: url,
      });
    } catch (e) {
      const msg = (e as Error)?.message || "";
      if (msg.includes("HTTP 404") || msg.includes("missing rate")) {
        missingRateSeen = true;
      }
    }
  }

  return NextResponse.json(
    { error: `Unknown or unsupported currency pair: ${from}/${to}.` },
    { status: missingRateSeen ? 404 : 502 }
  );
}

export async function GET(req: NextRequest) {
  const from = req.nextUrl.searchParams.get("from_currency") || req.nextUrl.searchParams.get("base") || "USD";
  const to = req.nextUrl.searchParams.get("to_currency") || req.nextUrl.searchParams.get("currency") || "";
  const amount = Number(req.nextUrl.searchParams.get("amount") || "1");
  if (!to.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: currency or to_currency" }, { status: 400 });
  }
  return handleFx(from, to, amount);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const from = String(body?.from_currency || body?.base || "USD");
  const to = String(body?.to_currency || body?.currency || "");
  const amount = Number(body?.amount ?? 1);
  if (!to.trim()) {
    return NextResponse.json({ error: "Missing required field: currency or to_currency" }, { status: 400 });
  }
  return handleFx(from, to, amount);
}
