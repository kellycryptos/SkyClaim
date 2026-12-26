import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const COUNTRY_MAP: Record<string, string> = {
  US: "USA", USA: "USA", "UNITED STATES": "USA", "UNITED STATES OF AMERICA": "USA", AMERICA: "USA",
  UK: "GBR", GB: "GBR", GBR: "GBR", "UNITED KINGDOM": "GBR", BRITAIN: "GBR", ENGLAND: "GBR",
  EU: "EUU", EUU: "EUU", "EUROPEAN UNION": "EUU",
  EUROZONE: "EMU", "EURO AREA": "EMU", EMU: "EMU",
  DE: "DEU", DEU: "DEU", GERMANY: "DEU",
  FR: "FRA", FRA: "FRA", FRANCE: "FRA",
  IT: "ITA", ITA: "ITA", ITALY: "ITA",
  ES: "ESP", ESP: "ESP", SPAIN: "ESP",
  NL: "NLD", NLD: "NLD", NETHERLANDS: "NLD",
  BE: "BEL", BEL: "BEL", BELGIUM: "BEL",
  AT: "AUT", AUT: "AUT", AUSTRIA: "AUT",
  PT: "PRT", PRT: "PRT", PORTUGAL: "PRT",
  IE: "IRL", IRL: "IRL", IRELAND: "IRL",
  PL: "POL", POL: "POL", POLAND: "POL",
  SE: "SWE", SWE: "SWE", SWEDEN: "SWE",
  NO: "NOR", NOR: "NOR", NORWAY: "NOR",
  DK: "DNK", DNK: "DNK", DENMARK: "DNK",
  FI: "FIN", FIN: "FIN", FINLAND: "FIN",
  CH: "CHE", CHE: "CHE", SWITZERLAND: "CHE",
  GR: "GRC", GRC: "GRC", GREECE: "GRC",
  TR: "TUR", TUR: "TUR", TURKEY: "TUR", TURKIYE: "TUR",
  JP: "JPN", JPN: "JPN", JAPAN: "JPN",
  CN: "CHN", CHN: "CHN", CHINA: "CHN",
  IN: "IND", IND: "IND", INDIA: "IND",
  CA: "CAN", CAN: "CAN", CANADA: "CAN",
  AU: "AUS", AUS: "AUS", AUSTRALIA: "AUS",
  NZ: "NZL", NZL: "NZL", "NEW ZEALAND": "NZL",
  BR: "BRA", BRA: "BRA", BRAZIL: "BRA",
  MX: "MEX", MEX: "MEX", MEXICO: "MEX",
  AR: "ARG", ARG: "ARG", ARGENTINA: "ARG",
  CL: "CHL", CHL: "CHL", CHILE: "CHL",
  CO: "COL", COL: "COL", COLOMBIA: "COL",
  SG: "SGP", SGP: "SGP", SINGAPORE: "SGP",
  KR: "KOR", KOR: "KOR", "SOUTH KOREA": "KOR", KOREA: "KOR",
  ID: "IDN", IDN: "IDN", INDONESIA: "IDN",
  TH: "THA", THA: "THA", THAILAND: "THA",
  VN: "VNM", VNM: "VNM", VIETNAM: "VNM",
  MY: "MYS", MYS: "MYS", MALAYSIA: "MYS",
  PH: "PHL", PHL: "PHL", PHILIPPINES: "PHL",
  PK: "PAK", PAK: "PAK", PAKISTAN: "PAK",
  SA: "SAU", SAU: "SAU", "SAUDI ARABIA": "SAU",
  AE: "ARE", ARE: "ARE", UAE: "ARE", "UNITED ARAB EMIRATES": "ARE",
  IL: "ISR", ISR: "ISR", ISRAEL: "ISR",
  EG: "EGY", EGY: "EGY", EGYPT: "EGY",
  ZA: "ZAF", ZAF: "ZAF", "SOUTH AFRICA": "ZAF",
  NG: "NGA", NGA: "NGA", NIGERIA: "NGA",
  RU: "RUS", RUS: "RUS", RUSSIA: "RUS", "RUSSIAN FEDERATION": "RUS",
  CZ: "CZE", CZE: "CZE", CZECHIA: "CZE", "CZECH REPUBLIC": "CZE",
  IR: "IRN", IRN: "IRN", IRAN: "IRN",
  HK: "HKG", HKG: "HKG", "HONG KONG": "HKG",
  UA: "UKR", UKR: "UKR", UKRAINE: "UKR",
  WORLD: "WLD", GLOBAL: "WLD", WLD: "WLD",
};

