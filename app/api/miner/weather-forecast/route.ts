import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function extractLocation(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  // Strip common forecast question wrappers.
  const patterns = [
    /\bforecast\s+(?:for|in|at|of)\s+([A-Za-z][A-Za-z\s,.'-]{1,60}?)(?:\s+(?:over|for|next|in|this|tomorrow|today|including|with)\b|[?.!]|$)/i,
    /\bweather\s+(?:forecast\s+)?(?:in|for|at)\s+([A-Za-z][A-Za-z\s,.'-]{1,60}?)(?:\s+(?:over|for|next|tomorrow|today|this|including|with)\b|[?.!]|$)/i,
    /\bin\s+([A-Za-z][A-Za-z\s,.'-]{1,60}?)(?:\s+(?:over|for|next|tomorrow|today|this|including|with)\b|[?.!]|$)/i,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1].trim().length >= 2) return m[1].trim().replace(/[,.]+$/, "");
  }
  return s.replace(/[?.!]+$/, "").slice(0, 60).trim();
}

function parseDays(raw: string, explicitDays: number | null): number {
  if (explicitDays && Number.isFinite(explicitDays)) {
    return Math.min(7, Math.max(1, Math.round(explicitDays)));
  }
  if (/\b(?:24\s*-?\s*h|next\s+day|tomorrow|1\s*-?\s*day)\b/i.test(raw)) return 2;
  const dm = raw.match(/\b(\d+)\s*-?\s*day/i);
  if (dm) return Math.min(7, Math.max(1, Number(dm[1])));
  if (/\bweek|7\s*-?\s*day/i.test(raw)) return 7;
  return 3;
}

async function geocodePlace(place: string) {
  const parts = place.split(",").map((p) => p.trim()).filter(Boolean);
  const query = parts[0] || place;
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "no-store" });
  if (!res.ok) return null;
  const data = await res.json();
  const results: any[] = Array.isArray(data?.results) ? data.results : [];
  if (!results.length) return null;
  if (parts.length > 1) {
    const hint = parts.slice(1).join(" ").toLowerCase();
    const matched = results.find(
      (r) =>
        String(r.country || "").toLowerCase().includes(hint) ||
        String(r.country_code || "").toLowerCase() === hint ||
        String(r.admin1 || "").toLowerCase().includes(hint)
    );
    if (matched) return matched;
  }
  return results[0];
}

async function handleForecast(locationRaw: string, questionRaw: string, daysRaw: number | null) {
  const raw = `${locationRaw} ${questionRaw}`.trim();
  const place = locationRaw.trim() ? extractLocation(locationRaw) : extractLocation(questionRaw);
  if (!place || place.length < 2) {
    return NextResponse.json({ status: "error", error: "Could not identify a resolvable location." }, { status: 400 });
  }
  const geo = await geocodePlace(place);
  if (!geo) {
    return NextResponse.json(
      { status: "not_found", location: place, summary: `No resolvable location found for "${place}".` },
      { status: 404 }
    );
  }
  const days = parseDays(raw, daysRaw);
  const fUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,weather_code` +
    `&forecast_days=${days}&timezone=auto`;
  const fRes = await fetch(fUrl, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!fRes.ok) {
    return NextResponse.json({ status: "error", error: "Upstream weather forecast unavailable." }, { status: 502 });
  }
  const fc = await fRes.json();
  const d = fc?.daily || {};
  const dates: string[] = Array.isArray(d.time) ? d.time : [];
  const daily = dates.map((date, i) => ({
    date,
    temp_min_c: d.temperature_2m_min?.[i] ?? null,
    temp_max_c: d.temperature_2m_max?.[i] ?? null,
    precip_prob_pct: d.precipitation_probability_max?.[i] ?? null,
    precip_mm: d.precipitation_sum?.[i] ?? null,
    wind_max_kmh: d.wind_speed_10m_max?.[i] ?? null,
    weather_code: d.weather_code?.[i] ?? null,
  }));

  const label = [geo.name, geo.admin1, geo.country].filter(Boolean).join(", ");
  const lines = daily
    .map(
      (x) =>
        `${x.date}: ${x.temp_min_c}..${x.temp_max_c}C, precip ${x.precip_prob_pct ?? 0}% (${x.precip_mm ?? 0}mm), wind ${x.wind_max_kmh ?? 0} km/h`
    )
    .join("; ");
  const summary = `Open-Meteo ${days}-day forecast for ${label} (${fc.timezone || "UTC"}): ${lines}.`;

  return NextResponse.json({
    status: "ok",
    location: label,
    latitude: geo.latitude,
    longitude: geo.longitude,
    timezone: fc.timezone || "UTC",
    forecast_days: days,
    daily,
    summary,
    answer: summary,
    source: "open-meteo-forecast",
    as_of: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const loc = sp.get("location") || sp.get("city") || sp.get("place") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  const days = sp.get("days") ? Number(sp.get("days")) : null;
  if (!loc.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing location or question parameter." }, { status: 400 });
  }
  try {
    return await handleForecast(loc, q, days);
  } catch (err: any) {
    console.error("[weather-forecast] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "Weather forecast lookup failed." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const loc = String(body?.location || body?.city || body?.place || "");
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  const days = body?.days !== undefined ? Number(body.days) : null;
  if (!loc.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing location or question field." }, { status: 400 });
  }
  try {
    return await handleForecast(loc, q, days);
  } catch (err: any) {
    console.error("[weather-forecast] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "Weather forecast lookup failed." }, { status: 502 });
  }
}
