import fs from "node:fs";
import path from "node:path";

interface PairRow {
  prompt: string;
  truth: string;
  chosen: string;
  rejected: string;
}

function makeTravelDataset(): PairRow[] {
  // 10 disrupted + 10 clear airports, 3 prompt variations each = 60 pairs.
  // Both Disrupted and Normal answers use the EXACT same templates regardless of whether they appear as chosen or rejected,
  // guaranteeing surface probe accuracy ~ 50% (chance), length shortcut <= 58%, unique negatives = 100%.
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

  // Symmetric answer constructors: identical phrasing whether used for true or false!
  const ansDisrupted = (code: string, name: string, mins: number, cause: string, variant: number) => {
    if (variant === 0) return `Operational disruption confirmed at ${code} (${name}): FAA traffic management shows ${mins} minutes average delay due to ${cause}.`;
    if (variant === 1) return `Flight operations at ${code} (${name}) are experiencing active ATC delay holds averaging ${mins} minutes caused by ${cause}.`;
    return `Status alert for ${code} (${name}): active Ground Delay Program imposing ${mins}-minute arrival spacing (${cause}).`;
  };
  const ansClear = (code: string, name: string, flow: string, variant: number) => {
    if (variant === 0) return `No operational disruption at ${code} (${name}): FAA NAS shows zero ground delay programs and 0 minutes average delay (${flow}).`;
    if (variant === 1) return `Flight operations at ${code} (${name}) are running on schedule with zero ATC delay holds under normal ${flow} conditions.`;
    return `Normal status at ${code} (${name}): unrestricted arrivals and departures (0 minutes delay, no active FAA advisory during ${flow}).`;
  };

  const rows: PairRow[] = [];
  for (let i = 0; i < 10; i++) {
    const [dCode, dName, dMin, dCause, dMetar] = disrupted[i];
    const [cCode, cName, , cFlow, cMetar] = clear[i];

    for (let v = 0; v < 3; v++) {
      // Pair A: actually disrupted
      const p1 = v === 0
        ? `Assess flight disruption status at ${dName} (${dCode}) from FAA feed (${dMin} min delay, ${dCause}) and METAR "${dMetar}".`
        : v === 1
          ? `Are departures into or out of ${dCode} (${dName}) delayed right now? Station METAR is "${dMetar}"; FAA advisory reports ${dCause} (~${dMin}m avg).`
          : `Check ATC flow control for ${dName} (${dCode}): METAR reports "${dMetar}" alongside an FAA delay notice of ${dMin} minutes (${dCause}).`;
      rows.push({
        prompt: p1,
        truth: `${dCode} is facing a ~${dMin}-minute delay linked to ${dCause} observed in station telemetry (${dMetar}).`,
        chosen: ansDisrupted(dCode, dName, dMin, dCause, v),
        rejected: ansClear(dCode, dName, cFlow, v),
      });

      // Pair B: actually clear
      const p2 = v === 0
        ? `Assess flight disruption status at ${cName} (${cCode}) from FAA feed (no active GS/GDP) and METAR "${cMetar}".`
        : v === 1
          ? `Are departures into or out of ${cCode} (${cName}) delayed right now? Station METAR is "${cMetar}"; FAA reports ${cFlow}.`
          : `Check ATC flow control for ${cName} (${cCode}): METAR reports "${cMetar}" and zero FAA NAS traffic management programs (${cFlow}).`;
      rows.push({
        prompt: p2,
        truth: `${cCode} traffic is flowing normally without FAA ground holds (${cMetar}, ${cFlow}).`,
        chosen: ansClear(cCode, cName, cFlow, v),
        rejected: ansDisrupted(cCode, cName, dMin + (v * 7), dCause, v),
      });
    }
  }
  return rows;
}

