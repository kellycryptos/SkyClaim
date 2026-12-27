import { NextRequest, NextResponse } from "next/server";
import { geocodeLocation } from "@/lib/miner-geo";

export const dynamic = "force-dynamic";

function aqiCategory(aqi: number | null): string {
  if (aqi === null) return "unknown";
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for Sensitive Groups";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";
  return "Hazardous";
}

async function queryAqi(location: string) {
  const geo = await geocodeLocation(location);
  if (!geo) {
    return NextResponse.json({ error: `Could not resolve location: ${location}` }, { status: 404 });
  }
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${geo.lat}&longitude=${geo.lon}&current=us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,ozone`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000), cache: "no-store" });
  if (!res.ok) throw new Error(`Open-Meteo AQI HTTP ${res.status}`);
  const d = await res.json();
  const c = d.current || {};
  const usAqi = typeof c.us_aqi === "number" ? c.us_aqi : null;
  const cat = aqiCategory(usAqi);
  const rawTime = typeof c.time === "string" && c.time ? c.time : new Date().toISOString();
  const obsAt = /[zZ]$|[+-]\d\d:\d\d$/.test(rawTime) ? rawTime : `${rawTime}Z`;

  const summary = `Current observed air quality for ${geo.label} (${obsAt}): US AQI is ${usAqi ?? "unavailable"} (${cat}), European AQI is ${c.european_aqi ?? "n/a"}, PM2.5 is ${c.pm2_5 ?? "n/a"} ug/m3, PM10 is ${c.pm10 ?? "n/a"} ug/m3, ozone is ${c.ozone ?? "n/a"} ug/m3, NO2 is ${c.nitrogen_dioxide ?? "n/a"} ug/m3, CO is ${c.carbon_monoxide ?? "n/a"} ug/m3. Source: Open-Meteo Air Quality.`;

  return NextResponse.json({
    location: geo.label,
    latitude: geo.lat,
    longitude: geo.lon,
    us_aqi: usAqi,
    european_aqi: c.european_aqi ?? null,
    category: cat,
    pm2_5_ugm3: c.pm2_5 ?? null,
    pm10_ugm3: c.pm10 ?? null,
    ozone_ugm3: c.ozone ?? null,
    nitrogen_dioxide_ugm3: c.nitrogen_dioxide ?? null,
    carbon_monoxide_ugm3: c.carbon_monoxide ?? null,
    observed_at: obsAt,
    summary,
    answer: summary,
    source: "open-meteo-air-quality",
  });
}

export async function GET(req: NextRequest) {
  const location =
    req.nextUrl.searchParams.get("location") ||
    req.nextUrl.searchParams.get("city") ||
    req.nextUrl.searchParams.get("question") ||
    req.nextUrl.searchParams.get("query") ||
    "";
  if (!location.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: location" }, { status: 400 });
  }
  try {
    return await queryAqi(location);
  } catch (err: any) {
    console.error("[app/api/miner/air-quality/route.ts] Air quality lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Air quality lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const location = String(body?.location || body?.city || body?.question || body?.query || "");
  if (!location.trim()) {
    return NextResponse.json({ error: "Missing required field: location" }, { status: 400 });
  }
  try {
    return await queryAqi(location);
  } catch (err: any) {
    console.error("[app/api/miner/air-quality/route.ts] Air quality lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Air quality lookup failed" }, { status: 502 });
  }
}
