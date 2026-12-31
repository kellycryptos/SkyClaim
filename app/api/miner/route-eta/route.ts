import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const LANDMARK_FIXES: Record<string, string> = {
  "o'hare": "O'Hare International Airport, Chicago",
  ohare: "O'Hare International Airport, Chicago",
  ord: "O'Hare International Airport, Chicago",
  jfk: "John F. Kennedy International Airport, New York",
  lga: "LaGuardia Airport, New York",
  ewr: "Newark Liberty International Airport, NJ",
  lax: "Los Angeles International Airport, CA",
  sfo: "San Francisco International Airport, CA",
  lhr: "Heathrow Airport, London",
  heathrow: "Heathrow Airport, London",
  gatwick: "Gatwick Airport, London",
  cdg: "Charles de Gaulle Airport, Paris",
};

function cleanPlace(s: string): string {
  const trimmed = s
    .replace(/^(?:downtown|central|the)\s+/i, "")
    .replace(/\s+(?:right\s+now|today|now|currently|by\s+car|driving|via\s+\w+)$/i, "")
    .replace(/[?,.;!]+$/g, "")
    .trim();
  const key = trimmed.toLowerCase();
  return LANDMARK_FIXES[key] || trimmed;
}

function parseOriginDestination(raw: string): { origin: string; destination: string } | null {
  const clean = raw.replace(/[?!.]+$/g, "").trim();
  const patterns = [
    /\bfrom\s+([^→\->]+?)\s+(?:to|→|->)\s+([A-Za-z0-9\s,.'()\-]{2,70}?)(?:\s+(?:right\s+now|today|now|by\s+car|driving|currently|and\s+(?:which|what)|under\s+current|on\s+traffic|with\s+traffic)\b|$)/i,
    /\bbetween\s+([A-Za-z0-9\s,.'()\-]{2,60}?)\s+and\s+([A-Za-z0-9\s,.'()\-]{2,60}?)(?:\s+(?:right\s+now|today|now|by\s+car|driving|currently)\b|$)/i,
    /\b([A-Za-z0-9\s,.'()\-]{2,50}?)\s*(?:→|->)\s*([A-Za-z0-9\s,.'()\-]{2,50}?)(?:\s+(?:right\s+now|today|now|eta|drive|driving|distance)\b|$)/i,
    /\b(?:drive|driving|route|distance|eta|travel\s+time)\s+(?:from\s+)?([A-Za-z0-9\s,.'()\-]{2,50}?)\s+to\s+([A-Za-z0-9\s,.'()\-]{2,50}?)(?:\s+(?:right\s+now|today|now|currently)\b|$)/i,
  ];
  for (const re of patterns) {
    const m = clean.match(re);
    if (m) {
      const origin = cleanPlace(m[1]);
      const destination = cleanPlace(m[2]);
      if (origin.length >= 2 && destination.length >= 2) return { origin, destination };
    }
  }
  return null;
}

async function geocodeOpenMeteo(place: string) {
  const parts = place.split(",").map((p) => p.trim()).filter(Boolean);
  const query = parts[0] || place;
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`,
    { signal: AbortSignal.timeout(4500), cache: "no-store" }
  ).catch(() => null);
  if (!res || !res.ok) return null;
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
    if (matched) return { label: [matched.name, matched.admin1, matched.country_code].filter(Boolean).join(", "), lat: Number(matched.latitude), lon: Number(matched.longitude) };
  }
  const r = results[0];
  return { label: [r.name, r.admin1, r.country_code].filter(Boolean).join(", "), lat: Number(r.latitude), lon: Number(r.longitude) };
}

async function geocodeNominatim(place: string) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=1`,
    {
      headers: { "User-Agent": "SkyClaimTelegraph/1.0 (https://skyclaimpro.vercel.app)" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    }
  ).catch(() => null);
  if (!res || !res.ok) return null;
  const arr = await res.json().catch(() => []);
  const top = Array.isArray(arr) ? arr[0] : null;
  if (!top) return null;
  const lat = Number(top.lat);
  const lon = Number(top.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const label = String(top.display_name || place).split(",").slice(0, 3).join(",").trim();
  return { label, lat, lon };
}

async function geocode(place: string) {
  // Use Nominatim directly for airports/stations/landmarks, otherwise Open-Meteo first with Nominatim fallback.
  const isLandmark = /\b(airport|station|terminal|bridge|tower|park|port|harbor|harbour|mall|university|hospital|stadium|pier|square|avenue|street|rd|blvd|hwy|intl)\b/i.test(place);
  if (isLandmark) {
    return (await geocodeNominatim(place)) || (await geocodeOpenMeteo(place));
  }
  return (await geocodeOpenMeteo(place)) || (await geocodeNominatim(place));
}

async function handleRoute(originRaw: string, destRaw: string, questionRaw: string) {
  let origin = originRaw.trim() ? cleanPlace(originRaw) : "";
  let destination = destRaw.trim() ? cleanPlace(destRaw) : "";
  if ((!origin || !destination) && questionRaw.trim()) {
    const parsed = parseOriginDestination(questionRaw);
    if (parsed) {
      origin = origin || parsed.origin;
      destination = destination || parsed.destination;
    }
  }
  if (!origin || !destination) {
    const summary = "Unable to extract both origin and destination from the route request.";
    return NextResponse.json({ status: "unparsed", summary, answer: summary, source: "osrm-geocoder" });
  }
  const [oGeo, dGeo] = await Promise.all([geocode(origin), geocode(destination)]);
  if (!oGeo || !dGeo) {
    const missing = [!oGeo ? origin : null, !dGeo ? destination : null].filter(Boolean).join(" and ");
    const summary = `Could not resolve coordinates for ${missing}.`;
    return NextResponse.json({ status: "not_found", summary, answer: summary, source: "osrm-geocoder" });
  }
  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${oGeo.lon},${oGeo.lat};${dGeo.lon},${dGeo.lat}?overview=false`;
  const rRes = await fetch(osrmUrl, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!rRes.ok) {
    return NextResponse.json({ status: "error", error: "Routing service unavailable." }, { status: 502 });
  }
  const rData = await rRes.json();
  const route = rData?.routes?.[0];
  if (!route) {
    const summary = `No driving route found between ${oGeo.label} and ${dGeo.label}.`;
    return NextResponse.json({ status: "not_found", summary, answer: summary, source: "osrm-geocoder" });
  }

  const distKm = Number((Number(route.distance) / 1000).toFixed(2));
  const distMi = Number((distKm * 0.621371).toFixed(2));
  const durMin = Math.round(Number(route.duration) / 60);
  const hours = Math.floor(durMin / 60);
  const mins = durMin % 60;
  const etaText = hours > 0 ? `${hours}h ${mins}m` : `${mins} min`;

  const summary = `Driving route from ${oGeo.label} to ${dGeo.label}: ${etaText} (${durMin} min), ${distKm} km (${distMi} mi) baseline via OSRM (excludes live traffic).`;

  return NextResponse.json({
    status: "ok",
    origin: { label: oGeo.label, latitude: oGeo.lat, longitude: oGeo.lon },
    destination: { label: dGeo.label, latitude: dGeo.lat, longitude: dGeo.lon },
    distance_km: distKm,
    distance_miles: distMi,
    duration_minutes: durMin,
    eta_human: etaText,
    traffic_adjusted: false,
    summary,
    answer: summary,
    source: "osrm-open-meteo-nominatim",
    as_of: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const origin = sp.get("origin") || sp.get("from") || sp.get("start") || "";
  const dest = sp.get("destination") || sp.get("to") || sp.get("end") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  if (!origin && !dest && !q) {
    return NextResponse.json({ status: "error", error: "Missing origin, destination, or question parameter." }, { status: 400 });
  }
  try {
    return await handleRoute(origin, dest, q);
  } catch (err: any) {
    console.error("[route-eta] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "Route ETA lookup failed." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const origin = String(body?.origin || body?.from || body?.start || "");
  const dest = String(body?.destination || body?.to || body?.end || "");
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  if (!origin && !dest && !q) {
    return NextResponse.json({ status: "error", error: "Missing origin, destination, or question field." }, { status: 400 });
  }
  try {
    return await handleRoute(origin, dest, q);
  } catch (err: any) {
    console.error("[route-eta] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "Route ETA lookup failed." }, { status: 502 });
  }
}
