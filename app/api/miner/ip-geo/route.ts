import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function queryIpGeo(ipRaw: string) {
  const ip = ipRaw.trim();
  if (!/^[0-9a-fA-F.:]{3,45}$/.test(ip)) {
    return NextResponse.json({ error: "Invalid IPv4/IPv6 address." }, { status: 400 });
  }
  const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`ipwho.is HTTP ${res.status}`);
  const d = await res.json();
  if (!d?.success) {
    return NextResponse.json({ error: d?.message || "IP geolocation failed" }, { status: 400 });
  }
  return NextResponse.json({
    ip: d.ip,
    type: d.type,
    continent: d.continent,
    country: d.country,
    country_code: d.country_code,
    region: d.region,
    city: d.city,
    latitude: d.latitude,
    longitude: d.longitude,
    asn: d.connection?.asn ?? null,
    org: d.connection?.org ?? null,
    isp: d.connection?.isp ?? null,
    timezone: d.timezone?.id ?? null,
    source: "ipwho.is",
  });
}

export async function GET(req: NextRequest) {
  const ip = req.nextUrl.searchParams.get("ip") || "";
  if (!ip.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: ip" }, { status: 400 });
  }
  try {
    return await queryIpGeo(ip);
  } catch (err: any) {
    console.error("[app/api/miner/ip-geo/route.ts] IP geolocation lookup failed:", err?.message || err);
    return NextResponse.json({ error: "IP geolocation lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const ip = String(body?.ip || "");
  if (!ip.trim()) {
    return NextResponse.json({ error: "Missing required field: ip" }, { status: 400 });
  }
  try {
    return await queryIpGeo(ip);
  } catch (err: any) {
    console.error("[app/api/miner/ip-geo/route.ts] IP geolocation lookup failed:", err?.message || err);
    return NextResponse.json({ error: "IP geolocation lookup failed" }, { status: 502 });
  }
}
