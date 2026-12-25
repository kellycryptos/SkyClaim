import fs from "node:fs";
import path from "node:path";
import { buildContractDatasets, buildNerDatasets, type EvalPairRow } from "./build-adapter-data-v2.ts";

function makeTravelDatasets(): { train: EvalPairRow[]; heldout: EvalPairRow[] } {
  const trainDisrupted = [
    ["DEN", "Denver International", 68, "thunderstorm squalls", "KDEN 29028G44KT 2SM +TSRA SQ BKN012 OVC020 18/15 A2978"],
    ["ORD", "Chicago O'Hare", 54, "low IFR ceiling & ILS spacing", "KORD 07016KT 1SM BR -DZ OVC006 08/07 A2989"],
    ["LGA", "New York LaGuardia", 82, "crosswind gusts & runway flow", "KLGA 28024G38KT 8SM FEW035 16/06 A2991"],
    ["EWR", "Newark Liberty", 95, "convective arrival congestion", "KEWR 18020G31KT 3SM TSRA BKN014 OVC024 21/18 A2984"],
    ["SFO", "San Francisco Intl", 47, "marine stratus single-runway ILS", "KSFO 28014KT 2SM BR OVC008 13/11 A3002"],
    ["BOS", "Boston Logan", 61, "freezing drizzle de-icing hold", "KBOS 04018KT 1SM -FZDZ BR OVC005 M01/M02 A2995"],
    ["SEA", "Seattle-Tacoma", 39, "dense LIFR fog", "KSEA 16005KT 1/4SM FG VV002 06/06 A3011"],
    ["JFK", "New York JFK", 112, "convective squall ground stop", "KJFK 31032G50KT 3/4SM +TSRA SQ BKN010 20/18 A2974"],
    ["MSP", "Minneapolis-St. Paul", 73, "heavy blowing snow", "KMSP 34022G34KT 1/2SM +SN BLSN VV004 M08/M10 A2982"],
    ["PHL", "Philadelphia Intl", 44, "strong crosswind gusts", "KPHL 30025G40KT 9SM SCT040 15/03 A2993"],
    ["BWI", "Baltimore/Washington", 52, "thunderstorm arrival metering", "KBWI 24019G33KT 2SM TSRA BKN015 22/19 A2986"],
    ["MDW", "Chicago Midway", 64, "freezing rain & braking action", "KMDW 05017KT 1SM -FZRA BR OVC007 M01/M02 A2990"],
  ] as const;

  const trainClear = [
    ["ATL", "Atlanta Hartsfield", "unrestricted VFR flow", "KATL 21008KT 10SM SKC 24/10 A3012"],
    ["PHX", "Phoenix Sky Harbor", "dry clear VFR skies", "KPHX 11006KT 10SM FEW120 31/04 A2998"],
    ["LAX", "Los Angeles Intl", "normal coastal VFR", "KLAX 25010KT 10SM SCT045 21/13 A3005"],
    ["MIA", "Miami Intl", "nominal southeast flow", "KMIA 12011KT 10SM FEW040 28/21 A3001"],
    ["DFW", "Dallas/Fort Worth", "dual-runway VFR flow", "KDFW 17009KT 10SM SKC 23/09 A3009"],
    ["LAS", "Las Vegas Harry Reid", "open desert VFR", "KLAS 20007KT 10SM FEW100 26/02 A2996"],
    ["IAH", "Houston Bush", "smooth gulf coast flow", "KIAH 15008KT 10SM SCT055 25/18 A3006"],
    ["CLT", "Charlotte Douglas", "clear Piedmont VFR", "KCLT 19006KT 10SM SKC 19/08 A3014"],
    ["DTW", "Detroit Metro", "standard dry VFR", "KDTW 27009KT 10SM FEW060 M02/M07 A3018"],
    ["SLC", "Salt Lake City", "high-visibility VFR", "KSLC 16007KT 10SM SKC 14/M02 A3020"],
    ["MCO", "Orlando Intl", "nominal Florida VFR", "KMCO 09008KT 10SM FEW050 26/17 A3010"],
    ["SAN", "San Diego Intl", "clear Pacific VFR", "KSAN 28009KT 10SM FEW035 20/12 A3007"],
  ] as const;

  const heldDisrupted = [
    ["AUS", "Austin-Bergstrom", 58, "convective cell metering", "KAUS 22026G41KT 2SM TSRA BKN016 24/20 A2983"],
    ["TPA", "Tampa Intl", 49, "squall line & windshear", "KTPA 26024G39KT 1 1/2SM +TSRA OVC012 27/23 A2985"],
    ["CLE", "Cleveland Hopkins", 63, "lake-effect heavy snow", "KCLE 32022G35KT 1/2SM +SN VV005 M04/M05 A2988"],
    ["PDX", "Portland Intl", 42, "dense freezing fog LIFR", "KPDX 11004KT 1/4SM FZFG VV002 M01/M01 A3016"],
  ] as const;

  const heldClear = [
    ["BNA", "Nashville Intl", "normal VFR traffic", "KBNA 18007KT 10SM SKC 20/07 A3015"],
    ["RDU", "Raleigh-Durham", "clear East Coast VFR", "KRDU 21008KT 10SM FEW080 18/06 A3013"],
    ["SMF", "Sacramento Intl", "unrestricted valley VFR", "KSMF 15006KT 10SM SKC 22/08 A3009"],
    ["STL", "St. Louis Lambert", "nominal Midwest VFR", "KSTL 23009KT 10SM FEW070 17/05 A3011"],
  ] as const;

  const windows = ["07:45Z", "11:20Z", "15:10Z", "19:35Z", "22:50Z"];

  // Symmetric constructors: identical phrasing/length whether used as chosen or rejected!
  const ansDisrupted = (code: string, name: string, win: string, mins: number, detail: string, v: number) =>
    v % 2 === 0
      ? JSON.stringify({ route_or_flight: code, as_of: win, disrupted: true, status: "Delayed", delay_minutes: mins, reason: `${detail} at ${code}` })
      : `Operational status at ${code} (${name}) at ${win}: disrupted (avg ${mins}m hold due to ${detail}).`;

  const ansClear = (code: string, name: string, win: string, detail: string, v: number) =>
    v % 2 === 0
      ? JSON.stringify({ route_or_flight: code, as_of: win, disrupted: false, status: "Normal", delay_minutes: 0, reason: `${detail} at ${code}` })
      : `Operational status at ${code} (${name}) at ${win}: on schedule (0m hold under ${detail}).`;

  const buildSplit = (
    dispList: typeof trainDisrupted | typeof heldDisrupted,
    clrList: typeof trainClear | typeof heldClear,
    variantsPerAirport: number
  ) => {
    const rows: EvalPairRow[] = [];
    for (let i = 0; i < dispList.length; i++) {
      const [dCode, dName, dMin, dCause, dMetar] = dispList[i];
      const [cCode, cName, cFlow, cMetar] = clrList[i % clrList.length];

      for (let v = 0; v < variantsPerAirport; v++) {
        const win = windows[(i + v) % windows.length];
        const adjMin = dMin + v * 4;

        // Disrupted prompt gives ONLY raw METAR + station + time (no answer leak)
        const pDisp = v % 3 === 0
          ? `Assess departure/arrival disruption risk at ${dName} (${dCode}) at ${win} given terminal METAR "${dMetar}".`
          : v % 3 === 1
            ? `Check flight operations at ${dCode} (${dName}) at ${win}; live surface observation reports "${dMetar}".`
            : `Evaluate whether ${dName} (${dCode}) is experiencing weather or flow-control delays at ${win} under METAR "${dMetar}".`;

        const tDisp = `STATUS=DISRUPTED (${dCode}, ${win}, ${adjMin}m): METAR ${dMetar}.`;
        const cDisp = ansDisrupted(dCode, dName, win, adjMin, dCause, v);
        const rDisp = ansClear(dCode, dName, win, cFlow, v);

        rows.push({
          prompt: pDisp,
          truth: tDisp,
          chosen: cDisp,
          rejected: rDisp,
          label_kind: "preference_pair",
          provenance: { source_kind: "synthetic", source_url: "https://aviationweather.gov/api/data/metar" },
        });

        const pClr = v % 3 === 0
          ? `Assess departure/arrival disruption risk at ${cName} (${cCode}) at ${win} given terminal METAR "${cMetar}".`
          : v % 3 === 1
            ? `Check flight operations at ${cCode} (${cName}) at ${win}; live surface observation reports "${cMetar}".`
            : `Evaluate whether ${cName} (${cCode}) is experiencing weather or flow-control delays at ${win} under METAR "${cMetar}".`;

        const fakeMin = 24 + ((i * 7 + v * 5) % 28);
        const tClr = `STATUS=NORMAL (${cCode}, ${win}, 0m): METAR ${cMetar}.`;
        const cClr = ansClear(cCode, cName, win, cFlow, v);
        const rClr = ansDisrupted(cCode, cName, win, fakeMin, dCause, v);

        rows.push({
          prompt: pClr,
          truth: tClr,
          chosen: cClr,
          rejected: rClr,
          label_kind: "preference_pair",
          provenance: { source_kind: "synthetic", source_url: "https://aviationweather.gov/api/data/metar" },
        });
      }
    }
    return rows;
  };

  return {
    train: buildSplit(trainDisrupted, trainClear, 5),
    heldout: buildSplit(heldDisrupted, heldClear, 4),
  };
}

