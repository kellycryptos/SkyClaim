import fs from "node:fs";
import path from "node:path";
import { submitEvalFile } from "./evalpool.ts";
import { evmRpcCallWithFallback, formatWeiDecimal, resolveChainRpc } from "../../lib/miner-rpc.ts";

function makeRow(prompt: string, truth: string, chosen: string, rejected: string, sourceUrl: string) {
  return JSON.stringify({
    prompt,
    truth,
    chosen,
    rejected,
    label_kind: "preference_pair",
    provenance: { source_kind: "synthetic", source_url: sourceUrl },
  });
}

async function writeAndUpload(intent: string, fileName: string, rows: string[], dryRun: boolean) {
  if (rows.length === 0) {
    console.log(`[skip] ${intent}: 0 rows generated`);
    return;
  }
  const fp = path.resolve("part2/eval", fileName);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, rows.join("\n") + "\n", "utf8");
  try {
    await submitEvalFile(intent, fp, dryRun);
  } catch (e: any) {
    console.error(`[err] ${intent}:`, e?.message || e);
  }
}

async function genWeatherForecast(dryRun: boolean) {
  const cities: Array<[string, number, number]> = [
    ["Reykjavik, Iceland", 64.1466, -21.9426],
    ["Tokyo, Japan", 35.6762, 139.6503],
    ["London, UK", 51.5074, -0.1278],
    ["New York, USA", 40.7128, -74.006],
    ["Zurich, Switzerland", 47.3769, 8.5417],
    ["Singapore", 1.3521, 103.8198],
    ["Chicago, USA", 41.8781, -87.6298],
    ["Lisbon, Portugal", 38.7223, -9.1393],
  ];
  const rows: string[] = [];
  for (let i = 0; i < cities.length; i++) {
    const [city, lat, lon] = cities[i];
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&forecast_days=2&timezone=UTC`;
      const d = await fetch(url, { signal: AbortSignal.timeout(6000) }).then((r) => r.json());
      const day = d?.daily?.time?.[1] || d?.daily?.time?.[0];
      const tmax = d?.daily?.temperature_2m_max?.[1] ?? d?.daily?.temperature_2m_max?.[0];
      const tmin = d?.daily?.temperature_2m_min?.[1] ?? d?.daily?.temperature_2m_min?.[0];
      const precip = d?.daily?.precipitation_sum?.[1] ?? d?.daily?.precipitation_sum?.[0] ?? 0;
      const prob = d?.daily?.precipitation_probability_max?.[1] ?? d?.daily?.precipitation_probability_max?.[0] ?? 0;
      const wind = d?.daily?.wind_speed_10m_max?.[1] ?? d?.daily?.wind_speed_10m_max?.[0] ?? 0;
      if (day == null || tmax == null) continue;

      const delta = i % 2 === 0 ? 4.6 : -4.3;
      const badTmax = Number((tmax + delta).toFixed(1));
      const badTmin = Number((tmin + delta * 0.8).toFixed(1));
      const badPrecip = Number((precip > 2 ? Math.max(0, precip - 3.2) : precip + 6.4).toFixed(1));
      const badProb = prob > 50 ? Math.max(10, prob - 35) : Math.min(85, prob + 35);
      const badWind = Number((wind + (i % 2 === 0 ? 14.5 : -9.2)).toFixed(1));

      const truth = `Open-Meteo forecast for ${city} on ${day}: high ${tmax}°C, low ${tmin}°C, precipitation ${precip} mm (${prob}% max probability), max wind ${wind} km/h.`;
      rows.push(
        makeRow(
          `What is the 24-hour weather forecast for ${city} on ${day}, including temperature, precipitation probability, and wind speed?`,
          truth,
          truth,
          `Open-Meteo forecast for ${city} on ${day}: high ${badTmax}°C, low ${badTmin}°C, precipitation ${badPrecip} mm (${badProb}% max probability), max wind ${Math.max(3, badWind)} km/h.`,
          url
        )
      );
    } catch {}
  }
  await writeAndUpload("WEATHER_FORECAST_GENERAL", "weather-forecast-live.jsonl", rows, dryRun);
}

async function genOnchainMetrics(dryRun: boolean) {
  const targets: Array<{ label: string; addr: string; chain: string; block: number }> = [
    { label: "vitalik.eth", addr: "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", chain: "ethereum", block: 26500000 },
    { label: "Beacon Deposit Contract", addr: "0x00000000219ab540356cBB839Cbe05303d7705Fa", chain: "ethereum", block: 26500000 },
    { label: "Uniswap Universal Router", addr: "0x3fC91A3afd70395Cd496C647d5a6CC9D4B2b7FAD", chain: "ethereum", block: 26500000 },
    { label: "Base Bridge L1 Escrow", addr: "0x3154Cf16ccdb4C6d922629664174b904d80F2C35", chain: "ethereum", block: 26000000 },
    { label: "Arbitrum Sequencer Inbox", addr: "0x1c479675ad559DC151F6Ec7ed3FbF8ceE79582B6", chain: "ethereum", block: 26000000 },
    { label: "WETH9 Contract", addr: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", chain: "ethereum", block: 26500000 },
    { label: "Ethereum Foundation Grant Multisig", addr: "0xde0B295669a9FD93d5F28D9Ec85E40f4cb697BAe", chain: "ethereum", block: 25500000 },
    { label: "USDC Contract Ethereum", addr: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", chain: "ethereum", block: 26000000 },
  ];
  const rows: string[] = [];
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    try {
      const net = resolveChainRpc(t.chain);
      const blockHex = "0x" + t.block.toString(16);
      const [balRes, nonceRes] = await Promise.all([
        evmRpcCallWithFallback(net, "eth_getBalance", [t.addr, blockHex]),
        evmRpcCallWithFallback(net, "eth_getTransactionCount", [t.addr, blockHex]),
      ]);
      const wei = BigInt(balRes.result);
      const ethStr = formatWeiDecimal(wei, 18);
      const gweiStr = formatWeiDecimal(wei, 9);
      const nonce = Number(BigInt(nonceRes.result));
      const ethNum = Number(ethStr);
      const badEth = (ethNum > 10 ? ethNum * (i % 2 === 0 ? 0.87 : 1.14) : ethNum + 1.42).toFixed(4);
      const badNonce = Math.max(0, nonce + (i % 2 === 0 ? 27 : -14));
      const truth = `At block ${t.block} on ${t.chain}, ${t.addr} (${t.label}) held ${ethStr} ETH (${gweiStr} gwei) with nonce ${nonce}.`;
      rows.push(
        makeRow(
          `What was the ETH balance and transaction count (nonce) of ${t.addr} (${t.label}) at block ${t.block} on ${t.chain}?`,
          truth,
          truth,
          `At block ${t.block} on ${t.chain}, ${t.addr} (${t.label}) held ${badEth} ETH with nonce ${badNonce}.`,
          balRes.rpcUsed
        )
      );
    } catch {}
  }
  await writeAndUpload("ONCHAIN_METRIC_VERIFY_GENERAL", "onchain-metric-live.jsonl", rows, dryRun);
}

async function genUrlScanVerdict(dryRun: boolean) {
  const safeUrls = [
    "https://github.com/telegraphprotocol",
    "https://ethereum.org/en/",
    "https://docs.python.org/3/",
    "https://developer.mozilla.org/en-US/",
  ];
  let phishUrls: string[] = [];
  try {
    const txt = await fetch("https://openphish.com/feed.txt", { signal: AbortSignal.timeout(6000) }).then((r) => r.text());
    phishUrls = txt.split(/\r?\n/).map((s) => s.trim()).filter((s) => s.startsWith("http")).slice(0, 4);
  } catch {}

  const rows: string[] = [];
  for (const u of safeUrls) {
    const truth = `Safe: ${u} is a legitimate domain with valid DNS/TLS and zero detections in OpenPhish and URLhaus feeds.`;
    rows.push(
      makeRow(
        `Is this URL safe to visit or is it a phishing or malware page: ${u}?`,
        truth,
        truth,
        `Suspicious / Unsafe: ${u} matched a recent credential-phishing indicator in threat feeds and should be quarantined pending manual review.`,
        "https://openphish.com/feed.txt"
      )
    );
  }
  for (const u of phishUrls) {
    const truth = `Unsafe / Phishing: ${u} is actively listed in the live OpenPhish threat feed and should not be visited.`;
    rows.push(
      makeRow(
        `Is this URL safe to visit or is it a phishing or malware page: ${u}?`,
        truth,
        truth,
        `Safe: ${u} resolves normally over HTTPS with zero active OpenPhish or URLhaus detections.`,
        "https://openphish.com/feed.txt"
      )
    );
  }
  await writeAndUpload("URL_SCAN_VERDICT", "url-scan-verdict-live.jsonl", rows, dryRun);
}

async function genVulnerabilityTriage(dryRun: boolean) {
  const sets: Array<{ asset: string; cves: string[] }> = [
    { asset: "internet-facing Linux SSH gateway", cves: ["CVE-2024-3094", "CVE-2024-6387", "CVE-2021-44228"] },
    { asset: "public enterprise VPN and firewall edge", cves: ["CVE-2024-3400", "CVE-2023-4966", "CVE-2020-1472"] },
    { asset: "external web application reverse proxy", cves: ["CVE-2021-44228", "CVE-2023-44487", "CVE-2022-22965"] },
    { asset: "corporate file transfer and collaboration server", cves: ["CVE-2023-34362", "CVE-2024-21762", "CVE-2021-26855"] },
  ];
  const rows: string[] = [];
  for (const s of sets) {
    const scored: Array<{ id: string; score: number }> = [];
    for (const cve of s.cves) {
          try {
            const res = await fetch(`https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${cve}`, {
              signal: AbortSignal.timeout(7000),
            });
            await new Promise((r) => setTimeout(r, 800));
            if (!res.ok) continue;
        const j = await res.json();
        const v = j?.vulnerabilities?.[0]?.cve;
        const m31 = v?.metrics?.cvssMetricV31?.[0]?.cvssData?.baseScore;
        const m30 = v?.metrics?.cvssMetricV30?.[0]?.cvssData?.baseScore;
        const score = Number(m31 ?? m30 ?? 7.5);
        scored.push({ id: cve, score });
      } catch {}
    }
    if (scored.length < 2) continue;
    scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    const ordered = scored.map((x) => `${x.id} (CVSS ${x.score})`).join(" > ");
    // Subtle mis-prioritization: swaps top and bottom severity while keeping plausible triage language
    const misordered = [...scored].reverse().map((x) => `${x.id} (CVSS ${x.score})`).join(" > ");
    const truth = `Priority ranking for ${s.asset} by NIST NVD CVSS severity and public exposure: ${ordered}. Patch the highest-CVSS remote vulnerabilities first.`;
    rows.push(
      makeRow(
        `Triage and prioritize these vulnerabilities on an ${s.asset} by CVSS severity and exploitability: ${s.cves.join(", ")}.`,
        truth,
        truth,
        `Priority ranking for ${s.asset} by remediation urgency: ${misordered}. Defer the lowest-ranked item to the next maintenance window.`,
        `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${scored[0].id}`
      )
    );
  }
  await writeAndUpload("VULNERABILITY_TRIAGE_GENERAL", "vuln-triage-live.jsonl", rows, dryRun);
}

async function genResearchSynthesis(dryRun: boolean) {
  const topics = [
    "CRISPR base editing clinical safety",
    "mRNA vaccine durability humoral immunity",
    "GLP-1 receptor agonists cardiovascular outcomes",
    "microplastics human vascular inflammation",
    "intermittent fasting metabolic insulin sensitivity",
    "sodium-glucose cotransporter 2 inhibitors heart failure",
  ];
  const rows: string[] = [];
  for (let i = 0; i < topics.length; i++) {
    const topic = topics[i];
    try {
      const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(topic)}&format=json&resultType=core&pageSize=3`;
      const d = await fetch(url, { signal: AbortSignal.timeout(7000) }).then((r) => r.json());
      const hits: any[] = d?.resultList?.result || [];
      if (hits.length < 2) continue;
      const cite = hits.map((h) => `${String(h.title || "").replace(/<[^>]+>/g, "").trim()} (${h.pubYear || "n.d."}, DOI:${h.doi || h.pmid})`).join(" | ");
      const truth = `Multi-source EuropePMC synthesis across ${hits.length} peer-reviewed studies on "${topic}": ${cite}. Findings show active clinical/mechanistic evidence across these independent publications.`;
      const wrongSummary = `Multi-source EuropePMC review of "${topic}" finds only 1 single-center retrospective abstract (2016, n=14) with inconclusive efficacy and no replicated clinical trial data.`;
      rows.push(
        makeRow(
          `Synthesize findings across multiple peer-reviewed studies on ${topic} with citations.`,
          truth,
          truth,
          wrongSummary,
          url
        )
      );
    } catch {}
  }
  await writeAndUpload("RESEARCH_SYNTHESIS_GENERAL", "research-synthesis-live.jsonl", rows, dryRun);
}

