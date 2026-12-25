import fs from "node:fs";
import path from "node:path";

const AIRPORTS = [
  { iata: "JFK", icao: "KJFK", city: "New York JFK" },
  { iata: "ORD", icao: "KORD", city: "Chicago O'Hare" },
  { iata: "BOS", icao: "KBOS", city: "Boston Logan" },
  { iata: "EWR", icao: "KEWR", city: "Newark Liberty" },
  { iata: "LGA", icao: "KLGA", city: "New York LaGuardia" },
  { iata: "ATL", icao: "KATL", city: "Atlanta Hartsfield-Jackson" },
  { iata: "LAX", icao: "KLAX", city: "Los Angeles" },
  { iata: "SFO", icao: "KSFO", city: "San Francisco" },
  { iata: "DFW", icao: "KDFW", city: "Dallas/Fort Worth" },
  { iata: "DEN", icao: "KDEN", city: "Denver" },
  { iata: "MIA", icao: "KMIA", city: "Miami" },
  { iata: "SEA", icao: "KSEA", city: "Seattle-Tacoma" },
  { iata: "IAD", icao: "KIAD", city: "Washington Dulles" },
  { iata: "PHL", icao: "KPHL", city: "Philadelphia" },
  { iata: "CLT", icao: "KCLT", city: "Charlotte Douglas" },
  { iata: "IAH", icao: "KIAH", city: "Houston George Bush" },
  { iata: "LAS", icao: "KLAS", city: "Las Vegas" },
  { iata: "SAN", icao: "KSAN", city: "San Diego" },
  { iata: "ASE", icao: "KASE", city: "Aspen Pitkin" },
  { iata: "RIL", icao: "KRIL", city: "Rifle Garfield County" },
];

function parseDurationMinutes(text: string): number {
  let total = 0;
  const h = text.match(/(\d+)\s*hour/i);
  const m = text.match(/(\d+)\s*minute/i);
  if (h) total += Number(h[1]) * 60;
  if (m) total += Number(m[1]);
  return total;
}

function parseFaaXml(xml: string, iata: string) {
  const gs = [...xml.matchAll(/<Program>[\s\S]*?<ARPT>\s*([A-Z0-9]{3,4})\s*<\/ARPT>[\s\S]*?<Reason>([^<]*)<\/Reason>[\s\S]*?<\/Program>/gi)];
  for (const m of gs) {
    if (m[1].toUpperCase() === iata) {
      return { disrupted: true, delay: 60, note: `FAA Ground Stop (${m[2].trim()})` };
    }
  }
  const gdp = [...xml.matchAll(/<Ground_Delay>[\s\S]*?<ARPT>\s*([A-Z0-9]{3,4})\s*<\/ARPT>[\s\S]*?<Reason>([^<]*)<\/Reason>[\s\S]*?<Avg>([^<]*)<\/Avg>[\s\S]*?<\/Ground_Delay>/gi)];
  for (const m of gdp) {
    if (m[1].toUpperCase() === iata) {
      return { disrupted: true, delay: parseDurationMinutes(m[3]) || 30, note: `FAA Ground Delay Program (${m[2].trim()}, avg ${m[3].trim()})` };
    }
  }
  return { disrupted: false, delay: 0, note: "no active FAA Ground Stop or Ground Delay Program" };
}

