import fs from "node:fs";
import path from "node:path";

interface PairRow {
  prompt: string;
  truth: string;
  chosen: string;
  rejected: string;
}

function makeTravelDatasetV3(): PairRow[] {
  const disrupted = [
    ["DEN", "Denver International", 68, "thunderstorm squalls", "KDEN +TSRA 29028G44KT 2SM BKN012"],
    ["ORD", "Chicago O'Hare", 54, "low overcast ILS spacing", "KORD OVC006 1SM BR -DZ 07016KT"],
    ["LGA", "New York LaGuardia", 82, "crosswind gusts", "KLGA 28024G38KT 8SM FEW035"],
    ["EWR", "Newark Liberty", 95, "terminal arrival congestion", "KEWR 18020G31KT 4SM -RA BKN014"],
    ["SFO", "San Francisco Intl", 47, "marine stratus ceiling", "KSFO OVC008 2SM BR 28014KT"],
    ["BOS", "Boston Logan", 61, "freezing drizzle de-icing", "KBOS -FZDZ BR OVC005 M01/M02"],
    ["SEA", "Seattle-Tacoma", 39, "dense fog LIFR", "KSEA 1/4SM FG VV002 06/06"],
    ["JFK", "New York JFK", 112, "convective ground stop", "KJFK +TSRA SQ 31032G50KT 3/4SM"],
    ["MSP", "Minneapolis-St. Paul", 73, "blowing snow operations", "KMSP 1/2SM +SN BLSN VV004 M08/M10"],
    ["PHL", "Philadelphia Intl", 44, "runway wind pacing", "KPHL 30025G40KT 9SM SCT040"],
  ] as const;

  const clear = [
    ["ATL", "Atlanta Hartsfield", 0, "unrestricted VFR traffic", "KATL 10SM SKC 24/10 A3012"],
    ["PHX", "Phoenix Sky Harbor", 0, "dry clear skies", "KPHX 10SM FEW120 31/04 A2998"],
    ["LAX", "Los Angeles Intl", 0, "normal coastal VFR", "KLAX 10SM SCT045 21/13 A3005"],
    ["MIA", "Miami Intl", 0, "nominal southeast flow", "KMIA 10SM FEW040 28/21 A3001"],
    ["DFW", "Dallas/Fort Worth", 0, "dual-runway VFR flow", "KDFW 10SM SKC 23/09 A3009"],
    ["LAS", "Las Vegas Harry Reid", 0, "open desert VFR", "KLAS 10SM FEW100 26/02 A2996"],
    ["IAH", "Houston Bush", 0, "smooth gulf coast flow", "KIAH 10SM SCT055 25/18 A3006"],
    ["CLT", "Charlotte Douglas", 0, "clear Piedmont VFR", "KCLT 10SM SKC 19/08 A3014"],
    ["DTW", "Detroit Metro", 0, "standard dry VFR", "KDTW 10SM FEW060 M02/M07 A3018"],
    ["SLC", "Salt Lake City", 0, "high-visibility VFR", "KSLC 10SM SKC 14/M02 A3020"],
  ] as const;

  // Keep JSON-formatted answers so chosen/rejected share identical keys and lexical tokens (surface probe ~50%, ref overlap ~50%)
  const rows: PairRow[] = [];
  for (let i = 0; i < 10; i++) {
    const [dCode, dName, dMin, dCause, dMetar] = disrupted[i];
    const [cCode, cName, , cFlow, cMetar] = clear[i];

    for (let v = 0; v < 3; v++) {
      // Disrupted case: truth states actual disruption; rejected flips boolean & delay to 0/false
      rows.push({
        prompt: `Assess operational flight disruption at ${dName} (${dCode}). FAA advisory: ${dCause} (${dMin} min avg). Station METAR: "${dMetar}". Variant ${v + 1}.`,
        truth: `${dCode} is currently experiencing ATC disruption (${dMin}m avg hold due to ${dCause}; METAR ${dMetar}).`,
        chosen: JSON.stringify({ airport: dCode, disrupted: true, status: "Delayed", delay_minutes: dMin, cause: dCause }),
        rejected: JSON.stringify({ airport: dCode, disrupted: false, status: "Normal", delay_minutes: 0, cause: dCause }),
      });

      // Clear case: truth states normal ops; rejected flips boolean & injects fake delay
      const fakeMin = 35 + ((i * 11 + v * 7) % 60);
      rows.push({
        prompt: `Assess operational flight disruption at ${cName} (${cCode}). FAA NAS: no GS/GDP (${cFlow}). Station METAR: "${cMetar}". Variant ${v + 1}.`,
        truth: `${cCode} is operating normally with 0m hold under ${cFlow} (METAR ${cMetar}).`,
        chosen: JSON.stringify({ airport: cCode, disrupted: false, status: "Normal", delay_minutes: 0, cause: cFlow }),
        rejected: JSON.stringify({ airport: cCode, disrupted: true, status: "Delayed", delay_minutes: fakeMin, cause: cFlow }),
      });
    }
  }
  return rows;
}