let cachedDirectory: Map<string, string> | null = null;

async function resolveCountryIso3(countryRaw: string): Promise<string> {
  const clean = (countryRaw || "USA").trim().toUpperCase().replace(/[.,]+$/, "");
  if (COUNTRY_MAP[clean]) return COUNTRY_MAP[clean];
  if (/^[A-Z]{3}$/.test(clean)) return clean;

  if (!cachedDirectory) {
    try {
      const res = await fetch("https://api.worldbank.org/v2/country?format=json&per_page=350", {
        signal: AbortSignal.timeout(4500),
      });
      if (res.ok) {
        const j = await res.json();
        const rows = Array.isArray(j?.[1]) ? j[1] : [];
        const map = new Map<string, string>();
        for (const r of rows) {
          if (r?.id && r?.name) {
            map.set(String(r.name).toUpperCase(), String(r.id));
            if (r.iso2Code) map.set(String(r.iso2Code).toUpperCase(), String(r.id));
          }
        }
        cachedDirectory = map;
      }
    } catch {}
  }

  if (cachedDirectory) {
    const exact = cachedDirectory.get(clean);
    if (exact) return exact;
    if (clean.length >= 4) {
      for (const [name, id] of cachedDirectory.entries()) {
        if (name.startsWith(clean + ",") || name.startsWith(clean + " ")) return id;
      }
    }
  }
  return clean;
}

const INDICATOR_MAP: Record<string, { id: string; unit: string; suffix: string }> = {
  CPI: { id: "FP.CPI.TOTL.ZG", unit: "percent_yoy", suffix: "% YoY" },
  INFLATION: { id: "FP.CPI.TOTL.ZG", unit: "percent_yoy", suffix: "% YoY" },
  GDP: { id: "NY.GDP.MKTP.CD", unit: "current_usd", suffix: " USD" },
  GDP_GROWTH: { id: "NY.GDP.MKTP.KD.ZG", unit: "percent_yoy", suffix: "% YoY" },
  UNEMPLOYMENT: { id: "SL.UEM.TOTL.ZS", unit: "percent_labor_force", suffix: "%" },
  INTEREST_RATE: { id: "FR.INR.RINR", unit: "real_interest_percent", suffix: "%" },
  LENDING_RATE: { id: "FR.INR.LEND", unit: "percent", suffix: "%" },
  POPULATION: { id: "SP.POP.TOTL", unit: "people", suffix: " people" },
  DEBT_TO_GDP: { id: "GC.DOD.TOTL.GD.ZS", unit: "percent_of_gdp", suffix: "% of GDP" },
};

function resolveIndicator(raw: string): { id: string; unit: string; suffix: string } {
  const s = raw.trim();
  if (/^[A-Z0-9]+\.[A-Z0-9.]+$/i.test(s)) return { id: s.toUpperCase(), unit: "world_bank_native", suffix: "" };
  const n = s.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
  if (INDICATOR_MAP[n]) return INDICATOR_MAP[n];
  if (n.includes("UNEMPLOY") || n.includes("JOBLESS")) return INDICATOR_MAP.UNEMPLOYMENT;
  if (n.includes("CPI") || n.includes("INFLAT") || n.includes("PRICE")) return INDICATOR_MAP.CPI;
  if (n.includes("GROWTH")) return INDICATOR_MAP.GDP_GROWTH;
  if (n.includes("DEBT")) return INDICATOR_MAP.DEBT_TO_GDP;
  if (n.includes("POP")) return INDICATOR_MAP.POPULATION;
  if (n.includes("INTEREST") || n.includes("POLICY") || n.includes("LEND") || n.includes("FED")) return INDICATOR_MAP.INTEREST_RATE;
  if (n.includes("GDP")) return INDICATOR_MAP.GDP;
  return INDICATOR_MAP.UNEMPLOYMENT;
}

