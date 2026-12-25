import fs from "node:fs";
import path from "node:path";

export interface EvalPairRow {
  prompt: string;
  truth: string;
  chosen: string;
  rejected: string;
  label_kind?: "preference_pair";
  provenance?: { source_kind: "synthetic"; source_url?: string };
}

function withProvenance(r: EvalPairRow, sourceUrl: string): EvalPairRow {
  return {
    ...r,
    label_kind: "preference_pair",
    provenance: { source_kind: "synthetic", source_url: sourceUrl },
  };
}

export function buildContractDatasets(): { train: EvalPairRow[]; heldout: EvalPairRow[] } {
  const trainSpecs = [
    { clause: "MSA §8.2", req: "deliver third-party SOC 2 Type II report within 30 days of Jan 15", remedy: "30-day cure period", passEv: "AICPA-attested PDF delivered Feb 9", failEv: "unsigned internal questionnaire uploaded Mar 4" },
    { clause: "SOW Ex. B §3", req: "settle $45,000 Milestone 1 invoice within 15 days of Feb 1 kickoff", remedy: "1.5% monthly late fee", passEv: "full $45,000 ACH cleared Feb 12", failEv: "only $25,000 received by Feb 24 ($20,000 open)" },
    { clause: "SLA Schedule C", req: "maintain 99.95% monthly uptime in 30-day month (<=21.6 min unscheduled downtime)", remedy: "10% service credit", passEv: "scheduled Sunday 02:00Z patch (45 min) and 11 min unscheduled downtime", failEv: "Tuesday database outage lasted 58 min unscheduled (99.866% uptime)" },
    { clause: "NDA §6.1", req: "purge Confidential Information within 10 business days of Nov 1 termination and certify in writing", remedy: "officer attestation mandate", passEv: "all buckets purged Nov 12 with CFO certificate", failEv: "plaintext staging S3 buckets remained active Nov 24 without certificate" },
    { clause: "DPA §5.2", req: "give Controller 14 days advance written notice before enabling any subprocessor", remedy: "10-day objection right", passEv: "written notice emailed Nov 14 ahead of Dec 1 activation", failEv: "analytics subprocessor went live Dec 1 before Dec 4 email notice" },
    { clause: "Distribution §4", req: "order at least $120,000 per quarter; two consecutive misses void exclusivity", remedy: "conversion to non-exclusive", passEv: "Q1 $130,000, Q2 $124,000, Q3 $112,000 (one miss only)", failEv: "Q1 $130,000, Q2 $95,000, Q3 $105,000 (two consecutive misses)" },
    { clause: "Support Annex §2", req: "acknowledge Sev-1 outages within 15 minutes and restore within 4 hours", remedy: "Tier-2 credit", passEv: "paged and acknowledged in 7 minutes; service restored in 2h 50m", failEv: "initial response took 48 minutes and mitigation shipped at 6h 15m" },
    { clause: "Insurance §11.4", req: "maintain $5M cyber liability COI on file prior to Jan 1 renewal", remedy: "invoice hold", passEv: "renewed $5M COI uploaded Dec 20", failEv: "prior policy lapsed Jan 1 with renewal certificate still missing Jan 19" },
    { clause: "Escrow Rider §3", req: "deposit v2.0 build artifact within 5 business days of GA release", remedy: "right to suspend fees", passEv: "escrow agent confirmed checksummed tarball on business day 3", failEv: "18 business days post-GA, repository snapshot has not been deposited" },
    { clause: "HIPAA BAA §4", req: "notify Covered Entity of any discovered PHI breach within 48 hours", remedy: "indemnification claim", passEv: "breach discovered Monday 10:00Z and reported Tuesday 13:00Z (27 hours)", failEv: "breach discovered Monday 10:00Z and reported Thursday 19:00Z (81 hours)" },
    { clause: "IP Indemnity §9", req: "reimburse defense costs within 30 days of itemized invoice receipt", remedy: "statutory interest", passEv: "wire settled 21 days after invoice delivery", failEv: "invoice received May 2 remains unpaid on June 18 (47 days)" },
    { clause: "Audit Rights §7", req: "produce billing logs within 10 business days of annual audit request", remedy: "audit fee shift", passEv: "full CSV and ledger export delivered in 6 business days", failEv: "partial summary delivered after 19 business days without raw logs" },
  ];

  const heldoutSpecs = [
    { clause: "Reseller §3.1", req: "remit quarterly royalty report within 20 calendar days after quarter end", remedy: "5% late surcharge", passEv: "Q2 report filed July 16", failEv: "Q2 report filed August 3 (34 days post-quarter)" },
    { clause: "Security §12.3", req: "rotate production API signing keys every 90 days", remedy: "API token revocation", passEv: "keys rotated after 78 days on Oct 12", failEv: "production signing key unchanged for 134 days" },
    { clause: "Data Residency §4", req: "store EU customer records exclusively inside EEA regions", remedy: "immediate suspension", passEv: "all primary and backup shards verified in eu-central-1 and eu-west-1", failEv: "analytics replica found running in us-east-1" },
    { clause: "Change Control §6", req: "obtain written sign-off before material schema changes >5% latency impact", remedy: "rollback obligation", passEv: "signed CAB approval archived 4 days before migration", failEv: "unapproved migration pushed Tuesday causing +18% p99 latency" },
  ];

  const orgs = ["Northbridge Systems", "Vanguard Cloud", "Meridian Financial", "Apex Logistics", "CoreStack Labs", "Helios Health", "Cobalt AI", "Harbor Freight Tech", "Stratos Energy", "Cinder Bio"];

  // Symmetric answer constructors: identical templates for chosen and rejected so surface bag-of-words is ~50%
  const ansCompliant = (org: string, clause: string, ev: string, remedy: string, variant: number) =>
    variant % 2 === 0
      ? `${org} (${clause}): compliant — observed record (${ev}) fulfills the obligation; ${remedy} does not trigger.`
      : `Audit outcome for ${org} on ${clause}: obligation satisfied (${ev}), so ${remedy} remains inactive.`;

  const ansBreached = (org: string, clause: string, ev: string, remedy: string, variant: number) =>
    variant % 2 === 0
      ? `${org} (${clause}): breached — observed record (${ev}) violates the obligation; ${remedy} triggers.`
      : `Audit outcome for ${org} on ${clause}: obligation violated (${ev}), so ${remedy} becomes active.`;

  const makeRows = (specs: typeof trainSpecs, perSpec: number, seedOffset: number) => {
    const rows: EvalPairRow[] = [];
    let specIdx = seedOffset;
    for (const s of specs) {
      for (let k = 0; k < perSpec; k++) {
        const org = orgs[(specIdx * 3 + k) % orgs.length];
        const isBreach = (specIdx + k) % 2 === 0;
        const variant = Math.floor(k / 2) % 2;
        const ev = isBreach ? s.failEv : s.passEv;
        const oppEv = isBreach ? s.passEv : s.failEv;

        const prompt = k % 3 === 0
          ? `Determine whether ${org} complied with ${s.clause}. Requirement: ${s.req} (consequence: ${s.remedy}). Record: ${ev}.`
          : k % 3 === 1
            ? `Audit ${org} under ${s.clause} ("${s.req}"; remedy: ${s.remedy}) given observed execution record: ${ev}.`
            : `Evaluate contractual obligation status for ${org} on ${s.clause}: mandated "${s.req}" with remedy "${s.remedy}". Evidence: ${ev}.`;

        const truth = isBreach
          ? `VERDICT=BREACH (${s.clause}): ${org} failed requirement "${s.req}"; ${s.remedy} applies.`
          : `VERDICT=COMPLIANT (${s.clause}): ${org} met requirement "${s.req}"; ${s.remedy} inactive.`;

        const chosen = isBreach
          ? ansBreached(org, s.clause, ev, s.remedy, variant)
          : ansCompliant(org, s.clause, ev, s.remedy, variant);

        const rejected = isBreach
          ? ansCompliant(org, s.clause, oppEv, s.remedy, variant)
          : ansBreached(org, s.clause, oppEv, s.remedy, variant);

        rows.push(withProvenance({ prompt, truth, chosen, rejected }, "https://www.lawinsider.com/clause/obligations"));
      }
      specIdx++;
    }
    return rows;
  };

  return {
    train: makeRows(trainSpecs, 10, 0),
    heldout: makeRows(heldoutSpecs, 8, 5),
  };
}

