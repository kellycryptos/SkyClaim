import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const COUNTRY_MAP: Record<string, string> = {
  US: "USA",
  USA: "USA",
  "UNITED STATES": "USA",
  UK: "GBR",
  GB: "GBR",
  "UNITED KINGDOM": "GBR",
  EU: "EUU",
  "EUROPEAN UNION": "EUU",
  EUROZONE: "EMU",
  DE: "DEU",
  GERMANY: "DEU",
  FR: "FRA",
  FRANCE: "FRA",
  JP: "JPN",
  JAPAN: "JPN",
  CN: "CHN",
  CHINA: "CHN",
  IN: "IND",
  INDIA: "IND",
  CA: "CAN",
  CANADA: "CAN",
  AU: "AUS",
  AUSTRALIA: "AUS",
  BR: "BRA",
  BRAZIL: "BRA",
  SG: "SGP",
  SINGAPORE: "SGP",
  CH: "CHE",
  SWITZERLAND: "CHE",
  KR: "KOR",
  "SOUTH KOREA": "KOR",
  WORLD: "WLD",
  GLOBAL: "WLD",
};

const INDICATOR_MAP: Record<string, { id: string; unit: string }> = {
  CPI: { id: "FP.CPI.TOTL.ZG", unit: "percent_yoy" },
  INFLATION: { id: "FP.CPI.TOTL.ZG", unit: "percent_yoy" },
  GDP: { id: "NY.GDP.MKTP.CD", unit: "current_usd" },
  GDP_GROWTH: { id: "NY.GDP.MKTP.KD.ZG", unit: "percent_yoy" },
  UNEMPLOYMENT: { id: "SL.UEM.TOTL.ZS", unit: "percent_labor_force" },
  INTEREST_RATE: { id: "FR.INR.RINR", unit: "real_interest_percent" },
  POPULATION: { id: "SP.POP.TOTL", unit: "people" },
  DEBT_TO_GDP: { id: "GC.DOD.TOTL.GD.ZS", unit: "percent_of_gdp" },
};

function resolveIndicator(raw: string): { id: string; unit: string } {
  const s = raw.trim();
  if (/^[A-Z0-9]+\.[A-Z0-9.]+$/i.test(s)) return { id: s.toUpperCase(), unit: "world_bank_native" };
  const n = s.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
  if (INDICATOR_MAP[n]) return INDICATOR_MAP[n];
  if (n.includes("CPI") || n.includes("INFLAT")) return INDICATOR_MAP.CPI;
  if (n.includes("UNEMPLOY")) return INDICATOR_MAP.UNEMPLOYMENT;
  if (n.includes("GROWTH")) return INDICATOR_MAP.GDP_GROWTH;
  if (n.includes("DEBT")) return INDICATOR_MAP.DEBT_TO_GDP;
  if (n.includes("POP")) return INDICATOR_MAP.POPULATION;
  if (n.includes("RATE")) return INDICATOR_MAP.INTEREST_RATE;
  return INDICATOR_MAP.GDP;
}

async function queryMacro(countryRaw: string, indicatorRaw: string, yearRaw = "") {
  const countryUp = (countryRaw || "USA").trim().toUpperCase();
  const iso = COUNTRY_MAP[countryUp] || countryUp;
  const ind = resolveIndicator(indicatorRaw);
  const year = yearRaw.trim();

  const url = `https://api.worldbank.org/v2/country/${encodeURIComponent(iso)}/indicator/${encodeURIComponent(ind.id)}?format=json&per_page=70`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), cache: "no-store" });
  if (!res.ok) throw new Error(`World Bank API HTTP ${res.status}`);
  const j = await res.json();
  const rows = Array.isArray(j?.[1]) ? j[1] : [];
  const latest = year
    ? rows.find((r: any) => String(r.date) === year && r.value !== null && r.value !== undefined) ||
      rows.find((r: any) => r.value !== null && r.value !== undefined)
    : rows.find((r: any) => r.value !== null && r.value !== undefined);
  if (!latest) {
    return NextResponse.json({ error: `No published World Bank print found for ${iso} / ${ind.id}` }, { status: 404 });
  }

  const val = Number(Number(latest.value).toFixed(4));
  return NextResponse.json({
    country: latest.country?.value || iso,
    country_iso3: latest.countryiso3code || iso,
    indicator_id: latest.indicator?.id || ind.id,
    indicator_name: latest.indicator?.value || indicatorRaw,
    rate_pct: val,
    latest_value: val,
    period_year: latest.date,
    unit: ind.unit,
    recent_prints: rows
      .filter((r: any) => r.value !== null)
      .slice(0, 5)
      .map((r: any) => ({ year: r.date, value: Number(Number(r.value).toFixed(4)) })),
    last_updated: j?.[0]?.lastupdated || null,
    source: "world-bank-v2",
  });
}

export async function GET(req: NextRequest) {
  const country = req.nextUrl.searchParams.get("country") || "USA";
  const indicator = req.nextUrl.searchParams.get("indicator") || "unemployment rate";
  const year = req.nextUrl.searchParams.get("year") || "";
  try {
    return await queryMacro(country, indicator, year);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Macro indicator lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const country = String(body?.country || "USA");
  const indicator = String(body?.indicator || "unemployment rate");
  const year = String(body?.year || "");
  try {
    return await queryMacro(country, indicator, year);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Macro indicator lookup failed" }, { status: 502 });
  }
}
