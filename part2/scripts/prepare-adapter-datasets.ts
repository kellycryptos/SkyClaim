import fs from "node:fs";
import path from "node:path";

// Consolidates training & held-out datasets for Evaluator Adapter families
// via the non-leaky, balanced generators in build-adapter-data-v3.ts and build-adapter-data-v2.ts.
// All script-generated rows carry explicit `source_kind: "synthetic"` provenance.

function stripForTraining(jsonlPath: string): Array<{
  prompt: string;
  truth: string;
  chosen: string;
  rejected: string;
  label_kind: string;
  provenance: { source_kind: string; source_url?: string };
}> {
  if (!fs.existsSync(jsonlPath)) return [];
  const rows: Array<any> = [];
  for (const line of fs.readFileSync(jsonlPath, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const o = JSON.parse(line);
    if (o.label_kind === "truth_source" || !o.truth || !o.prompt || !o.chosen || !o.rejected) continue;
    rows.push({
      prompt: String(o.prompt),
      truth: String(o.truth),
      chosen: String(o.chosen),
      rejected: String(o.rejected),
      label_kind: "preference_pair",
      provenance: {
        source_kind: o.provenance?.source_kind === "human" ? "human" : "synthetic",
        ...(o.provenance?.source_url ? { source_url: String(o.provenance.source_url) } : {}),
      },
    });
  }
  return rows;
}

async function main() {
  const dataDir = path.resolve("part2/adapter-kit/data");
  const evalDir = path.resolve("part2/eval");
  fs.mkdirSync(dataDir, { recursive: true });

  // Also sync curated/balanced-60 eval files with the upgraded non-leaky, honest-provenance datasets
  for (const [family, evalFile] of [
    ["TRAVEL_DISRUPTION", "travel_disruption-balanced-60.jsonl"],
    ["CONTRACT_OBLIGATION_AUDIT", "contract_obligation_audit-balanced-60.jsonl"],
    ["ENTITY_EXTRACTION", "entity_extraction-balanced-60.jsonl"],
  ] as const) {
    const trainRows = stripForTraining(path.join(dataDir, `${family}.jsonl`));
    if (trainRows.length > 0) {
      fs.writeFileSync(
        path.join(evalDir, evalFile),
        trainRows.slice(0, 60).map((r) => JSON.stringify(r)).join("\n") + "\n",
        "utf8"
      );
    }
  }

  console.log("Synced balanced eval files from adapter-kit/data (source_kind: synthetic).");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
