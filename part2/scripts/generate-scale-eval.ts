import fs from "node:fs";
import path from "node:path";
import tls from "node:tls";
import { submitEvalFile } from "./evalpool.ts";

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
    console.log(`[skip] ${intent}: 0 rows`);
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

async function uploadTruthSource(intent: string, slug: string, yamlText: string, dryRun: boolean) {
  const fp = path.resolve("part2/eval", `ts-${slug}-${intent.toLowerCase()}.jsonl`);
  fs.writeFileSync(fp, JSON.stringify({ label_kind: "truth_source", source: yamlText }) + "\n", "utf8");
  try {
    await submitEvalFile(intent, fp, dryRun);
  } catch (e: any) {
    console.error(`[ts-err] ${intent}:`, e?.message || e);
  }
}

async function genMacro(dryRun: boolean) {
  const pairs: Array<[string, string, string, string]> = [
    ["USA", "FP.CPI.TOTL.ZG", "consumer price inflation (CPI %)", "United States"],
    ["GBR", "FP.CPI.TOTL.ZG", "annual headline CPI inflation", "United Kingdom"],
    ["DEU", "NY.GDP.MKTP.KD.ZG", "real annual GDP growth rate", "Germany"],
    ["JPN", "SL.UEM.TOTL.ZS", "national unemployment rate (% of labor force)", "Japan"],
    ["CAN", "FP.CPI.TOTL.ZG", "annual consumer price inflation print", "Canada"],
    ["FRA", "GC.DOD.TOTL.GD.ZS", "central government debt as % of GDP", "France"],
    ["IND", "NY.GDP.MKTP.KD.ZG", "annual real GDP expansion (%)", "India"],
    ["CHN", "NY.GDP.MKTP.CD", "nominal GDP in current US dollars", "China"],
    ["AUS", "SL.UEM.TOTL.ZS", "harmonized unemployment percentage", "Australia"],
    ["BRA", "FP.CPI.TOTL.ZG", "annual consumer inflation figure", "Brazil"],
  ];
  const templates = [
    (c: string, d: string) => `What is the latest published World Bank ${d} release for ${c}?`,
    (c: string, d: string) => `Report the most recent official World Bank statistic covering ${d} in ${c}.`,
    (c: string, d: string) => `Look up the latest annual ${d} value for ${c} from World Bank Open Data.`,
  ];
  const rows: string[] = [];
  for (let i = 0; i < pairs.length; i++) {
    const [iso, ind, label, country] = pairs[i];
    try {
      const url = `https://api.worldbank.org/v2/country/${iso}/indicator/${ind}?format=json&per_page=5`;
      const j = await fetch(url, { signal: AbortSignal.timeout(5500) }).then((r) => r.json());
      const hit = (j?.[1] || []).find((x: any) => x.value !== null);
      if (!hit) continue;
      const val = Number(Number(hit.value).toFixed(4));
      const yr = String(hit.date);
      const wrongVal = val > 1000 ? Number((val * 0.91).toFixed(2)) : Number((val + (i % 2 === 0 ? 1.35 : -1.15)).toFixed(2));
      const wrongYr = String(Number(yr) - 2);
      const prompt = templates[i % templates.length](country, label);
      const truth = `World Bank indicator ${ind} (${hit.indicator?.value}) for ${hit.country?.value || country} recorded ${val} in ${yr}.`;
      const chosen = JSON.stringify({ country: hit.country?.value || country, indicator_id: ind, latest_value: val, period_year: yr });
      const rejected = JSON.stringify({ country: hit.country?.value || country, indicator_id: ind, latest_value: wrongVal, period_year: wrongYr });
      rows.push(makeRow(prompt, truth, chosen, rejected, url));
    } catch {}
  }
  await writeAndUpload("MACRO_ECONOMIC_INDICATOR_GENERAL", "macro-worldbank-live.jsonl", rows, dryRun);
}