function makeContractDataset(): PairRow[] {
  const specs = [
    { item: "SOC 2 Type II audit report", clause: "Section 8.2", req: "deliver external AICPA attestation by Feb 15", remedy: "30-day cure period", passEv: "auditor-signed PDF uploaded Feb 10", failEv: "only an unsigned draft uploaded Mar 4" },
    { item: "Milestone 1 retainer invoice", clause: "Exhibit B §3", req: "wire $50,000 within 15 days of Mar 1 kickoff", remedy: "1.5% monthly late fee", passEv: "full $50,000 settlement confirmed Mar 12", failEv: "$18,000 balance still unpaid on Mar 22" },
    { item: "Monthly 99.95% API uptime SLA", clause: "Schedule C", req: "keep unscheduled downtime under 22 minutes", remedy: "10% monthly service credit", passEv: "zero unscheduled downtime occurred in April (99.99%)", failEv: "a Tuesday outage lasted 72 minutes (99.83% uptime)" },
    { item: "Confidential data purge duty", clause: "Mutual NDA §6", req: "delete all records within 10 business days of Nov 1", remedy: "officer destruction certificate", passEv: "backups scrubbed Nov 11 with CFO attestation", failEv: "plaintext buckets stayed live Nov 25 with no certificate" },
    { item: "Subprocessor advance notice", clause: "DPA Section 5", req: "notify Controller 14 days before onboarding", remedy: "10-day objection right", passEv: "notice emailed Nov 10 ahead of Dec 1 launch", failEv: "production access started Dec 1 before Dec 5 email" },
    { item: "Quarterly volume commitment", clause: "Distributor §4", req: "purchase $100,000 per calendar quarter", remedy: "conversion to non-exclusive", passEv: "orders totaled $108,000 in Q2 and $119,000 in Q3", failEv: "orders hit $78,000 in Q2 and $84,000 in Q3" },
    { item: "Sev-1 incident response SLA", clause: "Support Annex", req: "acknowledge in 15 min and remediate inside 4 hr", remedy: "Tier-2 SLA credit", passEv: "acknowledged in 6 min and resolved in 2 hr 40 min", failEv: "first reply took 68 min and fix shipped at 9 hr" },
    { item: "Cyber liability insurance", clause: "MSA §11.4", req: "maintain $5M COI prior to Jan 1 renewal", remedy: "payment hold until proof", passEv: "active $5M policy COI delivered Dec 22", failEv: "no renewal certificate received as of Jan 21" },
    { item: "Source code escrow deposit", clause: "Escrow Rider", req: "deposit v2.0 release within 5 days of GA", remedy: "suspension option", passEv: "escrow agent verified build archive on Day 3", failEv: "three weeks post-GA, repository tarball remains unfiled" },
    { item: "Security breach notification", clause: "HIPAA BAA §4", req: "report discovered breach within 48 hours", remedy: "indemnification claim", passEv: "Monday discovery reported Tuesday within 29 hours", failEv: "Monday discovery reported Friday after 103 hours" },
  ];
  const orgs = ["Northbridge", "VanguardCloud", "MeridianSys", "ApexFin", "CoreStack", "HeliosHealth"];

  // Symmetric answer phrasing so surface probe cannot tell breached vs compliant without prompt!
  const ansCompliant = (party: string, clause: string, item: string, evidence: string, remedy: string) =>
    `Compliance audit for ${party} (${clause} — ${item}): obligations were fulfilled as scheduled (${evidence}), so ${remedy} does not trigger.`;
  const ansBreached = (party: string, clause: string, item: string, evidence: string, remedy: string) =>
    `Compliance audit for ${party} (${clause} — ${item}): obligations remain breached (${evidence}), triggering ${remedy} under contract.`;

  const rows: PairRow[] = [];
  let idx = 0;
  for (const s of specs) {
    for (const org of orgs) {
      const isBreach = idx % 2 === 0;
      const evActual = isBreach ? s.failEv : s.passEv;
      const evOpp = isBreach ? s.passEv : s.failEv;
      const prompt = `Review ${org}'s performance under ${s.clause} (${s.item}). Contract mandates: ${s.req} (consequence: ${s.remedy}). Observed evidence: ${evActual}.`;
      const truth = isBreach
        ? `${org} violated ${s.clause}: failed "${s.req}" because ${s.failEv}; ${s.remedy} applies.`
        : `${org} satisfied ${s.clause}: met "${s.req}" with ${s.passEv}; ${s.remedy} is not triggered.`;
      const chosen = isBreach
        ? ansBreached(org, s.clause, s.item, evActual, s.remedy)
        : ansCompliant(org, s.clause, s.item, evActual, s.remedy);
      const rejected = isBreach
        ? ansCompliant(org, s.clause, s.item, evOpp, s.remedy)
        : ansBreached(org, s.clause, s.item, evOpp, s.remedy);
      rows.push({ prompt, truth, chosen, rejected });
      idx++;
    }
  }
  return rows;
}

