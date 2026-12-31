import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function parseOriginDestination(raw: string): { origin: string; destination: string } | null {
  const clean = raw.replace(/[?.!]+$/g, "").trim();
  const patterns = [
    /\bfrom\s+([A-Za-z0-9\s,.'-]{2,60}?)\s+to\s+([A-Za-z0-9\s,.'-]{2,60}?)(?:\s+(?:right\s+now|today|now|by\s+car|driving|currently|and\s+which)\b|$)/i,
    /\bbetween\s+([A-Za-z0-9\s,.'-]{2,60}?)\s+and\s+([A-Za-z0-9\s,.'-]{2,60}?)(?:\s+(?:right\s+now|today|now|by\s+car|driving)\b|$)/i,
  ];
  for (const re of patterns) {
    const m = clean.match(re);
    if (m) {
      return {
        origin: m[1].replace(/^downtown\s+/i, "").trim(),
        destination: m[2].replace(/\s+airport$/i, " Airport").trim(),
      };
    }
  }
  return null;
}

async function geocode(place: string) {
  const parts = place.split(",").map((p) => p.trim()).filter(Boolean);
  const query = parts[0] || place;
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=5&language=en&format=json`,
    { signal: AbortSignal.timeout(5000), cache: "no-store" }
  );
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

async function handleRoute(originRaw: string, destRaw: string, questionRaw: string) {
  let origin = originRaw.trim();
  let destination = destRaw.trim();
  if ((!origin || !destination) && questionRaw.trim()) {
    const parsed = parseOriginDestination(questionRaw);
    if (parsed) {
      origin = origin || parsed.origin;
      destination = destination || parsed.destination;
    }
  }
  if (!origin || !destination) {
    return NextResponse.json(
      { status: "error", error: "Provide both origin and destination (or a 'from X to Y' question)." },
      { status: 400 }
    );
  }
  const [oGeo, dGeo] = await Promise.all([geocode(origin), geocode(destination)]);
  if (!oGeo || !dGeo) {
    return NextResponse.json(
      { status: "not_found", summary: `Could not geocode ${!oGeo ? origin : destination}${!oGeo && !dGeo ? ` or ${destination}` : ""}.` },
      { status: 404 }
    );
  }
  const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${oGeo.longitude},${oGeo.latitude};${dGeo.longitude},${dGeo.latitude}?overview=false`;
  const rRes = await fetch(osrmUrl, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!rRes.ok) {
    return NextResponse.json({ status: "error", error: "Routing service unavailable." }, { status: 502 });
  }
  const rData = await rRes.json();
  const route = rData?.routes?.[0];
  if (!route) {
    return NextResponse.json({ status: "not_found", summary: "No driving route found between the specified locations." }, { status: 404 });
  }

  const distKm = Number((Number(route.distance) / 1000).toFixed(2));
  const distMi = Number((distKm * 0.621371).toFixed(2));
  const durMin = Math.round(Number(route.duration) / 60);
  const hours = Math.floor(durMin / 60);
  const mins = durMin % 60;
  const etaText = hours > 0 ? `${hours}h ${mins}m` : `${mins} min`;

  const oLabel = [oGeo.name, oGeo.admin1, oGeo.country_code].filter(Boolean).join(", ");
  const dLabel = [dGeo.name, dGeo.admin1, dGeo.country_code].filter(Boolean).join(", ");
  const summary = `Driving route from ${oLabel} to ${dLabel}: ${distKm} km (${distMi} mi), baseline ETA ${etaText} (${durMin} min) via OSRM (excludes live traffic incidents).`;

  return NextResponse.json({
    status: "ok",
    origin: { label: oLabel, latitude: oGeo.latitude, longitude: oGeo.longitude },
    destination: { label: dLabel, latitude: dGeo.latitude, longitude: dGeo.longitude },
    distance_km: distKm,
    distance_miles: distMi,
    duration_minutes: durMin,
    eta_human: etaText,
    traffic_adjusted: false,
    summary,
    answer: summary,
    source: "osrm-open-meteo-geocode",
    as_of: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const origin = sp.get("origin") || sp.get("from") || "";
  const dest = sp.get("destination") || sp.get("to") || "";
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
  const origin = String(body?.origin || body?.from || "");
  const dest = String(body?.destination || body?.to || "");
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
