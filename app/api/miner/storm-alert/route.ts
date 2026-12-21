import { NextRequest, NextResponse } from "next/server";
import { geocodeLocation } from "@/lib/miner-geo";

export const dynamic = "force-dynamic";

async function queryStormAlert(location: string) {
  const geo = await geocodeLocation(location);
  if (!geo) {
    return NextResponse.json({ error: `Could not resolve location: ${location}` }, { status: 404 });
  }

  const [nwsRes, omRes] = await Promise.all([
    fetch(`https://api.weather.gov/alerts/active?point=${geo.lat.toFixed(4)},${geo.lon.toFixed(4)}`, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0 (ops@skyclaim.dev)", Accept: "application/geo+json" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }).catch(() => null),
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&current=weather_code,wind_speed_10m,wind_gusts_10m,precipitation&daily=weather_code,wind_gusts_10m_max,precipitation_sum&forecast_days=2&timezone=UTC`,
      { signal: AbortSignal.timeout(5000), cache: "no-store" }
    ).catch(() => null),
  ]);

  let nwsAlerts: Array<{ event: string; severity: string; headline: string; expires: string | null }> = [];
  if (nwsRes && nwsRes.ok) {
    const nj = await nwsRes.json().catch(() => ({}));
    if (Array.isArray(nj.features)) {
      nwsAlerts = nj.features.slice(0, 5).map((f: any) => ({
        event: String(f.properties?.event || "Alert"),
        severity: String(f.properties?.severity || "Unknown"),
        headline: String(f.properties?.headline || f.properties?.event || ""),
        expires: f.properties?.expires || null,
      }));
    }
  }

  let windGustKmh: number | null = null;
  let maxGustNext48hKmh: number | null = null;
  let weatherCode: number | null = null;
  let precipMm: number | null = null;
  if (omRes && omRes.ok) {
    const oj = await omRes.json().catch(() => ({}));
    windGustKmh = oj?.current?.wind_gusts_10m ?? null;
    weatherCode = oj?.current?.weather_code ?? null;
    precipMm = oj?.current?.precipitation ?? null;
    const gusts = Array.isArray(oj?.daily?.wind_gusts_10m_max) ? oj.daily.wind_gusts_10m_max : [];
    if (gusts.length) maxGustNext48hKmh = Math.max(...gusts.map(Number));
  }

  const severeWmo = weatherCode !== null && weatherCode >= 95;
  const highWind = (windGustKmh !== null && windGustKmh >= 65) || (maxGustNext48hKmh !== null && maxGustNext48hKmh >= 75);
  const activeAlert = nwsAlerts.length > 0 || severeWmo || highWind;

  return NextResponse.json({
    location: geo.label,
    latitude: geo.lat,
    longitude: geo.lon,
    storm_alert_active: activeAlert,
    alert_count: nwsAlerts.length,
    alerts: nwsAlerts,
    current_weather_code: weatherCode,
    wind_gusts_kmh: windGustKmh,
    max_gust_48h_kmh: maxGustNext48hKmh,
    current_precipitation_mm: precipMm,
    sources: nwsRes?.ok ? ["noaa-nws", "open-meteo"] : ["open-meteo"],
    checked_at: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const location = req.nextUrl.searchParams.get("location") || req.nextUrl.searchParams.get("city") || "";
  if (!location.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: location" }, { status: 400 });
  }
  try {
    return await queryStormAlert(location);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Storm alert lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const location = String(body?.location || body?.city || "");
  if (!location.trim()) {
    return NextResponse.json({ error: "Missing required field: location" }, { status: 400 });
  }
  try {
    return await queryStormAlert(location);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Storm alert lookup failed" }, { status: 502 });
  }
}