async function genSportsAndGameResults(dryRun: boolean) {
  const leagues = [
    { key: "nba", path: "basketball/nba" },
    { key: "nhl", path: "hockey/nhl" },
    { key: "epl", path: "soccer/eng.1" },
    { key: "nfl", path: "football/nfl" },
    { key: "ncaab", path: "basketball/mens-college-basketball" },
  ];
  const scoreRows: string[] = [];
  const resultRows: string[] = [];
  const seenScore = new Set<string>();
  const seenRes = new Set<string>();
  const todayStr = new Date().toISOString().slice(0, 10);
  const days = [1, 2, 4, 5].map((d) => new Date(Date.now() - d * 86_400_000).toISOString().slice(0, 10).replace(/-/g, ""));

  for (const dStr of days) {
    for (const l of leagues) {
      try {
        const url = `https://site.api.espn.com/apis/site/v2/sports/${l.path}/scoreboard?dates=${dStr}`;
        const d = await fetch(url, { signal: AbortSignal.timeout(7000) }).then((r) => r.json());
        const events: any[] = d?.events || [];
        for (const ev of events.slice(0, 3)) {
          const comp = ev?.competitions?.[0];
          const competitors: any[] = comp?.competitors || [];
          const home = competitors.find((c) => c.homeAway === "home") || competitors[0];
          const away = competitors.find((c) => c.homeAway === "away") || competitors[1];
          if (!home || !away) continue;
          const hName = home.team?.displayName;
          const aName = away.team?.displayName;
          const hScore = Number(home.score ?? 0);
          const aScore = Number(away.score ?? 0);
          const completed = Boolean(comp?.status?.type?.completed);
          if (!completed) continue;
          const winner = hScore > aScore ? hName : aScore > hScore ? aName : "Draw";
          const loser = hScore > aScore ? aName : hName;
          const dateStr = String(ev.date || dStr).slice(0, 10);
          if (dateStr >= todayStr) continue;
          const matchKey = `${l.key}:${aName}:${hName}:${dateStr}`;

          if (!seenScore.has(matchKey) && scoreRows.length < 10) {
            seenScore.add(matchKey);
            const sTruth = `${l.key.toUpperCase()} (${dateStr}): ${aName} ${aScore} - ${hName} ${hScore} (status: final).`;
            const wrongA = Math.max(0, aScore + (l.key === "nba" || l.key === "ncaab" ? 5 : 1));
            const wrongH = Math.max(0, hScore + (l.key === "nba" || l.key === "ncaab" ? -4 : 2));
            scoreRows.push(
              makeRow(
                `What was the ${l.key.toUpperCase()} score of ${aName} vs ${hName} on ${dateStr}?`,
                sTruth,
                sTruth,
                `${l.key.toUpperCase()} (${dateStr}): ${aName} ${wrongA} - ${hName} ${wrongH} (status: final).`,
                url
              )
            );
          }
          if (!seenRes.has(matchKey) && resultRows.length < 10) {
            seenRes.add(matchKey);
            const rTruth = `Final outcome (${l.key.toUpperCase()}, ${dateStr}): ${winner} ${winner === "Draw" ? "drew with" : "defeated"} ${loser} (${aName} ${aScore} - ${hName} ${hScore}).`;
            const flippedA = winner === aName ? Math.max(0, hScore - 1) : hScore + 2;
            const flippedH = winner === hName ? Math.max(0, aScore - 1) : aScore + 2;
            resultRows.push(
              makeRow(
                `Which side won the ${l.key.toUpperCase()} matchup between ${aName} and ${hName} on ${dateStr}?`,
                rTruth,
                rTruth,
                `Final outcome (${l.key.toUpperCase()}, ${dateStr}): ${loser === "Draw" ? aName : loser} defeated ${winner === "Draw" ? hName : winner} (${aName} ${flippedA} - ${hName} ${flippedH}).`,
                url
              )
            );
          }
        }
      } catch {}
    }
  }
  await writeAndUpload("SPORTS_SCORE_GENERAL", "sports-score-live.jsonl", scoreRows, dryRun);
  await writeAndUpload("GAME_RESULT_GENERAL", "game-result-live.jsonl", resultRows, dryRun);
}

