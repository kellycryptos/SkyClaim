import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function safeFetchJson(url: string, headers: Record<string, string>, timeoutMs = 8000) {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

async function lookupCompany(companyRaw: string, jurisdictionRaw?: string) {
  const company = companyRaw.trim();
  const jurisdiction = (jurisdictionRaw || "").trim().toUpperCase();
  const gleifHeaders = { Accept: "application/vnd.api+json", "User-Agent": "SkyClaim-Telegraph-Miner/1.0" };

  let url = `https://api.gleif.org/api/v1/lei-records?filter[entity.legalName]=${encodeURIComponent(company)}&page[size]=5`;
  if (jurisdiction && /^[A-Z]{2}$/.test(jurisdiction)) {
    url += `&filter[entity.legalAddress.country]=${encodeURIComponent(jurisdiction)}`;
  }

  let json = await safeFetchJson(url, gleifHeaders, 8000);

  // Retry with fulltext query if exact legalName filter timed out or had no match
  if (!json?.data?.length) {
    const fuzzyUrl = `https://api.gleif.org/api/v1/lei-records?filter[fulltext]=${encodeURIComponent(company)}&page[size]=5`;
    json = await safeFetchJson(fuzzyUrl, gleifHeaders, 8000);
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
