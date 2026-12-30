import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const IATA_TO_ICAO: Record<string, string> = {
  JFK: "KJFK", ORD: "KORD", BOS: "KBOS", EWR: "KEWR", LGA: "KLGA",
  LAX: "KLAX", SFO: "KSFO", IAD: "KIAD", DCA: "KDCA", BWI: "KBWI",
  MIA: "KMIA", FLL: "KFLL", MCO: "KMCO", TPA: "KTPA", ATL: "KATL",
  DFW: "KDFW", DAL: "KDAL", DEN: "KDEN", SEA: "KSEA", IAH: "KIAH",
  HOU: "KHOU", PHL: "KPHL", CLT: "KCLT", LAS: "KLAS", SAN: "KSAN",
  PHX: "KPHX", DTW: "KDTW", MSP: "KMSP", SLC: "KSLC", BNA: "KBNA",
  AUS: "KAUS", RDU: "KRDU", PDX: "KPDX", SJC: "KSJC", SMF: "KSMF",
  MDW: "KMDW", ASE: "KASE", HNL: "PHNL", ANC: "PANC", SJU: "TJSJ",
  LHR: "EGLL", LGW: "EGKK", MAN: "EGCC", EDI: "EGPH", CDG: "LFPG",
  ORY: "LFPO", FRA: "EDDF", MUC: "EDDM", BER: "EDDB", AMS: "EHAM",
  MAD: "LEMD", BCN: "LEBL", DUB: "EIDW", FCO: "LIRF", MXP: "LIMC",
  ZRH: "LSZH", GVA: "LSGG", VIE: "LOWW", BRU: "EBBR", LIS: "LPPT",
  CPH: "EKCH", OSL: "ENGM", ARN: "ESSA", IST: "LTFM", ATH: "LGAV",
  YYZ: "CYYZ", YVR: "CYVR", YUL: "CYUL", MEX: "MMMX", GRU: "SBGR",
  DXB: "OMDB", DOH: "OTHH", AUH: "OMAA", SIN: "WSSS", HND: "RJTT",
  NRT: "RJAA", ICN: "RKSI", HKG: "VHHH", TPE: "RCTP", PVG: "ZSPD",
  PEK: "ZBAA", SYD: "YSSY", MEL: "YMML", DEL: "VIDP", BOM: "VABB",
};

const CITY_TO_IATA: Record<string, string> = {
  "NEW YORK": "JFK", NEWARK: "EWR", LAGUARDIA: "LGA", CHICAGO: "ORD",
  BOSTON: "BOS", "LOS ANGELES": "LAX", "SAN FRANCISCO": "SFO", WASHINGTON: "IAD",
  BALTIMORE: "BWI", MIAMI: "MIA", ORLANDO: "MCO", TAMPA: "TPA",
  ATLANTA: "ATL", DALLAS: "DFW", DENVER: "DEN", SEATTLE: "SEA",
  HOUSTON: "IAH", PHILADELPHIA: "PHL", CHARLOTTE: "CLT", "LAS VEGAS": "LAS",
  "SAN DIEGO": "SAN", PHOENIX: "PHX", DETROIT: "DTW", MINNEAPOLIS: "MSP",
  "SALT LAKE": "SLC", NASHVILLE: "BNA", AUSTIN: "AUS", PORTLAND: "PDX",
  ASPEN: "ASE", HONOLULU: "HNL", LONDON: "LHR", HEATHROW: "LHR",
  GATWICK: "LGW", PARIS: "CDG", FRANKFURT: "FRA", MUNICH: "MUC",
  BERLIN: "BER", AMSTERDAM: "AMS", MADRID: "MAD", BARCELONA: "BCN",
  DUBLIN: "DUB", ROME: "FCO", MILAN: "MXP", ZURICH: "ZRH",
  LISBON: "LIS", ISTANBUL: "IST", TORONTO: "YYZ", VANCOUVER: "YVR",
  MONTREAL: "YUL", DUBAI: "DXB", DOHA: "DOH", SINGAPORE: "SIN",
  TOKYO: "HND", SEOUL: "ICN", "HONG KONG": "HKG", SYDNEY: "SYD",
};