async function genAcademic(dryRun: boolean) {
  const topics = [
    ["transformer attention mechanisms", "Compare recent peer-reviewed works on transformer attention mechanisms from OpenAlex."],
    ["mRNA lipid nanoparticle delivery", "Search scholarly publications discussing mRNA lipid nanoparticle delivery platforms."],
    ["zero-knowledge SNARK verification", "Find academic papers analyzing zero-knowledge SNARK verification complexity."],
    ["perovskite solar cell stability", "Retrieve peer-reviewed literature on perovskite solar cell operational stability."],
    ["solid-state lithium electrolytes", "Look up academic studies investigating solid-state lithium battery electrolytes."],
    ["alphafold protein structure prediction", "Locate cited research papers evaluating AlphaFold protein structure prediction accuracy."],
    ["carbon capture direct air", "Search journal articles studying direct air carbon capture sorbent energetics."],
    ["quantum error correction surface codes", "Find peer-reviewed papers covering surface codes in quantum error correction."],
    ["glp-1 receptor agonist clinical", "Query scholarly publications examining GLP-1 receptor agonist metabolic outcomes."],
    ["federated learning differential privacy", "Search academic studies combining federated learning with differential privacy."],
  ];
  const rows: string[] = [];
  for (const [q, prompt] of topics) {
    try {
      const url = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=3&mailto=contact@skyclaim.dev`;
      const data = await fetch(url, { signal: AbortSignal.timeout(5500) }).then((r) => r.json());
      const works = data?.results || [];
      if (works.length < 2) continue;
      const top = works[0];
      const sec = works[1];
      const truth = `OpenAlex indexes ${data.meta?.count} works for "${q}", including "${top.title}" (${top.publication_year}, ${top.doi || top.id}) and "${sec.title}" (${sec.publication_year}).`;
      const chosen = JSON.stringify({
        query: q,
        total_matches: data.meta?.count,
        paper_titles: works.map((w: any) => w.title),
        sources: works.map((w: any) => w.doi || w.id),
      });
      const fakeCount = Math.max(25, Math.round((data.meta?.count || 100) * 0.28));
      const rejected = JSON.stringify({
        query: q,
        total_matches: fakeCount,
        paper_titles: [`Comparative Survey of ${q} (2019 Technical Note)`],
        sources: ["https://doi.org/10.1016/j.future.2019.04.018"],
      });
      rows.push(makeRow(prompt, truth, chosen, rejected, url));
    } catch {}
  }
  await writeAndUpload("ACADEMIC_SEARCH_GENERAL", "academic-openalex-live.jsonl", rows, dryRun);
}

async function genClinicalTrials(dryRun: boolean) {
  const queries = [
    ["BRCA1 breast cancer", "Search ClinicalTrials.gov for active or recruiting studies targeting BRCA1 breast cancer."],
    ["Alzheimer amyloid antibody", "Find registered clinical studies evaluating amyloid antibodies for Alzheimer's disease."],
    ["CAR-T multiple myeloma", "Look up ClinicalTrials.gov trials testing CAR-T therapies in multiple myeloma."],
    ["Duchenne muscular dystrophy gene therapy", "Identify clinical trials registered for Duchenne muscular dystrophy gene therapy."],
    ["sickle cell gene editing", "Retrieve ClinicalTrials.gov records for sickle cell disease gene editing interventions."],
    ["idiopathic pulmonary fibrosis", "Search ClinicalTrials.gov for interventional trials in idiopathic pulmonary fibrosis."],
    ["pancreatic ductal adenocarcinoma", "Find clinical trial NCT identifiers for pancreatic ductal adenocarcinoma treatments."],
    ["huntington disease antisense", "Query ClinicalTrials.gov for antisense oligonucleotide studies in Huntington disease."],
  ];
  const rows: string[] = [];
  for (const [q, prompt] of queries) {
    try {
      const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(q)}&pageSize=3&countTotal=true`;
      const j = await fetch(url, { signal: AbortSignal.timeout(5500) }).then((r) => r.json());
      const studies = j?.studies || [];
      if (!studies.length) continue;
      const top = studies[0]?.protocolSection?.identificationModule;
      const status = studies[0]?.protocolSection?.statusModule?.overallStatus;
      const nct = top?.nctId;
      const title = top?.briefTitle;
      const truth = `ClinicalTrials.gov lists ${j.totalCount || studies.length} studies matching "${q}", including ${nct} (${status}): ${title}.`;
      const chosen = JSON.stringify({
        query: q,
        total_studies: j.totalCount || studies.length,
        top_nct: nct,
        status,
        title,
      });
      const fakeNct = nct ? nct.slice(0, -1) + String((Number(nct.slice(-1)) + 3) % 10) : "NCT04192857";
      const fakeTotal = Math.max(3, Math.round((j.totalCount || 20) * 0.4));
      const rejected = JSON.stringify({
        query: q,
        total_studies: fakeTotal,
        top_nct: fakeNct,
        status: status === "RECRUITING" ? "TERMINATED" : "RECRUITING",
        title: `Phase I Observational Cohort for ${q}`,
      });
      rows.push(makeRow(prompt, truth, chosen, rejected, url));
    } catch {}
  }
  await writeAndUpload("RESEARCH_QUERY_GENERAL", "clinical-trials-live.jsonl", rows, dryRun);
}

