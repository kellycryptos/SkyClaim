import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set(["A", "AAAA", "CNAME", "MX", "TXT", "NS", "SOA", "CAA"]);

async function queryDns(domainRaw: string, recordTypeRaw: string) {
  let domain = domainRaw.trim().toLowerCase();
  if (/^https?:\/\//i.test(domain)) {
    try {
      domain = new URL(domain).hostname.toLowerCase();
    } catch {}
  } else {
    domain = domain.split("/")[0].split(":")[0];
  }
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) {
    return NextResponse.json({ error: "Invalid domain name." }, { status: 400 });
  }
  const rtype = (recordTypeRaw || "A").trim().toUpperCase();
  const type = ALLOWED_TYPES.has(rtype) ? rtype : "A";

  const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${type}`, {
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google DoH HTTP ${res.status}`);
  const data = await res.json();
  const records = (data.Answer || []).map((a: any) => ({
    name: a.name,
    type: a.type,
    ttl: a.TTL,
    data: a.data,
  }));

  return NextResponse.json({
    name: domain,
    domain,
    record_type: type,
    has_record: records.length > 0,
    dns_status: data.Status,
    ad_validated: Boolean(data.AD),
    record_count: records.length,
    records,
    values: records.map((r: any) => r.data),
    resolver: "dns.google",
  });
}

export async function GET(req: NextRequest) {
  const domain =
    req.nextUrl.searchParams.get("name") ||
    req.nextUrl.searchParams.get("domain") ||
    req.nextUrl.searchParams.get("host") ||
    "";
  const recordType = req.nextUrl.searchParams.get("record_type") || req.nextUrl.searchParams.get("type") || "A";
  if (!domain.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: name" }, { status: 400 });
  }
  try {
    return await queryDns(domain, recordType);
  } catch (err: any) {
    console.error("[app/api/miner/dns/route.ts] DNS lookup failed:", err?.message || err);
    return NextResponse.json({ error: "DNS lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const domain = String(body?.name || body?.domain || body?.host || "");
  const recordType = String(body?.record_type || body?.type || "A");
  if (!domain.trim()) {
    return NextResponse.json({ error: "Missing required field: name" }, { status: 400 });
  }
  try {
    return await queryDns(domain, recordType);
  } catch (err: any) {
    console.error("[app/api/miner/dns/route.ts] DNS lookup failed:", err?.message || err);
    return NextResponse.json({ error: "DNS lookup failed" }, { status: 502 });
  }
}