const KNOWN_FLIGHT_ORIGINS: Record<string, { dep: string; arr: string }> = {
  BA178: { dep: "JFK", arr: "LHR" },
  BA112: { dep: "JFK", arr: "LHR" },
  BA117: { dep: "LHR", arr: "JFK" },
  DL401: { dep: "JFK", arr: "CDG" },
  DL404: { dep: "ATL", arr: "JFK" },
  AF007: { dep: "JFK", arr: "CDG" },
  AF112: { dep: "ORD", arr: "CDG" },
  LH401: { dep: "JFK", arr: "FRA" },
  UA900: { dep: "SFO", arr: "LHR" },
  AA100: { dep: "JFK", arr: "LHR" },
};

const NON_AIRPORT_WORDS = new Set([
  "THE", "AND", "FOR", "ARE", "ANY", "NOT", "NOW", "YES", "FLY", "AIR",
  "HAS", "HAD", "WAS", "OUT", "ALL", "CAN", "MAY", "FAA", "NAS", "ATC",
  "DELAY", "DELAYED", "GROUND", "STOP", "STATUS", "TODAY", "FLIGHT",
  "THERE", "WHAT", "WHEN", "FROM", "WITH", "INTO", "OVER", "GATE",
]);

function parseDurationMinutes(text: string): number {
  if (!text) return 0;
  let total = 0;
  const hrs = text.match(/(\d+)\s*hour/i);
  const mins = text.match(/(\d+)\s*minute/i);
  if (hrs) total += Number(hrs[1]) * 60;
  if (mins) total += Number(mins[1]);
  return total;
}

function extractAirportTarget(raw: string): { iata: string; icao: string } | null {
  const clean = raw.trim().toUpperCase();
  if (!clean) return null;

  const compactFlight = clean.replace(/\s+/g, "");
  if (KNOWN_FLIGHT_ORIGINS[compactFlight]) {
    const iata = KNOWN_FLIGHT_ORIGINS[compactFlight].dep;
    return { iata, icao: IATA_TO_ICAO[iata] || `K${iata}` };
  }

  // Corridor like JFK-LHR or KJFK-EGLL
  const corridor = clean.match(/\b([A-Z]{3,4})\s*(?:-|\/|→|>|TO)\s*([A-Z]{3,4})\b/);
  if (corridor && !NON_AIRPORT_WORDS.has(corridor[1])) {
    const code = corridor[1];
    if (code.length === 4 && /^[KPCEYLOSVRZ][A-Z]{3}$/.test(code)) {
      const iata = code.startsWith("K") ? code.slice(1) : code;
      return { iata, icao: code };
    }
    if (code.length === 3) {
      return { iata: code, icao: IATA_TO_ICAO[code] || `K${code}` };
    }
  }

  // Standalone known IATA or ICAO tokens
  const tokens = clean.split(/[^A-Z0-9]+/).filter(Boolean);
  for (const t of tokens) {
    if (IATA_TO_ICAO[t]) return { iata: t, icao: IATA_TO_ICAO[t] };
    if (/^[KPCE][A-Z]{3}$/.test(t) && !NON_AIRPORT_WORDS.has(t)) {
      return { iata: t.slice(1), icao: t };
    }
  }

  // City names inside natural language
  for (const [city, iata] of Object.entries(CITY_TO_IATA)) {
    if (clean.includes(city)) {
      return { iata, icao: IATA_TO_ICAO[iata] || `K${iata}` };
    }
  }

  // Fallback: bare 3-letter or 4-letter code (or unknown 3-letter token not in stopwords)
  if (/^[A-Z]{3}$/.test(clean) && !NON_AIRPORT_WORDS.has(clean)) {
    return { iata: clean, icao: IATA_TO_ICAO[clean] || `K${clean}` };
  }
  if (/^[A-Z]{4}$/.test(clean) && !NON_AIRPORT_WORDS.has(clean)) {
    return { iata: clean.startsWith("K") ? clean.slice(1) : clean, icao: clean };
  }
  for (const t of tokens) {
    if (/^[A-Z]{3}$/.test(t) && !NON_AIRPORT_WORDS.has(t)) {
      return { iata: t, icao: `K${t}` };
    }
  }
  return null;
}