async function genAqi(dryRun: boolean) {
  const cities = [
    ["London, UK", 51.5074, -0.1278],
    ["Tokyo, Japan", 35.6762, 139.6503],
    ["New Delhi, India", 28.6139, 77.209],
    ["Los Angeles, US", 34.0522, -118.2437],
    ["Paris, France", 48.8566, 2.3522],
    ["Singapore", 1.3521, 103.8198],
    ["Seoul, South Korea", 37.5665, 126.978],
    ["Beijing, China", 39.9042, 116.4074],
  ] as const;
  const rows: string[] = [];
  for (let i = 0; i < cities.length; i++) {
    const [city, lat, lon] = cities[i];
    try {
      const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,european_aqi,pm2_5,pm10,ozone`;
      const j = await fetch(url, { signal: AbortSignal.timeout(5500) }).then((r) => r.json());
      const c = j?.current;
      if (!c || typeof c.us_aqi !== "number") continue;
      const prompt = i % 2 === 0
        ? `Check current Open-Meteo US AQI, PM2.5, and PM10 air quality readings in ${city}.`
        : `What are the live particulate matter (PM2.5/PM10) and composite US AQI levels reported for ${city}?`;
      const truth = `At ${c.time}, Open-Meteo Air Quality reports ${city} at US AQI ${c.us_aqi}, PM2.5 ${c.pm2_5} ug/m3, PM10 ${c.pm10} ug/m3, and ozone ${c.ozone} ug/m3.`;
      const chosen = JSON.stringify({ location: city, us_aqi: c.us_aqi, european_aqi: c.european_aqi, pm2_5_ugm3: c.pm2_5, pm10_ugm3: c.pm10 });
      const rejected =
        i % 2 === 0
          ? JSON.stringify({ location: city, us_aqi: Math.max(5, c.us_aqi + (c.us_aqi > 100 ? -19 : 16)), european_aqi: c.european_aqi, pm2_5_ugm3: c.pm2_5, pm10_ugm3: c.pm10 })
          : JSON.stringify({ location: city, us_aqi: c.us_aqi, european_aqi: c.european_aqi, pm2_5_ugm3: Number(Math.max(1.0, (c.pm2_5 || 8) + ((c.pm2_5 || 8) > 25 ? -9.4 : 8.6)).toFixed(1)), pm10_ugm3: c.pm10 });
      rows.push(makeRow(prompt, truth, chosen, rejected, url));
    } catch {}
  }
  await writeAndUpload("AIR_QUALITY_INDEX_GENERAL", "aqi-openmeteo-live.jsonl", rows, dryRun);
}

async function genIpGeo(dryRun: boolean) {
  const ips = [
    ["1.1.1.1", "Locate IPv4 resolver 1.1.1.1 geographically and identify its ASN operator."],
    ["9.9.9.9", "Where is Quad9 DNS IP 9.9.9.9 registered geographically and under which ASN?"],
    ["208.67.222.222", "Determine country, organization, and coordinates for OpenDNS resolver 208.67.222.222."],
    ["8.8.4.4", "Geolocate Google Public DNS secondary IPv4 address 8.8.4.4."],
    ["140.82.121.4", "Report the geolocation country, city, and autonomous system owning 140.82.121.4."],
    ["151.101.1.69", "Look up network ASN, ISP, and city/country geolocation for Fastly IP 151.101.1.69."],
  ];
  const rows: string[] = [];
  for (const [ip, prompt] of ips) {
    try {
      const url = `https://ipwho.is/${ip}`;
      const d = await fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) => r.json());
      if (!d?.success) continue;
      const wrongCountry = d.country_code === "US" ? "Germany" : "United States";
      const wrongCity = d.country_code === "US" ? "Frankfurt am Main" : "Ashburn";
      const wrongAsn = d.connection?.asn === 13335 ? 15169 : 13335;
      const truth = `${ip} geolocates to ${d.city}, ${d.region}, ${d.country} (${d.country_code}) under AS${d.connection?.asn} (${d.connection?.org || d.connection?.isp}).`;
      const chosen = JSON.stringify({ ip: d.ip, country: d.country, country_code: d.country_code, city: d.city, asn: d.connection?.asn, org: d.connection?.org });
      const rejected = JSON.stringify({ ip: d.ip, country: wrongCountry, city: wrongCity, asn: wrongAsn, org: d.connection?.asn === 13335 ? "Google LLC" : "Cloudflare, Inc." });
      rows.push(makeRow(prompt, truth, chosen, rejected, url));
    } catch {}
  }
  await writeAndUpload("IP_GEOLOCATION_GENERAL", "ip-geo-live.jsonl", rows, dryRun);
}

