import fs from "node:fs";
import path from "node:path";
import { submitEvalFile } from "./evalpool.ts";

function makeRow(prompt: string, truth: string, chosen: string, rejected: string, sourceUrl?: string) {
  return JSON.stringify({
    prompt,
    truth,
    chosen,
    rejected,
    label_kind: "preference_pair",
    provenance: sourceUrl ? { source_kind: "synthetic", source_url: sourceUrl } : { source_kind: "synthetic" },
  });
}

async function writeAndUpload(intent: string, fileName: string, rows: string[], dryRun: boolean) {
  if (rows.length === 0) return;
  const fp = path.resolve("part2/eval", fileName);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, rows.join("\n") + "\n", "utf8");
  try {
    await submitEvalFile(intent, fp, dryRun);
  } catch (e: any) {
    console.error(`[err] ${intent}:`, e?.message || e);
  }
}

async function uploadTruthSource(intent: string, slug: string, yamlText: string, dryRun: boolean) {
  const fp = path.resolve("part2/eval", `ts-${slug}-${intent.toLowerCase()}.jsonl`);
  fs.writeFileSync(fp, JSON.stringify({ label_kind: "truth_source", source: yamlText }) + "\n", "utf8");
  try {
    await submitEvalFile(intent, fp, dryRun);
  } catch (e: any) {
    console.error(`[ts-err] ${intent}:`, e?.message || e);
  }
}

