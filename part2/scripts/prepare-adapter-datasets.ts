import fs from "node:fs";
import path from "node:path";
import { submitEvalFile } from "./evalpool.ts";

// Consolidate and clean training datasets for 3 unclaimed Evaluator Adapter families:
// 1. TRAVEL_DISRUPTION
// 2. CONTRACT_OBLIGATION_AUDIT
// 3. ENTITY_EXTRACTION

function stripForTraining(jsonlPath: string): Array<{ prompt: string; truth: string; chosen: string; rejected: string }> {
  if (!fs.existsSync(jsonlPath)) return [];
  const rows: Array<{ prompt: string; truth: string; chosen: string; rejected: string }> = [];
  for (const line of fs.readFileSync(jsonlPath, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const o = JSON.parse(line);
    if (o.label_kind === "truth_source" || !o.truth || !o.prompt || !o.chosen || !o.rejected) continue;
    rows.push({
      prompt: String(o.prompt),
      truth: String(o.truth),
      chosen: String(o.chosen),
      rejected: String(o.rejected),
    });
  }
  return rows;
}

const TRAVEL_SYNTHETIC_EXTRA = [
  {
    prompt: "Is United Airlines flight UA1420 from Denver (DEN) to Chicago (ORD) delayed given FAA Ground Delay Program at ORD averaging 74 minutes due to thunderstorms?",
    truth: "Disrupted (disrupted: true, delay_minutes: 74). FAA NAS has an active Ground Delay Program at ORD for thunderstorms (avg 74 minutes), matching severe convective hazard.",
    chosen: "Delayed: ORD has an active FAA Ground Delay Program for thunderstorms averaging 74 minutes. Expect gate or arrival delays for UA1420.",
    rejected: "On time: Denver departures to Chicago face zero air traffic control delays or weather restrictions today.",
  },
  {
    prompt: "Check disruption risk for Delta flight DL412 landing at New York LaGuardia (LGA) where METAR reports KLGA +TSRA BKN008 OVC014 wind 29028G44KT and FAA Ground Stop is active.",
    truth: "Disrupted (disrupted: true). FAA Ground Stop is active at LGA with heavy thunderstorms (+TSRA), low ceiling BKN008 (800 ft), and 44 kt gusts.",
    chosen: "Disrupted: LGA has an active FAA Ground Stop alongside METAR +TSRA, 800ft IFR ceiling, and 44kt gusts.",
    rejected: "Clear operations: VFR conditions prevail at LaGuardia with light winds and no FAA traffic management programs.",
  },
  {
    prompt: "Verify airport status for Phoenix Sky Harbor (PHX): FAA NAS lists no Ground Stop or Ground Delay Program; KPHX METAR shows 10SM SKC 34/08 A2992.",
    truth: "Not disrupted (disrupted: false, delay_minutes: 0). FAA NAS reports normal operations at PHX and METAR confirms clear VFR conditions (10SM visibility, sky clear).",
    chosen: "Normal operations at PHX (disrupted: false, delay_minutes: 0). No FAA GDP/GS and METAR indicates clear skies with 10SM visibility.",
    rejected: "Severe disruption: PHX airport is closed under an indefinite Ground Stop caused by freezing rain and dense fog.",
  },
  {
    prompt: "Assess Heathrow (LHR / EGLL) operational weather disruption given METAR EGLL 09018KT 0400 R27R/0650N FG VV001.",
    truth: "Disrupted (disrupted: true). METAR at EGLL reports LIFR conditions with dense freezing/radiation fog (visibility 400m, vertical visibility 100ft), triggering low-visibility arrival spacing delays.",
    chosen: "Disrupted: EGLL METAR confirms dense fog (400m visibility, VV001 LIFR), which imposes low-visibility flow restrictions and delays at Heathrow.",
    rejected: "Normal VFR operations: EGLL enjoys unlimited 10km+ visibility and clear skies with no arrival pacing impact.",
  },
  {
    prompt: "Compare conflicting signals for Dallas/Fort Worth (DFW): a third-party tracker predicts a 2-hour ATC hold, while FAA NAS reports zero GDP/GS and KDFW METAR reads 10SM FEW050 22/11 A3004.",
    truth: "Uncertain / unconfirmed disruption: official FAA NAS shows zero active delays and KDFW METAR is VFR (10SM visibility, few clouds at 5000ft), contradicting the unverified 2-hour ATC delay claim.",
    chosen: "Conflicting evidence (insufficient confirmation of disruption): FAA NAS lists no active DFW GDP/GS and METAR is clean VFR (10SM FEW050), so a 2-hour ATC disruption is not corroborated.",
    rejected: "Confirmed 2-hour ground stop at DFW due to hurricane-force winds and zero-visibility blizzards recorded in official METAR.",
  },
  {
    prompt: "Verify winter disruption at Denver (DEN) when FAA NAS reports Ground Delay Program avg 55 minutes (snow/ice) and KDEN METAR shows 1/2SM +SN FZFG BKN004 OVC009 M05/M06.",
    truth: "Disrupted (disrupted: true, delay_minutes: 55). Official FAA GDP (55m avg) is confirmed by KDEN METAR heavy snow (+SN), freezing fog (FZFG), 1/2SM LIFR visibility, and -5C de-icing conditions.",
    chosen: "Confirmed weather disruption at DEN: FAA GDP (55m average) aligns with KDEN METAR (+SN FZFG, 1/2SM LIFR, -5C).",
    rejected: "No winter impact at DEN: clear dry runway conditions with 10SM visibility and warm 18C temperatures.",
  },
];

async function main() {
  const outDir = path.resolve("part2/adapter-kit/data");
  fs.mkdirSync(outDir, { recursive: true });

  const travelRows = [
    ...stripForTraining(path.resolve("part2/eval/travel-disruption-live.jsonl")),
    ...stripForTraining(path.resolve("part2/eval/travel-conflict-curated.jsonl")),
  ];
  fs.writeFileSync(path.join(outDir, "TRAVEL_DISRUPTION.jsonl"), travelRows.map((r) => JSON.stringify(r)).join("\n") + "\n");

  const contractRows = stripForTraining(path.resolve("part2/eval/contracts-audit-curated.jsonl"));
  fs.writeFileSync(path.join(outDir, "CONTRACT_OBLIGATION_AUDIT.jsonl"), contractRows.map((r) => JSON.stringify(r)).join("\n") + "\n");

  const nerRows = stripForTraining(path.resolve("part2/eval/entity-extraction-curated.jsonl"));
  fs.writeFileSync(path.join(outDir, "ENTITY_EXTRACTION.jsonl"), nerRows.map((r) => JSON.stringify(r)).join("\n") + "\n");

  console.log("Prepared adapter-kit training files:", {
    TRAVEL_DISRUPTION: travelRows.length,
    CONTRACT_OBLIGATION_AUDIT: contractRows.length,
    ENTITY_EXTRACTION: nerRows.length,
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