async function checkTls(host: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const s = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: 4500 }, () => {
      const c = s.getPeerCertificate(false);
      const auth = s.authorized;
      const vt = c?.valid_to || null;
      s.end();
      resolve({ host, authorized: auth, subject: c?.subject?.CN || host, issuer: c?.issuer?.O || c?.issuer?.CN || "Unknown", valid_to: vt });
    });
    s.on("timeout", () => { s.destroy(); reject(new Error("timeout")); });
    s.on("error", (e) => { s.destroy(); reject(e); });
  });
}

async function genSsl(dryRun: boolean) {
  const hosts = [
    ["github.com", "Verify the live TLS X.509 certificate trust chain and expiration date for github.com."],
    ["cloudflare.com", "Inspect port 443 SSL certificate validity, issuer, and expiry on cloudflare.com."],
    ["openai.com", "Check whether openai.com presents a trusted, unexpired TLS certificate."],
    ["ethereum.org", "Validate the X.509 SSL certificate chain and CA issuer served by ethereum.org."],
    ["vercel.com", "Confirm TLS handshake authorization and certificate expiration window for vercel.com."],
    ["anjoman.ai", "Audit the HTTPS TLS certificate validity and issuer on anjoman.ai."],
    ["expired.badssl.com", "Test whether expired.badssl.com currently fails TLS certificate verification as expired."],
    ["self-signed.badssl.com", "Check if self-signed.badssl.com passes trusted CA TLS certificate verification."],
  ];
  const rows: string[] = [];
  for (const [h, prompt] of hosts) {
    try {
      const r = await checkTls(h);
      const badValid = !r.authorized;
      const altIssuer = String(r.issuer || "").includes("DigiCert") ? "Let's Encrypt" : "DigiCert Inc";
      const truth = `${h} TLS handshake returned authorized=${r.authorized} (subject=${r.subject}, issuer=${r.issuer}, valid_to=${r.valid_to}).`;
      const chosen = JSON.stringify({ host: h, certificate_valid: r.authorized, issuer: r.issuer, valid_to: r.valid_to });
      const rejected = JSON.stringify({ host: h, certificate_valid: badValid, issuer: altIssuer, valid_to: r.valid_to });
      rows.push(makeRow(prompt, truth, chosen, rejected, `https://${h}`));
    } catch {}
  }
  await writeAndUpload("SSL_VERIFICATION_CERT", "ssl-tls-live.jsonl", rows, dryRun);
}