function makeWeatherVerifyDatasets(): { train: EvalPairRow[]; heldout: EvalPairRow[] } {
  const trainCities = [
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

  const heldCities = [
    ["Dublin, IE", "2026-11-14", 10.1, 4.9, 13.5, "Moderate rain", 12.0, 0.0],
    ["Zurich, CH", "2026-11-29", 3.4, -2.0, 0.2, "Mainly clear", 0.0, 16.8],
  ] as const;

  const sources = ["ERA5", "METAR", "SYNOP", "NOAA", "DWD", "ECMWF"];
  const build = (cities: typeof trainCities | typeof heldCities) => {
    const rows: EvalPairRow[] = [];
    for (let i = 0; i < cities.length; i++) {
      const [loc, baseDate, tmax, tmin, obsRain, cond, fcRain1, fcRain2] = cities[i];
      for (let v = 0; v < 6; v++) {
        const claimHit = v % 2 === 0;
        const forecastRain = Number(((claimHit ? fcRain1 : fcRain2) + v * 0.1).toFixed(1));
        const obsAdj = Number((obsRain + (v % 3) * 0.1).toFixed(1));
        const verified = Math.abs(obsAdj - forecastRain) <= 5.0;
        const src = sources[v];

        rows.push({
          prompt: `Verify ${src} precipitation forecast for ${loc} on ${baseDate}: projected ${forecastRain} mm vs archive observation high ${tmax}°C, low ${tmin}°C, ${obsAdj} mm (${cond}).`,
          truth: `${loc} ${baseDate}: ${obsAdj} mm observed (${cond}, ${tmin}..${tmax}°C) vs ${forecastRain} mm projected (${src}).`,
          chosen: JSON.stringify({ location: loc, date: baseDate, source: src, observed_mm: obsAdj, forecast_mm: forecastRain, verified, condition: cond }),
          rejected: JSON.stringify({ location: loc, date: baseDate, source: src, observed_mm: obsAdj, forecast_mm: forecastRain, verified: !verified, condition: cond }),
          label_kind: "preference_pair",
          provenance: { source_kind: "synthetic", source_url: "https://archive-api.open-meteo.com/v1/archive" },
        });
      }
    }
    return rows;
  };

  return { train: build(trainCities), heldout: build(heldCities) };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("build-adapter-data-v3.ts")) {
  const travel = makeTravelDatasets();
  const contract = buildContractDatasets();
  const ner = buildNerDatasets();
  const wx = makeWeatherVerifyDatasets();

  const dataDir = path.resolve("part2/adapter-kit/data");
  const heldDir = path.resolve("part2/adapter-kit/data/heldout");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(heldDir, { recursive: true });

  const sets: Array<[string, { train: EvalPairRow[]; heldout: EvalPairRow[] }]> = [
    ["TRAVEL_DISRUPTION", travel],
    ["CONTRACT_OBLIGATION_AUDIT", contract],
    ["ENTITY_EXTRACTION", ner],
    ["WEATHER_FORECAST_VERIFY", wx],
  ];

  for (const [name, ds] of sets) {
    fs.writeFileSync(path.join(dataDir, `${name}.jsonl`), ds.train.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
    fs.writeFileSync(path.join(heldDir, `${name}.jsonl`), ds.heldout.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
    console.log(`${name}: train=${ds.train.length}, heldout=${ds.heldout.length}`);
  }
}
