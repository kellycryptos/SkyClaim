import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const IATA_TO_ICAO: Record<string, string> = {
  JFK: "KJFK",
  ORD: "KORD",
  BOS: "KBOS",
  EWR: "KEWR",
  LGA: "KLGA",
  LAX: "KLAX",
  SFO: "KSFO",
  IAD: "KIAD",
  DCA: "KDCA",
  MIA: "KMIA",
  ATL: "KATL",
  DFW: "KDFW",
  DEN: "KDEN",
  SEA: "KSEA",
  IAH: "KIAH",
  PHL: "KPHL",
  CLT: "KCLT",
  LAS: "KLAS",
  SAN: "KSAN",
  HNL: "PHNL",
  LHR: "EGLL",
  LGW: "EGKK",
  CDG: "LFPG",
  FRA: "EDDF",
  AMS: "EHAM",
  MAD: "LEMD",
  DUB: "EIDW",
  FCO: "LIRF",
  MUC: "EDDM",
  ZRH: "LSZH",
};

const KNOWN_FLIGHT_ORIGINS: Record<string, { dep: string; arr: string }> = {
  BA178: { dep: "JFK", arr: "LHR" },
  BA112: { dep: "JFK", arr: "LHR" },
  BA117: { dep: "LHR", arr: "JFK" },
  DL401: { dep: "JFK", arr: "CDG" },
  AF007: { dep: "JFK", arr: "CDG" },
  AF112: { dep: "ORD", arr: "CDG" },
  LH401: { dep: "JFK", arr: "FRA" },
  UA900: { dep: "SFO", arr: "LHR" },
  AA100: { dep: "JFK", arr: "LHR" },
};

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
  const corridor = clean.match(/\b([A-Z]{3,4})\s*[-/→>]+\s*([A-Z]{3,4})\b/);
  if (corridor) {
    const code = corridor[1];
    if (code.length === 4) {
      const iata = code.startsWith("K") ? code.slice(1) : code;
      return { iata, icao: code };
    }
    return { iata: code, icao: IATA_TO_ICAO[code] || `K${code}` };
  }

  // Standalone 3 or 4 letter airport code anywhere in query
  const tokens = clean.split(/[^A-Z0-9]+/).filter(Boolean);
  for (const t of tokens) {
    if (IATA_TO_ICAO[t]) return { iata: t, icao: IATA_TO_ICAO[t] };
    if (/^[KPCE][A-Z]{3}$/.test(t)) {
      return { iata: t.slice(1), icao: t };
    }
  }
  if (/^[A-Z]{3}$/.test(clean)) {
    return { iata: clean, icao: IATA_TO_ICAO[clean] || `K${clean}` };
  }
  if (/^[A-Z]{4}$/.test(clean)) {
    return { iata: clean.startsWith("K") ? clean.slice(1) : clean, icao: clean };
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

  // Ground Stops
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

  // Ground Delay Programs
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

  // General Arrival/Departure Delays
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

  // Commercial closures only (ignore GA-only / VTOL-only NOTAMs)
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

async function handleRequest(routeOrFlightRaw: string) {
  const target = extractAirportTarget(routeOrFlightRaw);
  if (!target) {
    return NextResponse.json(
      {
        error: "Could not resolve an airport IATA/ICAO code from route_or_flight. Provide an airport code (e.g. JFK, ORD, LHR) or corridor (e.g. JFK-LHR).",
      },
      { status: 400 }
    );
  }

  const [faaRes, metarRes] = await Promise.allSettled([
    fetch("https://nasstatus.faa.gov/api/airport-status-information", {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }),
    fetch(`https://aviationweather.gov/api/data/metar?ids=${target.icao}&format=json`, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }),
  ]);

  let faaFinding: FaaFinding = {
    disrupted: false,
    delayMinutes: 0,
    summary: `FAA NAS feed unavailable for ${target.iata}.`,
  };
  let faaOk = false;
  if (faaRes.status === "fulfilled" && faaRes.value.ok) {
    const xml = await faaRes.value.text();
    if (xml.includes("<AIRPORT_STATUS_INFORMATION>")) {
      faaOk = true;
      faaFinding = parseFaaXmlForAirport(xml, target.iata);
    }
  }

  let metarLine = "";
  let fltCat = "";
  let wxHazard = false;
  let metarHazardDetail = "";
  let metarOk = false;

  if (metarRes.status === "fulfilled" && metarRes.value.ok) {
    const arr = await metarRes.value.json().catch(() => []);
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
        signal: AbortSignal.timeout(4500),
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

  if (!faaOk && !metarOk) {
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

  return NextResponse.json(
    {
      route_or_flight: routeOrFlightRaw.trim(),
      airport_iata: target.iata,
      airport_icao: target.icao,
      disrupted,
      status,
      delay_minutes: delayMinutes,
      reason: reasonParts.join(" "),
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
