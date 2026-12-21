import { NextRequest, NextResponse } from "next/server";
import { geocodeLocation } from "@/lib/miner-geo";

export const dynamic = "force-dynamic";

const AIRPORT_TO_ICAO: Record<string, string> = {
  JFK: "KJFK",
  ORD: "KORD",
  BOS: "KBOS",
  EWR: "KEWR",
  LGA: "KLGA",
  LAX: "KLAX",
  SFO: "KSFO",
  IAD: "KIAD",
  MIA: "KMIA",
  ATL: "KATL",
  DFW: "KDFW",
  DEN: "KDEN",
  SEA: "KSEA",
  LHR: "EGLL",
  CDG: "LFPG",
  FRA: "EDDF",
  AMS: "EHAM",
  MAD: "LEMD",
  DUB: "EIDW",
  FCO: "LIRF",
  DXB: "OMDB",
  SIN: "WSSS",
  HND: "RJTT",
  NRT: "RJAA",
};

async function resolveTemperature(locationRaw: string) {
  const location = locationRaw.trim();
  const upper = location.toUpperCase();

  // 1. Direct airport code -> live NOAA/AviationWeather METAR temperature
  const maybeIcao =
    AIRPORT_TO_ICAO[upper] || (/^[A-Z]{4}$/.test(upper) ? upper : null);

  if (maybeIcao) {
    try {
      const res = await fetch(
        `https://aviationweather.gov/api/data/metar?ids=${maybeIcao}&format=json`,
        {
          headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
          signal: AbortSignal.timeout(4500),
          cache: "no-store",
        }
      );
      if (res.ok) {
        const data = await res.json().catch(() => []);
        if (Array.isArray(data) && data.length > 0 && typeof data[0]?.temp === "number") {
          return NextResponse.json({
            location,
            icao: maybeIcao,
            temperature_c: Number(data[0].temp),
            unit: "degrees Celsius",
            observed_at: data[0].reportTime || new Date().toISOString(),
            source: "https://aviationweather.gov/api/data/metar",
          });
        }
      }
    } catch {}

    if (maybeIcao.startsWith("K")) {
      try {
        const nwsRes = await fetch(
          `https://api.weather.gov/stations/${maybeIcao}/observations/latest`,
          {
            headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
            signal: AbortSignal.timeout(4500),
            cache: "no-store",
          }
        );
        if (nwsRes.ok) {
          const nws = await nwsRes.json().catch(() => ({}));
          const t = nws?.properties?.temperature?.value;
          if (typeof t === "number") {
            return NextResponse.json({
              location,
              icao: maybeIcao,
              temperature_c: Number(t),
              unit: "degrees Celsius",
              observed_at: nws?.properties?.timestamp || new Date().toISOString(),
              source: `https://api.weather.gov/stations/${maybeIcao}/observations/latest`,
            });
          }
        }
      } catch {}
    }
  }

  // 2. Direct lat,lon coordinates or city geocoding -> Open-Meteo
  const geo = await geocodeLocation(location);
  if (!geo) {
    return NextResponse.json(
      { error: `Could not geocode location '${location}'.` },
      { status: 404 }
    );
  }
  const { lat, lon, label: resolvedName } = geo;

  const wxRes = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m`,
    {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }
  );
  if (!wxRes.ok) {
    return NextResponse.json({ error: "Upstream Open-Meteo forecast error." }, { status: 502 });
  }
  const wxData = await wxRes.json();
  const temp = wxData?.current?.temperature_2m;
  if (typeof temp !== "number") {
    return NextResponse.json({ error: "Temperature reading missing from Open-Meteo." }, { status: 502 });
  }

  return NextResponse.json({
    location: resolvedName,
    latitude: lat,
    longitude: lon,
    temperature_c: Number(temp),
    unit: "degrees Celsius",
    observed_at: wxData?.current?.time || new Date().toISOString(),
    source: "https://api.open-meteo.com/v1/forecast",
  });
}

export async function GET(req: NextRequest) {
  const loc = req.nextUrl.searchParams.get("location") || "";
  if (!loc.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: location" }, { status: 400 });
  }
  return resolveTemperature(loc);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const loc = String(body?.location || "");
  if (!loc.trim()) {
    return NextResponse.json({ error: "Missing required field: location" }, { status: 400 });
  }
  return resolveTemperature(loc);
}
