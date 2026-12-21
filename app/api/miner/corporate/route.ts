import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function lookupCompany(companyRaw: string, jurisdictionRaw?: string) {
  const company = companyRaw.trim();
  const jurisdiction = (jurisdictionRaw || "").trim().toUpperCase();

  let url = `https://api.gleif.org/api/v1/lei-records?filter[entity.legalName]=${encodeURIComponent(company)}&page[size]=5`;
  if (jurisdiction && /^[A-Z]{2}$/.test(jurisdiction)) {
    url += `&filter[entity.legalAddress.country]=${encodeURIComponent(jurisdiction)}`;
  }

  let res = await fetch(url, {
    headers: { Accept: "application/vnd.api+json", "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
    signal: AbortSignal.timeout(5500),
    cache: "no-store",
  });
  let json = res.ok ? await res.json().catch(() => null) : null;

  // Retry with fulltext query if exact legalName filter had no match
  if (!json?.data?.length) {
    const fuzzyUrl = `https://api.gleif.org/api/v1/lei-records?filter[fulltext]=${encodeURIComponent(company)}&page[size]=5`;
    res = await fetch(fuzzyUrl, {
      headers: { Accept: "application/vnd.api+json", "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    json = res.ok ? await res.json().catch(() => null) : null;
  }

  const records: any[] = json?.data || [];
  if (!records.length) {
    return NextResponse.json({ error: `No GLEIF entity record found for '${company}'.` }, { status: 404 });
  }

  const picked =
    (jurisdiction
      ? records.find((r) => String(r?.attributes?.entity?.legalAddress?.country || "").toUpperCase() === jurisdiction)
      : null) || records[0];

  const attr = picked.attributes || {};
  const ent = attr.entity || {};
  const addr = ent.legalAddress || {};
  const reg = attr.registration || {};

  const addrStr = [
    ...(Array.isArray(addr.addressLines) ? addr.addressLines : []),
    addr.city,
    addr.region,
    addr.postalCode,
    addr.country,
  ]
    .filter(Boolean)
    .join(", ");

  const entityStatus = String(ent.status || "").toUpperCase();
  const regStatus = String(reg.status || "").toUpperCase();
  const active = entityStatus === "ACTIVE" && regStatus !== "RETIRED";

  return NextResponse.json({
    legal_name: ent.legalName?.name || company,
    registration_id: picked.id,
    lei: picked.id,
    active,
    entity_status: entityStatus,
    registration_status: regStatus,
    jurisdiction: ent.jurisdiction || addr.country || jurisdiction || null,
    registered_address: addrStr || null,
    incorporated: ent.creationDate ? String(ent.creationDate).slice(0, 10) : null,
    source: `https://api.gleif.org/api/v1/lei-records/${picked.id}`,
  });
}

export async function GET(req: NextRequest) {
  const company = req.nextUrl.searchParams.get("company") || "";
  const jurisdiction = req.nextUrl.searchParams.get("jurisdiction") || "";
  if (!company.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: company" }, { status: 400 });
  }
  return lookupCompany(company, jurisdiction);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const company = String(body?.company || "");
  const jurisdiction = String(body?.jurisdiction || "");
  if (!company.trim()) {
    return NextResponse.json({ error: "Missing required field: company" }, { status: 400 });
  }
  return lookupCompany(company, jurisdiction);
}