interface FaaFinding {
  disrupted: boolean;
  delayMinutes: number;
  summary: string;
  updateTime?: string;
}

function parseFaaXmlForAirport(xml: string, iata: string): FaaFinding {
  const updateMatch = xml.match(/<Update_Time>([^<]+)<\/Update_Time>/i);
  const updateTime = updateMatch ? updateMatch[1].trim() : undefined;

  const gsMatches = [...xml.matchAll(/<Program>[\s\S]*?<ARPT>\s*([A-Z0-9]{3,4})\s*<\/ARPT>[\s\S]*?<Reason>([^<]*)<\/Reason>[\s\S]*?(?:<End_Time>([^<]*)<\/End_Time>)?[\s\S]*?<\/Program>/gi)];
  for (const m of gsMatches) {
    if (m[1].toUpperCase() === iata) {
      return {
        disrupted: true,
        delayMinutes: 60,
        updateTime,
        summary: `FAA Ground Stop active at ${iata}: ${m[2].trim()}${m[3] ? ` (until ${m[3].trim()})` : ""}.`,
      };
    }
  }

  const gdpMatches = [...xml.matchAll(/<Ground_Delay>[\s\S]*?<ARPT>\s*([A-Z0-9]{3,4})\s*<\/ARPT>[\s\S]*?<Reason>([^<]*)<\/Reason>[\s\S]*?<Avg>([^<]*)<\/Avg>[\s\S]*?(?:<Max>([^<]*)<\/Max>)?[\s\S]*?<\/Ground_Delay>/gi)];
  for (const m of gdpMatches) {
    if (m[1].toUpperCase() === iata) {
      const avgMin = parseDurationMinutes(m[3]);
      return {
        disrupted: true,
        delayMinutes: avgMin || 30,
        updateTime,
        summary: `FAA Ground Delay Program at ${iata}: ${m[2].trim()} (avg ${m[3].trim()}${m[4] ? `, max ${m[4].trim()}` : ""}).`,
      };
    }
  }

  const delayMatches = [...xml.matchAll(/<Delay>[\s\S]*?<ARPT>\s*([A-Z0-9]{3,4})\s*<\/ARPT>[\s\S]*?<Reason>([^<]*)<\/Reason>[\s\S]*?<Arrival_Departure[^>]*>[\s\S]*?<Min>([^<]*)<\/Min>[\s\S]*?<Max>([^<]*)<\/Max>[\s\S]*?<\/Delay>/gi)];
  for (const m of delayMatches) {
    if (m[1].toUpperCase() === iata) {
      const minD = parseDurationMinutes(m[3]);
      const maxD = parseDurationMinutes(m[4]);
      return {
        disrupted: true,
        delayMinutes: Math.round((minD + (maxD || minD)) / 2) || 20,
        updateTime,
        summary: `FAA delay active at ${iata}: ${m[2].trim()} (${m[3].trim()}–${m[4].trim()}).`,
      };
    }
  }

  const closureMatches = [...xml.matchAll(/<Airport>[\s\S]*?<ARPT>\s*([A-Z0-9]{3,4})\s*<\/ARPT>[\s\S]*?<Reason>([^<]*)<\/Reason>[\s\S]*?<\/Airport>/gi)];
  for (const m of closureMatches) {
    if (m[1].toUpperCase() === iata) {
      const reason = m[2].trim();
      const isRestrictedNotam = /\b(NON SKED TRANSIENT GA|GA ACFT|VTOL|V-22|F-35|MILITARY)\b/i.test(reason);
      if (!isRestrictedNotam) {
        return {
          disrupted: true,
          delayMinutes: 120,
          updateTime,
          summary: `FAA airport closure reported at ${iata}: ${reason}.`,
        };
      }
    }
  }

  return {
    disrupted: false,
    delayMinutes: 0,
    updateTime,
    summary: `FAA NAS reports normal commercial operations at ${iata} with no active Ground Stop or Ground Delay Program.`,
  };
}

let faaXmlCache: { xml: string; expiresAt: number } | null = null;