async function genTruthSources(dryRun: boolean) {
  const llamaYaml = `version: "1"
kind: miner
slug: truth-defillama-prices
name: DefiLlama Coins Price API
description: Public zero-key cryptocurrency USD price oracle operated by DefiLlama.
base_url: https://coins.llama.fi
auth:
  type: none
endpoints:
  - path: /prices/current
    external_path: /prices/current/coingecko:ethereum
    method: GET
    description: Live USD spot price for Ethereum and major CoinGecko crypto assets.
    intents:
      - CRYPTO_PRICE_USD
    params: {}
semantics:
  supported_intents:
    - CRYPTO_PRICE_USD
`;
  const dnsYaml = `version: "1"
kind: miner
slug: truth-google-doh
name: Google Public DNS-over-HTTPS
description: Public zero-key DNS JSON resolution API operated by Google Public DNS.
base_url: https://dns.google
auth:
  type: none
endpoints:
  - path: /resolve
    external_path: /resolve
    method: GET
    description: Resolves authoritative DNS records for a hostname.
    intents:
      - DNS_RECORD_LOOKUP_GENERAL
    params:
      query:
        required:
          - name: name
            type: string
            intents: ["*"]
            description: Domain hostname
        optional:
          - name: type
            type: string
            intents: ["*"]
            description: DNS record type
semantics:
  supported_intents:
    - DNS_RECORD_LOOKUP_GENERAL
`;
  const ipYaml = `version: "1"
kind: miner
slug: truth-ipwhois
name: ipwho.is IP Geolocation
description: Zero-key IP geolocation and ASN lookup API.
base_url: https://ipwho.is
auth:
  type: none
endpoints:
  - path: /8.8.8.8
    external_path: /8.8.8.8
    method: GET
    description: Queries IP geolocation metadata.
    intents:
      - IP_GEOLOCATION_GENERAL
    params: {}
semantics:
  supported_intents:
    - IP_GEOLOCATION_GENERAL
`;
  const aqiYaml = `version: "1"
kind: miner
slug: truth-openmeteo-aqi
name: Open-Meteo Air Quality API
description: Zero-key global air quality and particulate matter endpoint.
base_url: https://air-quality-api.open-meteo.com
auth:
  type: none
endpoints:
  - path: /v1/air-quality
    external_path: /v1/air-quality?current=us_aqi,pm2_5,pm10
    method: GET
    description: Current US AQI and particulate readings by coordinates.
    intents:
      - AIR_QUALITY_INDEX_GENERAL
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
    - AIR_QUALITY_INDEX_GENERAL
`;
  await uploadTruthSource("CRYPTO_PRICE_USD", "defillama", llamaYaml, dryRun);
  await uploadTruthSource("DNS_RECORD_LOOKUP_GENERAL", "google-doh", dnsYaml, dryRun);
  await uploadTruthSource("IP_GEOLOCATION_GENERAL", "ipwhois", ipYaml, dryRun);
  await uploadTruthSource("AIR_QUALITY_INDEX_GENERAL", "openmeteo-aqi", aqiYaml, dryRun);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  await Promise.all([genMacro(dryRun), genAcademic(dryRun), genClinicalTrials(dryRun), genAqi(dryRun), genIpGeo(dryRun), genSsl(dryRun)]);
  await genTruthSources(dryRun);
  console.log("\nSCALE EVAL UPLOAD COMPLETE.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
