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

function normalizeDate(raw: string): string | null {
  const s = raw.trim();
  const isoMatch = s.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];
  if (/yesterday/i.test(s)) {
    const d = new Date(Date.now() - 86_400_000);
    return d.toISOString().slice(0, 10);
  }
  if (/today/i.test(s)) {
    return new Date().toISOString().slice(0, 10);
  }
  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return null;
}

async function handleVerify(locationRaw: string, dateRaw: string) {
  const location = locationRaw.trim();
  const date = normalizeDate(dateRaw);
  if (!date) {
    return NextResponse.json({ error: "Invalid date format; expected YYYY-MM-DD." }, { status: 400 });
  }

  const geo = await geocodeLocation(location);
  if (!geo) {
    return NextResponse.json({ error: `Could not geocode '${location}'.` }, { status: 404 });
  }
  const { lat, lon, label: resolvedName } = geo;

  const dailyFields = "temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,wind_speed_10m_max,wind_gusts_10m_max";
  const archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${date}&end_date=${date}&daily=${dailyFields}&timezone=UTC`;
  let res = await fetch(archiveUrl, {
    headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
    signal: AbortSignal.timeout(6500),
    cache: "no-store",
  }).catch(() => null);

  let data: any = res?.ok ? await res.json().catch(() => null) : null;
  let usedUrl = archiveUrl;

  if (!data?.daily?.time?.length || data.daily.temperature_2m_max?.[0] == null) {
    const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&start_date=${date}&end_date=${date}&daily=${dailyFields}&timezone=UTC`;
    res = await fetch(forecastUrl, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(6500),
      cache: "no-store",
    }).catch(() => null);
    if (res?.ok) {
      data = await res.json().catch(() => null);
      usedUrl = forecastUrl;
    }
  }

  const d = data?.daily;
  if (!d || d.temperature_2m_max?.[0] == null) {
    return NextResponse.json({ error: `No historical observation available for ${resolvedName} on ${date}.` }, { status: 404 });
  }

  const code = Number(d.weather_code?.[0] ?? 0);
  const condition = WMO_CODES[code] || `WMO code ${code}`;
  const tempMax = Number(d.temperature_2m_max[0]);
  const tempMin = Number(d.temperature_2m_min?.[0] ?? tempMax);
  const precipMm = Number(d.precipitation_sum?.[0] ?? 0);
  const windMaxKmh = d.wind_speed_10m_max?.[0] != null ? Number(d.wind_speed_10m_max[0]) : null;
  const gustMaxKmh = d.wind_gusts_10m_max?.[0] != null ? Number(d.wind_gusts_10m_max[0]) : null;

  const windNote = windMaxKmh !== null ? `, max wind ${windMaxKmh} km/h${gustMaxKmh !== null ? ` (gusts ${gustMaxKmh} km/h)` : ""}` : "";
  const answer = `Observed weather record for ${resolvedName} on ${date}: ${condition}. High ${tempMax}°C, low ${tempMin}°C, total precipitation ${precipMm} mm${windNote}. Source: Open-Meteo (${usedUrl.includes("archive-api") ? "ERA5/Archive" : "Forecast/Recent Observations"}).`;

  return NextResponse.json({
    location: resolvedName,
    date,
    temp_max_c: tempMax,
    temp_min_c: tempMin,
    precipitation_mm: precipMm,
    wind_max_kmh: windMaxKmh,
    wind_gusts_max_kmh: gustMaxKmh,
    condition,
    answer,
    summary: answer,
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
