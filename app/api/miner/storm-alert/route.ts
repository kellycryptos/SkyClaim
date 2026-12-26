import { NextRequest, NextResponse } from "next/server";
import { geocodeLocation } from "@/lib/miner-geo";

export const dynamic = "force-dynamic";

async function queryStormAlert(location: string, windowHours = 24) {
  const geo = await geocodeLocation(location);
  if (!geo) {
    return NextResponse.json({ error: `Could not resolve location: ${location}` }, { status: 404 });
  }

  const boundedHours = Math.max(1, Math.min(240, Math.round(windowHours || 24)));
  const forecastDays = Math.max(2, Math.min(10, Math.ceil(boundedHours / 24)));

  const [nwsRes, omRes] = await Promise.all([
    fetch(`https://api.weather.gov/alerts/active?point=${geo.lat.toFixed(4)},${geo.lon.toFixed(4)}`, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0 (ops@skyclaim.dev)", Accept: "application/geo+json" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    }).catch(() => null),
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${geo.lat}&longitude=${geo.lon}&current=weather_code,wind_speed_10m,wind_gusts_10m,precipitation&daily=weather_code,wind_gusts_10m_max,precipitation_sum&forecast_days=${forecastDays}&timezone=UTC`,
      { signal: AbortSignal.timeout(6500), cache: "no-store" }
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
  let maxGustWindowKmh = 0;
  let weatherCode: number | null = null;
  let precipMm = 0;
  if (omRes && omRes.ok) {
    const oj = await omRes.json().catch(() => ({}));
    windGustKmh = oj?.current?.wind_gusts_10m ?? null;
    weatherCode = oj?.current?.weather_code ?? null;
    const gusts = Array.isArray(oj?.daily?.wind_gusts_10m_max) ? oj.daily.wind_gusts_10m_max.map(Number) : [];
    const precips = Array.isArray(oj?.daily?.precipitation_sum) ? oj.daily.precipitation_sum.map(Number) : [];
    maxGustWindowKmh = gusts.length ? Math.max(Number(windGustKmh || 0), ...gusts) : Number(windGustKmh || 0);
    precipMm = precips.length ? Number(precips.reduce((a: number, b: number) => a + b, 0).toFixed(2)) : Number(oj?.current?.precipitation || 0);
  }

  const severeWmo = weatherCode !== null && weatherCode >= 95;
  const highWind = (windGustKmh !== null && windGustKmh >= 65) || maxGustWindowKmh >= 75;
  const activeAlert = nwsAlerts.length > 0 || severeWmo || highWind;

  let riskScore = 0.05;
  if (maxGustWindowKmh >= 100) riskScore += 0.45;
  else if (maxGustWindowKmh >= 75) riskScore += 0.3;
  else if (maxGustWindowKmh >= 50) riskScore += 0.15;
  if (precipMm >= 50) riskScore += 0.3;
  else if (precipMm >= 15) riskScore += 0.12;
  if (severeWmo) riskScore += 0.3;
  if (nwsAlerts.some((a) => /Extreme|Severe/i.test(a.severity))) riskScore += 0.45;
  else if (nwsAlerts.length > 0) riskScore += 0.25;
  riskScore = Number(Math.min(1, Math.max(0, riskScore)).toFixed(4));

  const riskLevel = riskScore >= 0.75 ? "SEVERE" : riskScore >= 0.5 ? "HIGH" : riskScore >= 0.25 ? "MODERATE" : "LOW";
  const alertSummary = nwsAlerts.length
    ? nwsAlerts.map((a) => `${a.event} (${a.severity})`).join("; ")
    : "No active NOAA NWS severe storm alerts";
  const answer = `Storm assessment for ${geo.label} over ${boundedHours} hours: risk level ${riskLevel} (score ${riskScore}), storm_alert_active=${activeAlert}. ${alertSummary}. Peak forecasted wind gust: ${Number(maxGustWindowKmh.toFixed(2))} km/h; cumulative precipitation: ${precipMm} mm.`;

  return NextResponse.json({
    location: geo.label,
    latitude: geo.lat,
    longitude: geo.lon,
    risk_score: riskScore,
    risk_level: riskLevel,
    peak_gust_kmh: Number(maxGustWindowKmh.toFixed(2)),
    precipitation_mm: precipMm,
    window: `${boundedHours} hours`,
    storm_alert_active: activeAlert,
    alert_count: nwsAlerts.length,
    alerts: nwsAlerts,
    current_weather_code: weatherCode,
    wind_gusts_kmh: windGustKmh,
    max_gust_48h_kmh: Number(maxGustWindowKmh.toFixed(2)),
    current_precipitation_mm: precipMm,
    answer,
    summary: answer,
    sources: nwsRes?.ok ? ["noaa-nws", "open-meteo"] : ["open-meteo"],
    checked_at: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const location =
    req.nextUrl.searchParams.get("location") ||
    req.nextUrl.searchParams.get("city") ||
    req.nextUrl.searchParams.get("question") ||
    "";
  const windowHours = Number(req.nextUrl.searchParams.get("window_hours") || "24");
  if (!location.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: location" }, { status: 400 });
  }
  try {
    return await queryStormAlert(location, windowHours);
  } catch (err: any) {
    console.error("[app/api/miner/storm-alert/route.ts] Storm alert lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Storm alert lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const location = String(body?.location || body?.city || body?.question || "");
  const windowHours = Number(body?.window_hours || 24);
  if (!location.trim()) {
    return NextResponse.json({ error: "Missing required field: location" }, { status: 400 });
  }
  try {
    return await queryStormAlert(location, windowHours);
  } catch (err: any) {
    console.error("[app/api/miner/storm-alert/route.ts] Storm alert lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Storm alert lookup failed" }, { status: 502 });
  }
}