async function fetchWorldBankSeries(iso: string, indicatorId: string, year = "") {
  const dateParam = year ? `&date=${encodeURIComponent(year)}` : "&per_page=80";
  const url = `https://api.worldbank.org/v2/country/${encodeURIComponent(iso)}/indicator/${encodeURIComponent(indicatorId)}?format=json${dateParam}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(4500), cache: "no-store" });
      if (!res.ok) continue;
      const j = await res.json().catch(() => null);
      const rows = Array.isArray(j?.[1]) ? j[1] : [];
      return { meta: j?.[0], rows };
    } catch {}
  }
  return null;
}

async function queryMacro(countryRaw: string, indicatorRaw: string, yearRaw = "") {
  const iso = await resolveCountryIso3(countryRaw);
  let ind = resolveIndicator(indicatorRaw);
  const yearMatch = yearRaw.match(/\b(19\d{2}|20\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : "";

  let series = await fetchWorldBankSeries(iso, ind.id, year);
  let rows = series?.rows || [];
  let hasData = rows.some((r: any) => r.value !== null && r.value !== undefined);

  // If year-scoped query returned empty/null, fall back to full series so latest print is available
  if (!hasData && year) {
    series = await fetchWorldBankSeries(iso, ind.id, "");
    rows = series?.rows || [];
    hasData = rows.some((r: any) => r.value !== null && r.value !== undefined);
  }

  // If real interest rate has no World Bank coverage for that country, fall back to lending rate or CPI
  if (!hasData && ind.id === "FR.INR.RINR") {
    const lend = await fetchWorldBankSeries(iso, "FR.INR.LEND", year);
    if (lend?.rows?.some((r: any) => r.value !== null && r.value !== undefined)) {
      series = lend;
      rows = lend.rows;
      ind = INDICATOR_MAP.LENDING_RATE;
      hasData = true;
    }
  }

  const latest = year
    ? rows.find((r: any) => String(r.date) === year && r.value !== null && r.value !== undefined) ||
      rows.find((r: any) => r.value !== null && r.value !== undefined)
    : rows.find((r: any) => r.value !== null && r.value !== undefined);

  if (!latest) {
    return NextResponse.json({ error: `No published World Bank print found for ${iso} / ${ind.id}` }, { status: 404 });
  }

  const val = Number(Number(latest.value).toFixed(4));
  const countryName = latest.country?.value || iso;
  const countryIso3 = latest.countryiso3code || iso;
  const indId = latest.indicator?.id || ind.id;
  const indName = latest.indicator?.value || indicatorRaw;
  const sourceUrl = `https://data.worldbank.org/indicator/${indId}?locations=${countryIso3}`;

  const answer = `Official World Bank ${indName} (${indId}) for ${countryName} (${countryIso3}) in ${latest.date}: ${val}${ind.suffix}. Source: ${sourceUrl}.`;

  return NextResponse.json({
    country: countryName,
    country_iso3: countryIso3,
    indicator_id: indId,
    indicator_name: indName,
    rate_pct: val,
    latest_value: val,
    period_year: latest.date,
    unit: ind.unit,
    answer,
    recent_prints: rows
      .filter((r: any) => r.value !== null)
      .slice(0, 5)
      .map((r: any) => ({ year: r.date, value: Number(Number(r.value).toFixed(4)) })),
    last_updated: series?.meta?.lastupdated || null,
    source: "world-bank-v2",
    source_url: sourceUrl,
  });
}

export async function GET(req: NextRequest) {
  const country = req.nextUrl.searchParams.get("country") || "USA";
  const indicator = req.nextUrl.searchParams.get("indicator") || "unemployment rate";
  const year = req.nextUrl.searchParams.get("year") || "";
  try {
    return await queryMacro(country, indicator, year);
  } catch (err: any) {
    console.error("[app/api/miner/macro/route.ts] Macro indicator lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Macro indicator lookup failed" }, { status: 502 });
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
    console.error("[app/api/miner/macro/route.ts] Macro indicator lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Macro indicator lookup failed" }, { status: 502 });
  }
}