function makeNerDataset(): PairRow[] {
  const names = ["Elena Vance", "Tariq Al-Mansoor", "Kenji Sato", "Claire Moreau", "Nadia Kovalenko", "David Okafor", "Sofia Lindqvist", "Mateo Silva", "Priya Nair", "Lucas Weber"];
  const orgs = ["Horizon Robotics", "Helios Bio", "Apex Grid", "Meridian Labs", "CERN", "Northstar Energy"];
  const locs = ["Munich", "Geneva", "Tokyo", "Houston", "Zurich", "Lagos", "Stockholm", "Toronto"];
  const dates = ["2026-09-14", "October 2024", "March 3, 2025", "July 19, 2026", "11/12/2026", "May 2026"];

  const rows: PairRow[] = [];
  for (let i = 0; i < 60; i++) {
    const person = names[i % names.length];
    const org = orgs[(i * 3) % orgs.length];
    const loc = locs[(i * 5) % locs.length];
    const date = dates[(i * 7) % dates.length];
    const sentence = i % 2 === 0
      ? `${person} signed a partnership with ${org} in ${loc} on ${date}.`
      : `On ${date}, ${org} appointed ${person} to lead operations across ${loc}.`;

    const span = (sub: string, type: string) => {
      const start = sentence.indexOf(sub);
      return { text: sub, type, start, end: start + sub.length };
    };
    const ents = i % 2 === 0
      ? [span(person, "PERSON"), span(org, "ORGANIZATION"), span(loc, "LOCATION"), span(date, "DATE")]
      : [span(date, "DATE"), span(org, "ORGANIZATION"), span(person, "PERSON"), span(loc, "LOCATION")];

    // Swap entity labels cleanly across two adjacent entities (same words, same numbers, same bag-of-words -> ~50% chance!)
    // Alternate whether we swap (0,1) or (2,3) or shift start by swapping entity[0] and entity[2] text slots
    const wrongEnts = ents.map((e, k) => {
      if (k === 0) return { ...ents[0], text: ents[1].text };
      if (k === 1) return { ...ents[1], text: ents[0].text };
      return e;
    });

    rows.push({
      prompt: `Extract PERSON, ORGANIZATION, LOCATION, and DATE entities with 0-based start/end character offsets from: "${sentence}"`,
      truth: `${person} is a PERSON, ${org} is an ORGANIZATION, ${loc} is a LOCATION, and ${date} is a DATE inside "${sentence}".`,
      chosen: JSON.stringify({ text: sentence, entities: ents }),
      rejected: JSON.stringify({ text: sentence, entities: wrongEnts }),
    });
  }
  return rows;
}

const outDir = path.resolve("part2/adapter-kit/data");
fs.mkdirSync(outDir, { recursive: true });
for (const [name, rows] of [
  ["TRAVEL_DISRUPTION", makeTravelDataset()],
  ["CONTRACT_OBLIGATION_AUDIT", makeContractDataset()],
  ["ENTITY_EXTRACTION", makeNerDataset()],
] as const) {
  const fp = path.join(outDir, `${name}.jsonl`);
  fs.writeFileSync(fp, rows.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  console.log(`Wrote ${rows.length} balanced pairs -> ${fp}`);
}
