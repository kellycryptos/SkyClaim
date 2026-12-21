import fs from "node:fs";
import path from "node:path";

function row(
  prompt: string,
  truth: string,
  chosen: string,
  rejected: string,
  sourceUrl: string
) {
  return JSON.stringify({
    prompt,
    truth,
    chosen,
    rejected,
    label_kind: "preference_pair",
    provenance: { source_kind: "human", source_url: sourceUrl },
  });
}

async function buildCveBatch() {
  const cves = [
    "CVE-2024-3094",
    "CVE-2021-44228",
    "CVE-2023-44487",
    "CVE-2024-6387",
    "CVE-2023-38545",
    "CVE-2024-21626",
    "CVE-2023-4911",
    "CVE-2022-0847",
    "CVE-2021-34527",
    "CVE-2023-23397",
    "CVE-2024-38077",
    "CVE-2023-36884",
    "CVE-2024-4577",
    "CVE-2023-22515",
    "CVE-2024-1709",
  ];
  const rows: string[] = [];
  for (const cveId of cves) {
    try {
      const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${cveId}`;
      const res = await fetch(url, { headers: { "User-Agent": "SkyClaim-EvalGen/1.0" }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const json = await res.json();
      const vuln = json?.vulnerabilities?.[0]?.cve;
      if (!vuln) continue;
      const m = vuln.metrics || {};
      const cvss = m.cvssMetricV31?.[0]?.cvssData || m.cvssMetricV30?.[0]?.cvssData;
      if (!cvss) continue;
      const score = Number(cvss.baseScore);
      const sev = String(cvss.baseSeverity || "HIGH").toUpperCase();
      const desc = ((vuln.descriptions || []).find((d: any) => d.lang === "en")?.value || "").replace(/\s+/g, " ").slice(0, 280);
      const pub = String(vuln.published || "").slice(0, 10);
      const wrongScore = score >= 8 ? 3.1 : 9.8;
      const wrongSev = score >= 8 ? "LOW" : "CRITICAL";

      rows.push(
        row(
          `Look up ${cveId} in NIST NVD and report its CVSS v3 base score, severity rating, and vulnerability summary.`,
          `${cveId} has CVSS base score ${score} (${sev}), published ${pub}. ${desc}`,
          JSON.stringify({ cve_id: cveId, cvss_score: score, severity: sev, published: pub, description: desc }),
          JSON.stringify({ cve_id: cveId, cvss_score: wrongScore, severity: wrongSev, published: pub, description: "Minor informational notice with no security impact." }),
          url
        )
      );
      await new Promise((r) => setTimeout(r, 700)); // respect NVD rate limit
    } catch {}
  }
  return rows;
}

async function buildCorporateBatch() {
  const companies = [
    { name: "Apple Inc.", country: "US" },
    { name: "Microsoft Corporation", country: "US" },
    { name: "Alphabet Inc.", country: "US" },
    { name: "Amazon.com, Inc.", country: "US" },
    { name: "NVIDIA Corporation", country: "US" },
    { name: "Galaxy Digital Inc.", country: "US" },
    { name: "Stripe, Inc.", country: "US" },
    { name: "Airbus SE", country: "NL" },
    { name: "Siemens Aktiengesellschaft", country: "DE" },
    { name: "HSBC Holdings plc", country: "GB" },
    { name: "Barclays PLC", country: "GB" },
    { name: "AstraZeneca PLC", country: "GB" },
  ];
  const rows: string[] = [];
  for (const c of companies) {
    try {
      const url = `https://api.gleif.org/api/v1/lei-records?filter[entity.legalName]=${encodeURIComponent(c.name)}&page[size]=1`;
      const res = await fetch(url, { headers: { Accept: "application/vnd.api+json" }, signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const json = await res.json();
      const rec = json?.data?.[0];
      if (!rec) continue;
      const ent = rec.attributes?.entity || {};
      const legal = ent.legalName?.name || c.name;
      const active = ent.status === "ACTIVE";
      const jur = ent.jurisdiction || ent.legalAddress?.country || c.country;
      const city = ent.legalAddress?.city || "";

      rows.push(
        row(
          `Verify the official GLEIF Legal Entity Identifier (LEI), active status, and jurisdiction for ${c.name} (${c.country}).`,
          `${legal} holds active=${active} (GLEIF LEI ${rec.id}) registered in jurisdiction ${jur}${city ? ` (${city})` : ""}.`,
          JSON.stringify({ legal_name: legal, registration_id: rec.id, active, jurisdiction: jur, city }),
          JSON.stringify({ legal_name: c.name, registration_id: "00000000000000000000", active: !active, jurisdiction: "ZZ", city: "Unknown" }),
          `https://api.gleif.org/api/v1/lei-records/${rec.id}`
        )
      );
    } catch {}
  }
  return rows;
}

async function buildAcademicBatch() {
  const topics = [
    "CRISPR Cas9 off-target editing",
    "Transformer attention mechanism scaling laws",
    "Zero knowledge succinct non-interactive argument",
    "mRNA lipid nanoparticle delivery",
    "Solid state lithium electrolyte conductivity",
    "Protein folding AlphaFold structure prediction",
    "GLP-1 receptor agonist clinical outcomes",
    "Quantum error correction surface code",
    "Perovskite solar cell stability",
    "EU261 air passenger compensation extraordinary circumstances",
  ];
  const rows: string[] = [];
  for (const q of topics) {
    try {
      const url = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&pageSize=3`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const data = await res.json();
      const hits: any[] = data?.resultList?.result || [];
      if (!hits.length) continue;
      const titles = hits.map((h) => String(h.title || "").replace(/<[^>]+>/g, "").trim()).filter(Boolean);
      const dois = hits.map((h) => h.doi).filter(Boolean);
      const total = Number(data?.hitCount || hits.length);
      const truth = `EuropePMC indexes ${total} peer-reviewed results for "${q}". Top matched papers include: ${titles.slice(0, 2).join(" | ")}${dois[0] ? ` (DOI: ${dois[0]})` : ""}.`;
      rows.push(
        row(
          `Search scholarly peer-reviewed literature for "${q}" and return verified paper titles, DOIs, and total index matches.`,
          truth,
          JSON.stringify({ answer: truth, paper_titles: titles, dois, total_matches: total }),
          JSON.stringify({ answer: `No peer-reviewed research exists on ${q}.`, paper_titles: [], dois: [], total_matches: 0 }),
          url
        )
      );
    } catch {}
  }
  return rows;
}

async function buildWeatherVerifyBatch() {
  const cases = [
    { loc: "London", lat: 51.5074, lon: -0.1278, date: "2025-11-01" },
    { loc: "Chicago", lat: 41.8781, lon: -87.6298, date: "2025-11-15" },
    { loc: "New York", lat: 40.7128, lon: -74.006, date: "2025-12-01" },
    { loc: "Paris", lat: 48.8566, lon: 2.3522, date: "2025-10-10" },
    { loc: "Tokyo", lat: 35.6762, lon: 139.6503, date: "2025-09-20" },
    { loc: "Berlin", lat: 52.52, lon: 13.405, date: "2025-08-15" },
    { loc: "Toronto", lat: 43.6532, lon: -79.3832, date: "2025-07-04" },
    { loc: "Sydney", lat: -33.8688, lon: 151.2093, date: "2025-06-01" },
  ];
  const rows: string[] = [];
  for (const c of cases) {
    try {
      const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${c.lat}&longitude=${c.lon}&start_date=${c.date}&end_date=${c.date}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=UTC`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) continue;
      const d = (await res.json())?.daily;
      if (!d || d.temperature_2m_max?.[0] == null) continue;
      const tmax = Number(d.temperature_2m_max[0]);
      const tmin = Number(d.temperature_2m_min[0]);
      const precip = Number(d.precipitation_sum[0]);
      const truth = `On ${c.date}, ${c.loc} recorded max temperature ${tmax} C, min ${tmin} C, and precipitation ${precip} mm per Open-Meteo Archive.`;
      rows.push(
        row(
          `Verify historical daily weather for ${c.loc} on ${c.date} (max/min temperature in Celsius and precipitation in mm).`,
          truth,
          JSON.stringify({ location: c.loc, date: c.date, temp_max_c: tmax, temp_min_c: tmin, precipitation_mm: precip }),
          JSON.stringify({ location: c.loc, date: c.date, temp_max_c: tmax + 24, temp_min_c: tmin - 18, precipitation_mm: precip + 95 }),
          url
        )
      );
    } catch {}
  }
  return rows;
}

async function main() {
  const outDir = path.resolve("part2/eval");
  fs.mkdirSync(outDir, { recursive: true });

  const [cveRows, corpRows, acadRows, wxRows] = await Promise.all([
    buildCveBatch(),
    buildCorporateBatch(),
    buildAcademicBatch(),
    buildWeatherVerifyBatch(),
  ]);

  const batches: Array<[string, string, string[]]> = [
    ["CVE_LOOKUP_CVSS", path.join(outDir, "cve-lookup-live.jsonl"), cveRows],
    ["CORPORATE_REGISTRY_LOOKUP_GENERAL", path.join(outDir, "corporate-gleif-live.jsonl"), corpRows],
    ["ACADEMIC_SEARCH_GENERAL", path.join(outDir, "academic-epmc-live.jsonl"), acadRows],
    ["WEATHER_FORECAST_VERIFY_GENERAL", path.join(outDir, "weather-verify-live.jsonl"), wxRows],
  ];

  for (const [intent, p, lines] of batches) {
    fs.writeFileSync(p, lines.join("\n") + (lines.length ? "\n" : ""), "utf8");
    console.log(`${intent}: wrote ${lines.length} rows -> ${p}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
