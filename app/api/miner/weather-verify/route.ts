import { NextRequest, NextResponse } from "next/server";
import { geocodeLocation } from "@/lib/miner-geo";

export const dynamic = "force-dynamic";

const WMO_CODES: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Depositing rime fog",
  51: "Light drizzle",
  53: "Moderate drizzle",
  55: "Dense drizzle",
  61: "Slight rain",
  63: "Moderate rain",
  65: "Heavy rain",
  71: "Slight snow fall",
  73: "Moderate snow fall",
  75: "Heavy snow fall",
  80: "Slight rain showers",
  81: "Moderate rain showers",
  82: "Violent rain showers",
  95: "Thunderstorm",
  96: "Thunderstorm with slight hail",
  99: "Thunderstorm with heavy hail",
};

async function handleVerify(locationRaw: string, dateRaw: string) {
  const location = locationRaw.trim();
  const date = dateRaw.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid date format; expected YYYY-MM-DD." }, { status: 400 });
  }

  const geo = await geocodeLocation(location);
  if (!geo) {
    return NextResponse.json({ error: `Could not geocode '${location}'.` }, { status: 404 });
  }
  const { lat, lon, label: resolvedName } = geo;

  const archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${date}&end_date=${date}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=UTC`;
  let res = await fetch(archiveUrl, {
    headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });

  let data: any = res.ok ? await res.json().catch(() => null) : null;
  let usedUrl = archiveUrl;

  if (!data?.daily?.time?.length || data.daily.temperature_2m_max?.[0] == null) {
    const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&start_date=${date}&end_date=${date}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code&timezone=UTC`;
    res = await fetch(forecastUrl, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (res.ok) {
      data = await res.json().catch(() => null);
      usedUrl = forecastUrl;
    }
  }

  const d = data?.daily;
  if (!d || d.temperature_2m_max?.[0] == null) {
    return NextResponse.json({ error: `No historical observation available for ${resolvedName} on ${date}.` }, { status: 404 });
  }

  const code = Number(d.weather_code?.[0] ?? 0);
  return NextResponse.json({
    location: resolvedName,
    date,
    temp_max_c: Number(d.temperature_2m_max[0]),
    temp_min_c: Number(d.temperature_2m_min?.[0] ?? d.temperature_2m_max[0]),
    precipitation_mm: Number(d.precipitation_sum?.[0] ?? 0),
    condition: WMO_CODES[code] || `WMO code ${code}`,
    source: usedUrl,
  });
}

export async function GET(req: NextRequest) {
  const loc = req.nextUrl.searchParams.get("location") || "";
  const date = req.nextUrl.searchParams.get("date") || "";
  if (!loc.trim() || !date.trim()) {
    return NextResponse.json({ error: "Missing required query params: location, date" }, { status: 400 });
  }
  return handleVerify(loc, date);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const loc = String(body?.location || "");
  const date = String(body?.date || "");
  if (!loc.trim() || !date.trim()) {
    return NextResponse.json({ error: "Missing required fields: location, date" }, { status: 400 });
  }
  return handleVerify(loc, date);
}