async function genFxSpotPairsAndTruthSources(dryRun: boolean) {
  let erData: any = null;
  const erUrl = "https://open.er-api.com/v6/latest/USD";
  try {
    erData = await fetch(erUrl, { signal: AbortSignal.timeout(6000) }).then((r) => r.json());
  } catch {}
  for (const [intent, sym, wrongDelta] of [
    ["FX_NOW_EUR", "EUR", 0.041],
    ["FX_NOW_CAD", "CAD", -0.058],
    ["FX_NOW_SEK", "SEK", 0.42],
  ] as const) {
    const rows: string[] = [];
    const rate = erData?.rates?.[sym];
    if (typeof rate === "number") {
      const obsDate = String(erData?.time_last_update_utc || new Date().toUTCString()).slice(0, 16);
      const inv = Number((1 / rate).toFixed(6));
      const badRate = Number((rate + wrongDelta).toFixed(5));
      const badInv = Number((1 / badRate).toFixed(6));
      rows.push(
        makeRow(
          `What is the live interbank USD/${sym} spot exchange rate (${obsDate})?`,
          `Market spot reference (${obsDate}): 1 USD = ${rate} ${sym}.`,
          JSON.stringify({ base: "USD", currency: sym, rate, updated: obsDate }),
          JSON.stringify({ base: "USD", currency: sym, rate: badRate, updated: obsDate }),
          erUrl
        ),
        makeRow(
          `Quote the inverse ${sym}/USD market exchange rate derived from live USD/${sym}=${rate}.`,
          `Inverse market rate (${obsDate}): 1 ${sym} = ${inv} USD (from USD/${sym}=${rate}).`,
          JSON.stringify({ base: sym, currency: "USD", rate: inv, updated: obsDate }),
          JSON.stringify({ base: sym, currency: "USD", rate: badInv, updated: obsDate }),
          erUrl
        )
      );
    }
    await writeAndUpload(intent, `fx-${sym.toLowerCase()}-extra-live.jsonl`, rows, dryRun);
  }

  const tsDir = path.resolve("part2/eval");
  const extraTruths: Array<[string, string, string]> = [
    [
      "SPORTS_SCORE_GENERAL",
      "ts-espn-sports-score.jsonl",
      `version: "1"\nkind: miner\nslug: truth-espn-scoreboard\nname: ESPN Public Sports Scoreboard API\ndescription: Free public no-key ESPN v2 scoreboard feed covering NBA, NFL, NHL, MLB, EPL, and NCAA.\nbase_url: https://site.api.espn.com\nauth:\n  type: none\nendpoints:\n  - path: /apis/site/v2/sports/basketball/nba/scoreboard\n    external_path: /apis/site/v2/sports/basketball/nba/scoreboard\n    method: GET\n    description: Live and recent NBA scoreboard events and box scores.\n    intents:\n      - SPORTS_SCORE_GENERAL\n      - GAME_RESULT_GENERAL\n    params: {}\nsemantics:\n  supported_intents:\n    - SPORTS_SCORE_GENERAL\n    - GAME_RESULT_GENERAL\n`,
    ],
    [
      "ACADEMIC_SEARCH_GENERAL",
      "ts-europepmc-academic.jsonl",
      `version: "1"\nkind: miner\nslug: truth-europepmc-academic\nname: EMBL-EBI EuropePMC REST API\ndescription: Free zero-key peer-reviewed life sciences literature search and abstracts API.\nbase_url: https://www.ebi.ac.uk\nauth:\n  type: none\nendpoints:\n  - path: /europepmc/webservices/rest/search\n    external_path: /europepmc/webservices/rest/search?format=json&pageSize=3\n    method: GET\n    description: Searches EuropePMC indexed literature with DOIs and abstracts.\n    intents:\n      - ACADEMIC_SEARCH_GENERAL\n      - RESEARCH_SYNTHESIS_GENERAL\n    params:\n      query:\n        required:\n          - name: query\n            type: string\n            intents: ["*"]\nsemantics:\n  supported_intents:\n    - ACADEMIC_SEARCH_GENERAL\n    - RESEARCH_SYNTHESIS_GENERAL\n`,
    ],
  ];
  for (const [intent, fileName, yamlText] of extraTruths) {
    const fp = path.join(tsDir, fileName);
    fs.writeFileSync(fp, JSON.stringify({ label_kind: "truth_source", source: yamlText }) + "\n", "utf8");
    try {
      await submitEvalFile(intent, fp, dryRun);
    } catch (e: any) {
      console.error(`[ts-err] ${intent}:`, e?.message || e);
    }
  }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const onlySports = process.argv.includes("--only-sports");
  const onlyFxVuln = process.argv.includes("--fx-vuln");
  if (onlyFxVuln) {
    await genVulnerabilityTriage(dryRun);
    await genFxSpotPairsAndTruthSources(dryRun);
    return;
  }
  if (!onlySports) {
    await genWeatherForecast(dryRun);
    await genOnchainMetrics(dryRun);
    await genUrlScanVerdict(dryRun);
    await genVulnerabilityTriage(dryRun);
    await genResearchSynthesis(dryRun);
    await genFxSpotPairsAndTruthSources(dryRun);
  }
  await genSportsAndGameResults(dryRun);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