async function fetchFaaXml(): Promise<string | null> {
  if (faaXmlCache && faaXmlCache.expiresAt > Date.now()) {
    return faaXmlCache.xml;
  }
  try {
    const res = await fetch("https://nasstatus.faa.gov/api/airport-status-information", {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const xml = await res.text();
    if (!xml.includes("<AIRPORT_STATUS_INFORMATION>")) return null;
    faaXmlCache = { xml, expiresAt: Date.now() + 60_000 };
    return xml;
  } catch {
    return null;
  }
}

function isUsAirport(icao: string): boolean {
  return /^(K|P|T)[A-Z0-9]{3}$/.test(icao);
}

async function handleRequest(routeOrFlightRaw: string) {
  const target = extractAirportTarget(routeOrFlightRaw);
  if (!target) {
    return NextResponse.json(
      {
        error: "Could not resolve an airport IATA/ICAO code from route_or_flight. Provide an airport code (e.g. JFK, ORD, LHR), city (e.g. Atlanta, Chicago), or corridor (e.g. JFK-LHR).",
      },
      { status: 400 }
    );
  }

  const usAirport = isUsAirport(target.icao);
  const [faaXml, metarRes] = await Promise.all([
    usAirport ? fetchFaaXml() : Promise.resolve(null),
    fetch(`https://aviationweather.gov/api/data/metar?ids=${target.icao}&format=json`, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }).catch(() => null),
  ]);

  let faaFinding: FaaFinding = {
    disrupted: false,
    delayMinutes: 0,
    summary: usAirport
      ? `FAA NAS feed unavailable for ${target.iata}.`
      : `FAA NAS covers US airports only; evaluating ${target.iata} (${target.icao}) via station METAR only.`,
  };
  let faaOk = false;
  let faaMentionedAirport = false;
  if (faaXml) {
    faaOk = true;
    faaFinding = parseFaaXmlForAirport(faaXml, target.iata);
    faaMentionedAirport = faaFinding.disrupted;
  }

  let metarLine = "";
  let fltCat = "";
  let wxHazard = false;
  let metarHazardDetail = "";
  let metarOk = false;

  if (metarRes && metarRes.ok) {
    const arr = await metarRes.json().catch(() => []);
    if (Array.isArray(arr) && arr.length > 0) {
      metarOk = true;
      const m = arr[0];
      metarLine = String(m?.rawOb || "").trim();
      fltCat = String(m?.fltCat || "").toUpperCase();
      const wx = String(m?.wxString || "").toUpperCase();
      const gustMatch = metarLine.match(/\b\d{3}\d{2,3}G(\d{2,3})KT\b/);
      const gusts = gustMatch ? Number(gustMatch[1]) : 0;
      const hasConvectiveOrSevere = /\b(\+?TS\w*|SQ|FC|GR|GS|FZRA|BLSN|\+SN|\+RA)\b/.test(wx || metarLine);
      const lowVisOrLifr = fltCat === "LIFR";

      if (hasConvectiveOrSevere || gusts >= 35 || lowVisOrLifr) {
        wxHazard = true;
        const reasons: string[] = [];
        if (hasConvectiveOrSevere) reasons.push(`weather phenomenon (${wx || "convective/wintry"})`);
        if (gusts >= 35) reasons.push(`wind gusts ${gusts} kt`);
        if (lowVisOrLifr) reasons.push("LIFR ceiling/visibility");
        metarHazardDetail = `Station METAR ${target.icao} indicates adverse conditions (${reasons.join(", ")}).`;
      }
    }
  }

  let nwsUsed = false;
  if (!metarOk && target.icao.startsWith("K")) {
    try {
      const nwsRes = await fetch(`https://api.weather.gov/stations/${target.icao}/observations/latest`, {
        headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
        signal: AbortSignal.timeout(6000),
        cache: "no-store",
      });
      if (nwsRes.ok) {
        const nws = await nwsRes.json().catch(() => ({}));
        const p = nws?.properties || {};
        const desc = String(p.textDescription || "").trim();
        const visM = typeof p.visibility?.value === "number" ? p.visibility.value : null;
        const gustKmh = typeof p.windGust?.value === "number" ? p.windGust.value : 0;
        const gustKt = Math.round(gustKmh * 0.539957);
        const tempC = typeof p.temperature?.value === "number" ? `${p.temperature.value}°C` : "";
        const visSm = visM !== null ? `${(visM / 1609.34).toFixed(1)}SM` : "";
        if (desc || visSm || tempC) {
          nwsUsed = true;
          metarOk = true;
          metarLine = [p.rawMessage, `NWS ${target.icao}: ${desc}`, visSm, tempC, gustKt > 0 ? `G${gustKt}KT` : ""].filter(Boolean).join(" ").trim();
          fltCat = visM !== null && visM < 1609 ? "LIFR" : visM !== null && visM < 4828 ? "IFR" : "VFR";
          const severeNws = /\b(thunderstorm|tornado|blizzard|freezing rain|hail|squall|heavy snow)\b/i.test(desc);
          if (severeNws || gustKt >= 35 || fltCat === "LIFR") {
            wxHazard = true;
            metarHazardDetail = `NWS station ${target.icao} indicates adverse conditions (${desc || fltCat}${gustKt >= 35 ? `, gusts ${gustKt} kt` : ""}).`;
          }
        }
      }
    } catch {}
  }

  const isKnownAirport = Boolean(IATA_TO_ICAO[target.iata]) || Object.values(IATA_TO_ICAO).includes(target.icao);
  if (!isKnownAirport && !metarOk && !faaMentionedAirport) {
    return NextResponse.json(
      {
        error: `Unknown or unverified airport code: ${target.iata} (${target.icao}). Provide a valid IATA/ICAO code (e.g. JFK, ORD, LAX, LHR).`,
      },
      { status: 404 }
    );
  }

  if (!faaOk && !metarOk) {
    if (!usAirport) {
      return NextResponse.json(
        {
          error: `Unsupported live scope for ${target.iata} (${target.icao}): FAA NAS covers US airports only and live METAR was unavailable.`,
        },
        { status: 422 }
      );
    }
    return NextResponse.json(
      { error: "Upstream FAA NAS and AviationWeather METAR feeds temporarily unreachable." },
      { status: 503 }
    );
  }

  const disrupted = faaFinding.disrupted || wxHazard;
  const delayMinutes = faaFinding.disrupted ? faaFinding.delayMinutes : wxHazard ? 30 : 0;
  const status = disrupted ? "Delayed" : "Normal operations";

  const reasonParts = [faaFinding.summary];
  if (metarOk) {
    reasonParts.push(
      metarHazardDetail
        ? `${metarHazardDetail} Raw METAR: ${metarLine}`
        : `Station METAR ${target.icao} reports ${fltCat || "VFR"} (${metarLine}).`
    );
  }
  const fullReason = reasonParts.join(" ");

  return NextResponse.json(
    {
      route_or_flight: routeOrFlightRaw.trim(),
      airport_iata: target.iata,
      airport_icao: target.icao,
      disrupted,
      status,
      delay_minutes: delayMinutes,
      reason: fullReason,
      answer: `${target.iata} (${target.icao}) operational status: ${status} (disrupted=${disrupted}, delay_minutes=${delayMinutes}). ${fullReason}`,
      flight_category: fltCat || null,
      metar: metarLine || null,
      faa_updated_at: faaFinding.updateTime || null,
      sources: [
        ...(faaOk ? ["https://nasstatus.faa.gov/api/airport-status-information"] : []),
        ...(metarOk
          ? [
              nwsUsed
                ? `https://api.weather.gov/stations/${target.icao}/observations/latest`
                : `https://aviationweather.gov/api/data/metar?ids=${target.icao}&format=json`,
            ]
          : []),
      ],
      checked_at: new Date().toISOString(),
    },
    { status: 200 }
  );
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("route_or_flight") || req.nextUrl.searchParams.get("query") || "";
  if (!q.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: route_or_flight" }, { status: 400 });
  }
  return handleRequest(q);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const q = String(body?.route_or_flight || body?.query || "");
  if (!q.trim()) {
    return NextResponse.json({ error: "Missing required field: route_or_flight" }, { status: 400 });
  }
  return handleRequest(q);
}