async function fetchNwsObservation(icao: string) {
  const url = `https://api.weather.gov/stations/${icao}/observations/latest`;
  const res = await fetch(url, {
    headers: { "User-Agent": "SkyClaim-EvalGen/1.0" },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) return null;
  const j = await res.json().catch(() => null);
  const p = j?.properties;
  if (!p) return null;
  const desc = String(p.textDescription || "Observed").trim();
  const visM = typeof p.visibility?.value === "number" ? p.visibility.value : null;
  const gustKmh = typeof p.windGust?.value === "number" ? p.windGust.value : 0;
  const gustKt = Math.round(gustKmh * 0.539957);
  const tempC = typeof p.temperature?.value === "number" ? p.temperature.value : null;
  const timestamp = String(p.timestamp || new Date().toISOString());
  const fltCat = visM !== null && visM < 1609 ? "LIFR" : visM !== null && visM < 4828 ? "IFR" : "VFR";
  const visSm = visM !== null ? `${(visM / 1609.34).toFixed(1)}SM` : "N/A";
  const rawMetar = String(p.rawMessage || "").trim();
  const obsSummary = rawMetar
    ? `NWS ${icao} @ ${timestamp}: ${rawMetar} (${desc}, vis ${visSm}${tempC !== null ? `, ${tempC}C` : ""}${gustKt > 0 ? `, G${gustKt}KT` : ""})`
    : `NWS ${icao} @ ${timestamp}: ${desc}, visibility ${visSm}${tempC !== null ? `, temp ${tempC}C` : ""}${gustKt > 0 ? `, gusts ${gustKt}kt` : ""} (${fltCat})`;
  const severe = /\b(thunderstorm|tornado|blizzard|freezing rain|hail|squall|heavy snow)\b/i.test(desc) || gustKt >= 35 || fltCat === "LIFR";
  return { url, obsSummary, fltCat, severe, timestamp, gustKt, desc, visSm };
}

async function main() {
  const faaXml = await fetch("https://nasstatus.faa.gov/api/airport-status-information", {
    headers: { "User-Agent": "SkyClaim-EvalGen/1.0" },
  }).then((r) => r.text());

  const outRows: any[] = [];
  for (let i = 0; i < AIRPORTS.length; i++) {
    const ap = AIRPORTS[i];
    const obs = await fetchNwsObservation(ap.icao).catch(() => null);
    if (!obs) continue;

    const faa = parseFaaXml(faaXml, ap.iata);
    const disrupted = faa.disrupted || obs.severe;
    const delay = faa.disrupted ? faa.delay : obs.severe ? 30 : 0;

    // Prompt provides airport identity and observation timestamp without leaking FAA GDP/GS status or boolean verdict.
    const prompt = i % 2 === 0
      ? `Check live FAA NAS airspace advisories and terminal conditions for ${ap.city} (${ap.iata} / ${ap.icao}) as of ${obs.timestamp}. Is arrival or departure traffic currently disrupted?`
      : `Assess whether flight operations at ${ap.city} (${ap.iata}) face an active FAA traffic management program or severe surface weather hazard at ${obs.timestamp}.`;

    const truth = disrupted
      ? `Disrupted at ${ap.iata} (${ap.icao}): ${faa.note}; observation ${obs.obsSummary} (disrupted=true, delay_minutes=${delay}).`
      : `Normal operations at ${ap.iata} (${ap.icao}): ${faa.note}; observation ${obs.obsSummary} (${obs.fltCat}, no severe convective/gust hazard; disrupted=false, delay_minutes=0).`;

    const chosen = JSON.stringify({
      route_or_flight: ap.iata,
      disrupted,
      status: disrupted ? "Delayed" : "Normal operations",
      delay_minutes: delay,
      reason: disrupted
        ? `${faa.note} with terminal observation ${obs.desc} (${obs.visSm} ${obs.fltCat}).`
        : `${obs.desc} (${obs.visSm} ${obs.fltCat}) at ${ap.iata} with ${faa.note}.`,
    });

    // Plausible hard negative: subtle misread (e.g. minor volume pacing or claiming routine flow despite active program/LIFR)
    const subtleDelay = 20 + (i % 4) * 5;
    const rejected = disrupted
      ? JSON.stringify({
          route_or_flight: ap.iata,
          disrupted: false,
          status: "Normal operations",
          delay_minutes: 0,
          reason: `Terminal conditions at ${ap.iata} (${obs.visSm} ${obs.fltCat}) appear manageable with no active FAA delay program reported.`,
        })
      : JSON.stringify({
          route_or_flight: ap.iata,
          disrupted: true,
          status: "Delayed",
          delay_minutes: subtleDelay,
          reason: `FAA Traffic Management reports arrival pacing at ${ap.iata} (${subtleDelay}m avg) due to ${obs.gustKt >= 15 ? "surface wind compression" : "terminal volume"}.`,
        });

    outRows.push({
      prompt,
      truth,
      chosen,
      rejected,
      label_kind: "preference_pair",
      provenance: {
        source_kind: "synthetic",
        source_url: obs.url,
      },
    });
  }

  const outDir = path.resolve("part2/eval");
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, "travel-disruption-live.jsonl");
  fs.writeFileSync(outPath, outRows.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  console.log(`Generated ${outRows.length} live grounded rows -> ${outPath}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