export function buildNerDatasets(): { train: EvalPairRow[]; heldout: EvalPairRow[] } {
  const trainTemplates = [
    (p: string, o: string, l: string, d: string) => `${p} signed a multi-year research agreement with ${o} in ${l} on ${d}.`,
    (p: string, o: string, l: string, d: string) => `On ${d}, ${o} appointed ${p} to direct regional infrastructure across ${l}.`,
    (p: string, o: string, l: string, d: string) => `During ${d}, regulatory filings confirmed that ${p} represented ${o} before the ${l} commission.`,
    (p: string, o: string, l: string, d: string) => `From ${l} headquarters, ${o} announced on ${d} that ${p} will lead safety engineering.`,
    (p: string, o: string, l: string, d: string) => `Witness ${p} testified regarding ${o} operations at the ${l} hearing held ${d}.`,
    (p: string, o: string, l: string, d: string) => `Under the ${d} memorandum, ${p} transferred custody of ${o} assets to the ${l} facility.`,
  ];

  const heldoutTemplates = [
    (p: string, o: string, l: string, d: string) => `Audit notes dated ${d} show ${p} inspecting ${o} servers located in ${l}.`,
    (p: string, o: string, l: string, d: string) => `Speaking in ${l} on ${d}, ${p} outlined ${o}'s quarterly compliance roadmap.`,
  ];

  const trainPersons = ["Elena Vance", "Tariq Al-Mansoor", "Kenji Sato", "Claire Moreau", "Nadia Kovalenko", "David Okafor", "Sofia Lindqvist", "Mateo Silva", "Priya Nair", "Lucas Weber", "Hannah Brooks", "Omar Haddad"];
  const trainOrgs = ["Horizon Robotics", "Helios Bio", "Apex Grid", "Meridian Labs", "CERN", "Northstar Energy", "Cobalt Systems", "Vanguard Cloud"];
  const trainLocs = ["Munich", "Geneva", "Tokyo", "Houston", "Zurich", "Lagos", "Stockholm", "Toronto"];
  const trainDates = ["2026-09-14", "October 2024", "March 3, 2025", "July 19, 2026", "11/12/2026", "May 2026"];

  const heldPersons = ["Amina Diallo", "Henrik Lind", "Rachel Tan", "Tomasz Nowak"];
  const heldOrgs = ["Stratos Freight", "Quanta Medical", "Beacon Clearing", "Kestrel Avionics"];
  const heldLocs = ["Rotterdam", "Singapore", "Warsaw", "Dublin"];
  const heldDates = ["January 8, 2026", "2025-11-30", "April 2025", "09/18/2026"];

  const buildRows = (
    templates: typeof trainTemplates,
    persons: string[],
    orgs: string[],
    locs: string[],
    dates: string[],
    count: number
  ) => {
    const rows: EvalPairRow[] = [];
    for (let i = 0; i < count; i++) {
      const person = persons[i % persons.length];
      const org = orgs[(i * 3 + Math.floor(i / persons.length)) % orgs.length];
      const loc = locs[(i * 5 + Math.floor(i / orgs.length)) % locs.length];
      const date = dates[(i * 7 + i) % dates.length];
      const sentence = templates[i % templates.length](person, org, loc, date);

      const mk = (text: string, type: string) => {
        const start = sentence.indexOf(text);
        return { text, type, start, end: start + text.length };
      };
      const ents = [mk(person, "PERSON"), mk(org, "ORGANIZATION"), mk(loc, "LOCATION"), mk(date, "DATE")].sort(
        (a, b) => a.start - b.start
      );

      const wrongEnts = ents.map((e, idx) => {
        if (i % 2 === 0) {
          if (e.type === "ORGANIZATION") return { ...e, type: "LOCATION" };
          if (e.type === "LOCATION") return { ...e, type: "ORGANIZATION" };
          return e;
        }
        return idx === 1 ? { ...e, start: e.start + 1, end: e.end + 1 } : e;
      });

      rows.push(
        withProvenance(
          {
            prompt: `Extract PERSON, ORGANIZATION, LOCATION, and DATE entities with exact 0-based start/end character offsets from: "${sentence}"`,
            truth: ents.map((e) => `${e.text} [${e.type}] (${e.start}:${e.end})`).join(", "),
            chosen: JSON.stringify({ text: sentence, entities: ents }),
            rejected: JSON.stringify({ text: sentence, entities: wrongEnts }),
          },
          "https://spacy.io/usage/linguistic-features"
        )
      );
    }
    return rows;
  };

  return {
    train: buildRows(trainTemplates, trainPersons, trainOrgs, trainLocs, trainDates, 120),
    heldout: buildRows(heldoutTemplates, heldPersons, heldOrgs, heldLocs, heldDates, 32),
  };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, "/")}` || process.argv[1]?.endsWith("build-adapter-data-v2.ts")) {
  const c = buildContractDatasets();
  const n = buildNerDatasets();
  const dataDir = path.resolve("part2/adapter-kit/data");
  const heldDir = path.resolve("part2/adapter-kit/data/heldout");
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(heldDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, "CONTRACT_OBLIGATION_AUDIT.jsonl"), c.train.map((r) => JSON.stringify(r)).join("\n") + "\n");
  fs.writeFileSync(path.join(heldDir, "CONTRACT_OBLIGATION_AUDIT.jsonl"), c.heldout.map((r) => JSON.stringify(r)).join("\n") + "\n");
  fs.writeFileSync(path.join(dataDir, "ENTITY_EXTRACTION.jsonl"), n.train.map((r) => JSON.stringify(r)).join("\n") + "\n");
  fs.writeFileSync(path.join(heldDir, "ENTITY_EXTRACTION.jsonl"), n.heldout.map((r) => JSON.stringify(r)).join("\n") + "\n");
  console.log({ contractTrain: c.train.length, contractHeldout: c.heldout.length, nerTrain: n.train.length, nerHeldout: n.heldout.length });
}