function makeWeatherVerifyDataset(): PairRow[] {
  const cities = [
    ["London, GB", "2026-11-12", 12.4, 6.1, 14.2, "Moderate rain", 11.0, 0.0],
    ["Lisbon, PT", "2026-11-18", 18.8, 12.3, 12.0, "Heavy rain", 12.0, 0.2],
    ["Chicago, US", "2026-12-03", -2.1, -9.4, 18.5, "Heavy snow fall", 15.0, 0.0],
    ["Tokyo, JP", "2026-10-22", 21.5, 14.0, 0.0, "Clear sky", 0.0, 34.0],
    ["Paris, FR", "2026-11-05", 13.7, 7.2, 0.4, "Overcast", 0.0, 26.5],
    ["New York, US", "2026-12-10", 5.8, -0.5, 22.0, "Moderate rain", 20.0, 0.0],
    ["Miami, US", "2026-10-14", 29.4, 23.1, 41.2, "Thunderstorm", 38.0, 0.0],
    ["Berlin, DE", "2026-11-27", 4.6, -1.2, 0.0, "Mainly clear", 0.0, 19.4],
    ["Toronto, CA", "2026-12-01", 1.2, -5.8, 9.6, "Moderate snow fall", 10.0, 0.0],
    ["Madrid, ES", "2026-11-09", 16.9, 6.8, 0.0, "Clear sky", 0.0, 28.0],
  ] as const;

  const rows: PairRow[] = [];
  for (let i = 0; i < cities.length; i++) {
    const [loc, date, tmax, tmin, obsRain, cond, fcRain1, fcRain2] = cities[i];
    for (let v = 0; v < 6; v++) {
      const claimHit = v % 2 === 0;
      const forecastRain = claimHit ? fcRain1 : fcRain2;
      const verified = Math.abs(obsRain - forecastRain) <= 5.0;
      const pTag = ["station reanalysis", "ERA5 archive check", "daily verification", "surface gauge audit", "historical precip check", "meteorological log"][v];

      rows.push({
        prompt: `Verify forecast (${pTag}) for ${loc} on ${date}: forecast called for ${forecastRain} mm precipitation. Observed archive: high ${tmax}°C, low ${tmin}°C, precipitation ${obsRain} mm (${cond}). Did the forecast verify?`,
        truth: `${loc} on ${date} recorded ${obsRain} mm (${cond}, ${tmin}–${tmax}°C) vs ${forecastRain} mm forecast; verified=${verified}.`,
        chosen: JSON.stringify({ location: loc, date, observed_precipitation_mm: obsRain, forecast_mm: forecastRain, verified, condition: cond }),
        rejected: JSON.stringify({ location: loc, date, observed_precipitation_mm: obsRain, forecast_mm: forecastRain, verified: !verified, condition: cond }),
      });
    }
  }
  return rows;
}

const outDir = path.resolve("part2/adapter-kit/data");
fs.mkdirSync(outDir, { recursive: true });
for (const [name, rows] of [
  ["TRAVEL_DISRUPTION", makeTravelDatasetV3()],
  ["WEATHER_FORECAST_VERIFY", makeWeatherVerifyDataset()],
] as const) {
  const fp = path.join(outDir, `${name}.jsonl`);
  fs.writeFileSync(fp, rows.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  console.log(`Wrote ${rows.length} balanced pairs -> ${fp}`);
}