async function genCryptoAndFxAndTemp(dryRun: boolean) {
  const coins: Array<[string, string, string]> = [
    ["bitcoin", "BTC", "What is Bitcoin (BTC) trading at in USD on spot feeds right now?"],
    ["ethereum", "ETH", "Quote the current live USD price for Ethereum (ETH)."],
    ["solana", "SOL", "Check the current DefiLlama market price of Solana (SOL) in USD."],
    ["binancecoin", "BNB", "Look up the live US dollar valuation of BNB today."],
    ["chainlink", "LINK", "What is the current Chainlink (LINK) USD spot quote?"],
    ["arbitrum", "ARB", "Report the live USD market price for Arbitrum (ARB)."],
    ["uniswap", "UNI", "Fetch the current spot USD price of Uniswap (UNI)."],
    ["aave", "AAVE", "Check what Aave (AAVE) is trading at in US dollars right now."],
  ];
  const llamaKeys = coins.map(([id]) => `coingecko:${id}`).join(",");
  const llamaUrl = `https://coins.llama.fi/prices/current/${llamaKeys}`;
  const cryptoRows: string[] = [];
  try {
    const d = await fetch(llamaUrl, { signal: AbortSignal.timeout(5500) }).then((r) => r.json());
    for (let idx = 0; idx < coins.length; idx++) {
      const [id, sym, prompt] = coins[idx];
      const c = d?.coins?.[`coingecko:${id}`];
      if (!c || typeof c.price !== "number") continue;
      const p = Number(c.price.toFixed(4));
      const wrongP = Number((p * (idx % 2 === 0 ? 0.915 : 1.088)).toFixed(4));
      cryptoRows.push(
        makeRow(
          prompt,
          `DefiLlama prices ${sym} (coingecko:${id}) at $${p} USD (confidence ${c.confidence}, ts ${c.timestamp}).`,
          JSON.stringify({ symbol: sym, price_usd: p, confidence: c.confidence }),
          JSON.stringify({ symbol: sym, price_usd: wrongP, confidence: c.confidence }),
          llamaUrl
        )
      );
    }
  } catch {}
  await writeAndUpload("CRYPTO_PRICE_USD", "crypto-defillama-live.jsonl", cryptoRows, dryRun);

  const fxPairs: Array<[string, string, number, string]> = [
    ["USD", "EUR", 250, "Convert 250 USD to EUR using the live ECB/open reference rate."],
    ["USD", "CAD", 1000, "How many Canadian dollars (CAD) equal 1,000 USD at current spot FX?"],
    ["USD", "SEK", 500, "Calculate 500 USD converted into Swedish kronor (SEK) at today's rate."],
    ["EUR", "GBP", 800, "Convert 800 EUR to British pounds (GBP) using latest market FX rates."],
    ["GBP", "USD", 400, "What is 400 GBP worth in US dollars (USD) right now?"],
    ["USD", "JPY", 150, "Translate 150 USD into Japanese yen (JPY) at today's spot exchange rate."],
    ["USD", "CHF", 600, "Convert 600 US dollars into Swiss francs (CHF) at live FX pricing."],
    ["EUR", "USD", 300, "What is the USD equivalent of 300 EUR today?"],
  ];
  const convRows: string[] = [];
  const eurRows: string[] = [];
  const cadRows: string[] = [];
  const sekRows: string[] = [];

  for (let idx = 0; idx < fxPairs.length; idx++) {
    const [from, to, amt, prompt] = fxPairs[idx];
    try {
      const url = `https://open.er-api.com/v6/latest/${from}`;
      const d = await fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) => r.json());
      const rate = d?.rates?.[to];
      if (typeof rate !== "number") continue;
      const out = Number((amt * rate).toFixed(4));
      const badFactor = idx % 2 === 0 ? 1.062 : 0.941;
      const badRate = Number((rate * badFactor).toFixed(6));
      const badOut = Number((amt * badRate).toFixed(4));
      convRows.push(
        makeRow(
          prompt,
          `At rate ${rate} (${from}/${to}), ${amt} ${from} converts to ${out} ${to}.`,
          JSON.stringify({ from_currency: from, to_currency: to, amount: amt, rate, converted_amount: out }),
          JSON.stringify({ from_currency: from, to_currency: to, amount: amt, rate: badRate, converted_amount: badOut }),
          url
        )
      );
      if (from === "USD" && to === "EUR") {
        eurRows.push(
          makeRow(
            `What is the live USD to EUR spot exchange rate right now?`,
            `Live market reference rate: 1 USD = ${rate} EUR.`,
            JSON.stringify({ base: "USD", currency: "EUR", rate }),
            JSON.stringify({ base: "USD", currency: "EUR", rate: Number((rate * 1.058).toFixed(6)) }),
            url
          )
        );
      }
      if (from === "USD" && to === "CAD") {
        cadRows.push(
          makeRow(
            `Quote the current USD/CAD exchange rate.`,
            `Live market reference rate: 1 USD = ${rate} CAD.`,
            JSON.stringify({ base: "USD", currency: "CAD", rate }),
            JSON.stringify({ base: "USD", currency: "CAD", rate: Number((rate * 0.942).toFixed(6)) }),
            url
          )
        );
      }
      if (from === "USD" && to === "SEK") {
        sekRows.push(
          makeRow(
            `Fetch the current USD to SEK exchange rate today.`,
            `Live market reference rate: 1 USD = ${rate} SEK.`,
            JSON.stringify({ base: "USD", currency: "SEK", rate }),
            JSON.stringify({ base: "USD", currency: "SEK", rate: Number((rate * 1.064).toFixed(6)) }),
            url
          )
        );
      }
    } catch {}
  }
  await writeAndUpload("CURRENCY_EXCHANGE_CONVERT", "fx-convert-live.jsonl", convRows, dryRun);
  await writeAndUpload("FX_NOW_EUR", "fx-eur-live.jsonl", eurRows, dryRun);
  await writeAndUpload("FX_NOW_CAD", "fx-cad-live.jsonl", cadRows, dryRun);
  await writeAndUpload("FX_NOW_SEK", "fx-sek-live.jsonl", sekRows, dryRun);

  const cities: Array<[string, number, number]> = [
    ["London, UK", 51.5074, -0.1278],
    ["New York, USA", 40.7128, -74.006],
    ["Tokyo, Japan", 35.6762, 139.6503],
    ["Paris, France", 48.8566, 2.3522],
    ["Stockholm, Sweden", 59.3293, 18.0686],
    ["Sydney, Australia", -33.8688, 151.2093],
    ["Dubai, UAE", 25.2048, 55.2708],
    ["Toronto, Canada", 43.6532, -79.3832],
  ];
  const tempRows: string[] = [];
  for (let i = 0; i < cities.length; i++) {
    const [city, lat, lon] = cities[i];
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m`;
      const j = await fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) => r.json());
      const t = j?.current?.temperature_2m;
      if (typeof t !== "number") continue;
      const badT = Number((t + (i % 2 === 0 ? 4.3 : -4.7)).toFixed(1));
      const prompt = i % 2 === 0
        ? `What is the current observed air temperature in ${city} in degrees Celsius?`
        : `Check the live Celsius temperature reading right now in ${city}.`;
      tempRows.push(
        makeRow(
          prompt,
          `Current temperature at ${city} (${j.current.time}) is ${t} C.`,
          JSON.stringify({ location: city, temperature_c: t, unit: "Celsius", observed_at: j.current.time }),
          JSON.stringify({ location: city, temperature_c: badT, unit: "Celsius", observed_at: j.current.time }),
          url
        )
      );
    } catch {}
  }
  await writeAndUpload("WEATHER_CHECK_TEMPERATURE", "temp-openmeteo-live.jsonl", tempRows, dryRun);
}

async function genContractsAndNer(dryRun: boolean) {
  const contractCases: Array<[string, string, string, string]> = [
    [
      `Audit obligations and compliance in this MSA clause: "Vendor shall deliver SOC 2 Type II audit attestation within 30 calendar days of each anniversary of January 15, 2026 and encrypt all Customer PII at rest using AES-256." Vendor submitted only a self-assessment questionnaire on March 10, 2026 without AES-256 attestation.`,
      "Vendor has two binding obligations: (1) deliver a third-party SOC 2 Type II report within 30 days after Jan 15, 2026 (due Feb 14, 2026 — OVERDUE/BREACHED by a self-assessment submitted March 10); (2) encrypt Customer PII at rest with AES-256 (unverified).",
      "Obligations identified: 1) Deliver independent SOC 2 Type II audit attestation by February 14, 2026 (non-compliant: Vendor submitted only an internal self-assessment late on March 10, 2026). 2) Enforce AES-256 encryption at rest for Customer PII (compliance unconfirmed).",
      "Compliant: Vendor fulfilled its security obligation on March 10, 2026 because internal self-assessments satisfy SOC 2 Type II requirements under standard SaaS terms.",
    ],
    [
      `Extract payment milestones and flag defaults from this software SOW: "Client shall pay Milestone 1 ($45,000) within 15 days of signed Kickoff on Feb 1, 2026, and Milestone 2 ($55,000) upon User Acceptance Sign-Off. Late balances accrue 1.5% monthly interest." As of Feb 25, 2026, $25,000 of Milestone 1 remains unpaid after Feb 1 kickoff.`,
      "Milestone 1 ($45,000) came due Feb 16, 2026 (15 days after Feb 1 kickoff). As of Feb 25, $25,000 is 9 days overdue and accruing 1.5% monthly late interest. Milestone 2 ($55,000) is contingent on future User Acceptance Sign-Off.",
      "Payment audit: Milestone 1 ($45,000 total) matured Feb 16, 2026 — currently IN DEFAULT with $25,000 unpaid and subject to 1.5%/month interest. Milestone 2 ($55,000) has not yet triggered pending UAT sign-off.",
      "No overdue payments exist: partial payment of $20,000 resets the Milestone 1 net-15 clock until User Acceptance Sign-Off completes.",
    ],
    [
      `Review SLA uptime commitment: "Provider guarantees 99.95% monthly uptime excluding scheduled Sunday 02:00-04:00 UTC maintenance. Each 0.1% below target earns a 10% invoice credit capped at 30%." In April (43,200 minutes), an unscheduled Tuesday outage lasted 65 minutes (99.8495% actual uptime).`,
      "Target allows ~21.6 minutes of unscheduled downtime in a 43,200-minute month. Actual unscheduled downtime was 65 minutes (99.85% uptime), breaching 99.95% by ~0.1005%, triggering a 10% monthly invoice credit (under the 30% cap).",
      "SLA breach confirmed: 65 unscheduled Tuesday outage minutes yielded ~99.85% monthly availability vs. 99.95% SLA (~0.10% shortfall, outside scheduled maintenance), entitling Client to a 10% fee credit.",
      "SLA met: Sunday maintenance windows exempt up to 120 minutes per incident regardless of day of week, so zero service credit is owed.",
    ],
    [
      `Audit NDA destruction duties: "Upon written termination notice, Receiving Party shall permanently delete all Confidential Information within 10 business days and certify destruction in writing signed by an officer; archival backups encrypted in immutable storage may persist up to 90 days." Termination notice arrived Nov 2, 2026; by Nov 25, 2026 no officer certificate was sent and plaintext staging buckets remain active.`,
      "Past due breach: the 10-business-day deadline from Nov 2 expired around Nov 16, 2026. Leaving unencrypted plaintext staging buckets active violates the carve-out (which covers only encrypted archival backups <=90 days), and missing the officer certification breaches the clause.",
      "Two breaches by Nov 25, 2026: (1) officer-signed written destruction certification is past the 10-business-day deadline (~Nov 16); (2) active plaintext staging buckets are NOT covered by the encrypted archival backup exception.",
      "No breach occurred because receiving party has a universal 90-day grace period before deleting plaintext staging copies or signing any destruction letter.",
    ],
    [
      `Identify subprocessor obligations in this DPA: "Processor shall provide Controller 14 days prior written notice before onboarding any new Subprocessor; Controller may object on reasonable data-protection grounds within 10 days." Processor enabled analytics subprocessor AcmeMetrics in production on Dec 1 and emailed notice on Dec 5.`,
      "Direct procedural breach: notice required 14 days BEFORE onboarding AcmeMetrics. Enabling production access on Dec 1 and giving notice retroactively on Dec 5 violated both the 14-day advance notice mandate and Controller's 10-day objection right.",
      "DPA violation: onboarding AcmeMetrics on Dec 1 before issuing notice on Dec 5 breached the 14-day prior written notice obligation and deprived Controller of the pre-activation 10-day objection window.",
      "Compliant provided AcmeMetrics deletes PII within 30 days, because retrospective email notice cures timing under commercial DPAs.",
    ],
    [
      `Evaluate exclusivity and minimum purchase obligations: "Distributor commits to purchase at least $120,000 per calendar quarter; failure in two consecutive quarters converts exclusive territory rights to non-exclusive." Distributor bought $130,000 in Q1, $95,000 in Q2, and $105,000 in Q3.`,
      "Distributor missed the $120,000 quarterly minimum in two consecutive quarters (Q2 at $95k and Q3 at $105k), triggering automatic conversion of territory rights from exclusive to non-exclusive.",
      "Conversion triggered: Q2 ($95,000) and Q3 ($105,000) represent two consecutive quarters below the $120,000 commitment, voiding exclusivity.",
      "Exclusivity remains intact because cumulative three-quarter purchases ($330,000) exceed $120,000 per quarter on an annualized Q1-Q3 average.",
    ],
  ];
  await writeAndUpload(
    "CONTRACT_OBLIGATION_AUDIT_GENERAL",
    "contracts-audit-curated.jsonl",
    contractCases.map(([p, t, c, r]) => makeRow(p, t, c, r, "https://www.lawinsider.com/clause/obligations")),
    dryRun
  );

  const nerCases: Array<[string, any]> = [
    [
      "Extract all named persons, organizations, locations, and dates with exact character offsets from: \"Elena Vance met with Horizon Robotics in Munich on 2026-09-14.\"",
      {
        text: "Elena Vance met with Horizon Robotics in Munich on 2026-09-14.",
        entities: [
          { text: "Elena Vance", type: "PERSON", start: 0, end: 11 },
          { text: "Horizon Robotics", type: "ORGANIZATION", start: 21, end: 37 },
          { text: "Munich", type: "LOCATION", start: 41, end: 47 },
          { text: "2026-09-14", type: "DATE", start: 51, end: 61 },
        ],
      },
    ],
    [
      "Return named entities with 0-based start/end character offsets for: \"Dr. Tariq Al-Mansoor works at CERN near Geneva since October 2024.\"",
      {
        text: "Dr. Tariq Al-Mansoor works at CERN near Geneva since October 2024.",
        entities: [
          { text: "Tariq Al-Mansoor", type: "PERSON", start: 4, end: 20 },
          { text: "CERN", type: "ORGANIZATION", start: 30, end: 34 },
          { text: "Geneva", type: "LOCATION", start: 40, end: 46 },
          { text: "October 2024", type: "DATE", start: 53, end: 65 },
        ],
      },
    ],
    [
      "Identify people, organizations, locations, and dates with character spans: \"Kenji Sato presented Meridian Labs' findings in Tokyo on March 3, 2025.\"",
      {
        text: "Kenji Sato presented Meridian Labs' findings in Tokyo on March 3, 2025.",
        entities: [
          { text: "Kenji Sato", type: "PERSON", start: 0, end: 10 },
          { text: "Meridian Labs", type: "ORGANIZATION", start: 21, end: 34 },
          { text: "Tokyo", type: "LOCATION", start: 48, end: 53 },
          { text: "March 3, 2025", type: "DATE", start: 57, end: 70 },
        ],
      },
    ],
    [
      "Extract structured NER spans (start/end indices) from: \"Claire Moreau joined Northstar Energy in Houston during Q4 2025.\"",
      {
        text: "Claire Moreau joined Northstar Energy in Houston during Q4 2025.",
        entities: [
          { text: "Claire Moreau", type: "PERSON", start: 0, end: 13 },
          { text: "Northstar Energy", type: "ORGANIZATION", start: 21, end: 37 },
          { text: "Houston", type: "LOCATION", start: 41, end: 48 },
          { text: "Q4 2025", type: "DATE", start: 56, end: 63 },
        ],
      },
    ],
    [
      "Compute named entity annotations and character offsets for: \"Nadia Kovalenko signed the Zurich accord for Helios Bio on July 19, 2026.\"",
      {
        text: "Nadia Kovalenko signed the Zurich accord for Helios Bio on July 19, 2026.",
        entities: [
          { text: "Nadia Kovalenko", type: "PERSON", start: 0, end: 15 },
          { text: "Zurich", type: "LOCATION", start: 27, end: 33 },
          { text: "Helios Bio", type: "ORGANIZATION", start: 45, end: 55 },
          { text: "July 19, 2026", type: "DATE", start: 59, end: 72 },
        ],
      },
    ],
    [
      "Annotate all PERSON, ORGANIZATION, LOCATION, and DATE mentions with character offsets: \"David Okafor audited Apex Grid at Lagos headquarters on 11/12/2026.\"",
      {
        text: "David Okafor audited Apex Grid at Lagos headquarters on 11/12/2026.",
        entities: [
          { text: "David Okafor", type: "PERSON", start: 0, end: 12 },
          { text: "Apex Grid", type: "ORGANIZATION", start: 21, end: 30 },
          { text: "Lagos", type: "LOCATION", start: 34, end: 39 },
          { text: "11/12/2026", type: "DATE", start: 56, end: 66 },
        ],
      },
    ],
  ];
  await writeAndUpload(
    "ENTITY_EXTRACTION_GENERAL",
    "entity-extraction-curated.jsonl",
    nerCases.map(([prompt, obj]) => {
      const truth = `Extracted entities with exact 0-based UTF-16 character spans: ${obj.entities.map((e: any) => `${e.text} [${e.type}] (${e.start}:${e.end})`).join(", ")}.`;
      const wrong = obj.entities.map((e: any, idx: number) => idx === 0
        ? { ...e, start: e.start + 1, end: e.end + 1 }
        : idx === 1
          ? { ...e, type: e.type === "ORGANIZATION" ? "LOCATION" : "ORGANIZATION" }
          : e);
      return makeRow(prompt, truth, JSON.stringify(obj), JSON.stringify({ text: obj.text, entities: wrong }), "https://spacy.io/usage/linguistic-features");
    }),
    dryRun
  );
}

async function genExtraTruthSources(dryRun: boolean) {
  const omForecast = `version: "1"
kind: miner
slug: truth-openmeteo-forecast
name: Open-Meteo Global Weather Forecast
description: Public zero-key global weather forecast API from Open-Meteo.
base_url: https://api.open-meteo.com
auth:
  type: none
endpoints:
  - path: /v1/forecast
    external_path: /v1/forecast?current=temperature_2m,wind_speed_10m,weather_code&daily=temperature_2m_max,precipitation_sum
    method: GET
    description: Current and 7-day forecast weather parameters by coordinates.
    intents:
      - WEATHER_FORECAST_GENERAL
      - STORM_ALERT_GENERAL
    params:
      query:
        required:
          - name: latitude
            type: number
            intents: ["*"]
          - name: longitude
            type: number
            intents: ["*"]
semantics:
  supported_intents:
    - WEATHER_FORECAST_GENERAL
    - STORM_ALERT_GENERAL
`;
  const worldBank = `version: "1"
kind: miner
slug: truth-worldbank-v2
name: World Bank Open Data Indicators v2
description: Official international macroeconomic release API (no API key required).
base_url: https://api.worldbank.org
auth:
  type: none
endpoints:
  - path: /v2/country/USA/indicator/FP.CPI.TOTL.ZG
    external_path: /v2/country/USA/indicator/FP.CPI.TOTL.ZG?format=json&per_page=5
    method: GET
    description: Official World Bank annual CPI inflation series.
    intents:
      - MACRO_ECONOMIC_INDICATOR_GENERAL
    params: {}
semantics:
  supported_intents:
    - MACRO_ECONOMIC_INDICATOR_GENERAL
`;
  const gleif = `version: "1"
kind: miner
slug: truth-gleif-lei
name: GLEIF Global Legal Entity Identifier Registry
description: Zero-key official global corporate entity status and LEI registry API.
base_url: https://api.gleif.org
auth:
  type: none
endpoints:
  - path: /api/v1/lei-records
    external_path: /api/v1/lei-records?page[size]=1
    method: GET
    description: Queries GLEIF corporate registry records by legalName.
    intents:
      - CORPORATE_REGISTRY_LOOKUP_GENERAL
    params: {}
semantics:
  supported_intents:
    - CORPORATE_REGISTRY_LOOKUP_GENERAL
`;
  const ctrials = `version: "1"
kind: miner
slug: truth-clinicaltrials-v2
name: NIH ClinicalTrials.gov Registry API v2
description: Official zero-key clinical trials API from US NLM/NIH.
base_url: https://clinicaltrials.gov
auth:
  type: none
endpoints:
  - path: /api/v2/studies
    external_path: /api/v2/studies?pageSize=3
    method: GET
    description: Searches registered clinical studies on ClinicalTrials.gov.
    intents:
      - RESEARCH_QUERY_GENERAL
    params:
      query:
        required:
          - name: query.term
            type: string
            intents: ["*"]
semantics:
  supported_intents:
    - RESEARCH_QUERY_GENERAL
`;
  await uploadTruthSource("WEATHER_FORECAST_GENERAL", "om-forecast", omForecast, dryRun);
  await uploadTruthSource("STORM_ALERT_GENERAL", "om-storm", omForecast, dryRun);
  await uploadTruthSource("MACRO_ECONOMIC_INDICATOR_GENERAL", "worldbank", worldBank, dryRun);
  await uploadTruthSource("CORPORATE_REGISTRY_LOOKUP_GENERAL", "gleif", gleif, dryRun);
  await uploadTruthSource("RESEARCH_QUERY_GENERAL", "clinicaltrials", ctrials, dryRun);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  await genCryptoAndFxAndTemp(dryRun);
  await genContractsAndNer(dryRun);
  await genExtraTruthSources(dryRun);
  console.log("\nSCALE EVAL BATCH 3 COMPLETE.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
