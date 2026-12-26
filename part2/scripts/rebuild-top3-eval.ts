import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

// Ensure reliable DNS resolution on Windows dual-stack networks
dns.setDefaultResultOrder("ipv4first");

interface EvalRow {
  prompt: string;
  truth: string;
  chosen: string;
  rejected: string;
  label_kind: "preference_pair";
  provenance: {
    source_kind: "synthetic";
    source_url: string;
  };
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchJson(url: string, init?: RequestInit, retries = 3): Promise<any> {
  let lastErr: Error = new Error(`Request failed for ${url}`);
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(12000),
      });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`HTTP ${res.status} for ${url}`);
        await sleep(2000 * (i + 1));
        continue;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      return await res.json();
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
      // Fallback to curl.exe on Windows if undici fetch fails on dual-stack DNS/TLS
      if (lastErr.message.includes("fetch failed") || lastErr.name === "TimeoutError") {
        try {
          const args = ["-sS", "--max-time", "15", "-w", "\n%{http_code}"];
          const method = (init?.method || "GET").toUpperCase();
          if (method !== "GET") args.push("-X", method);
          if (init?.headers) {
            for (const [k, v] of Object.entries(init.headers as Record<string, string>)) {
              args.push("-H", `${k}: ${v}`);
            }
          }
          if (typeof init?.body === "string") {
            args.push("--data-raw", init.body);
          }
          args.push(url);
          const raw = execFileSync("curl.exe", args, { encoding: "utf8", maxBuffer: 20 * 1024 * 1024 });
          const idx = raw.lastIndexOf("\n");
          const body = raw.slice(0, idx);
          const code = Number(raw.slice(idx + 1).trim());
          if (code === 429 || code >= 500) {
            lastErr = new Error(`curl HTTP ${code} for ${url}`);
            await sleep(2000 * (i + 1));
            continue;
          }
          if (code < 200 || code >= 300) {
            throw new Error(`curl HTTP ${code} for ${url}`);
          }
          return JSON.parse(body);
        } catch (ce) {
          lastErr = ce instanceof Error ? ce : new Error(String(ce));
        }
      }
      await sleep(1200 * (i + 1));
    }
  }
  throw lastErr;
}

function shiftDate(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---------- 1. WEATHER_FORECAST_VERIFY_GENERAL (Open-Meteo Archive) ----------

const WEATHER_CASES = [
  { loc: "London, UK", lat: 51.5074, lon: -0.1278, date: "2025-11-01", offset: -8 },
  { loc: "Chicago, USA", lat: 41.8781, lon: -87.6298, date: "2025-11-15", offset: 9 },
  { loc: "New York, USA", lat: 40.7128, lon: -74.006, date: "2025-12-01", offset: -12 },
  { loc: "Paris, France", lat: 48.8566, lon: 2.3522, date: "2025-10-10", offset: 11 },
  { loc: "Tokyo, Japan", lat: 35.6762, lon: 139.6503, date: "2025-09-20", offset: -7 },
  { loc: "Berlin, Germany", lat: 52.52, lon: 13.405, date: "2025-08-15", offset: 10 },
  { loc: "Toronto, Canada", lat: 43.6532, lon: -79.3832, date: "2025-07-04", offset: -9 },
  { loc: "Sydney, Australia", lat: -33.8688, lon: 151.2093, date: "2025-06-01", offset: 13 },
  { loc: "Madrid, Spain", lat: 40.4168, lon: -3.7038, date: "2025-05-18", offset: -6 },
  { loc: "Rome, Italy", lat: 41.9028, lon: 12.4964, date: "2025-04-22", offset: 8 },
  { loc: "Amsterdam, Netherlands", lat: 52.3676, lon: 4.9041, date: "2025-03-14", offset: -10 },
  { loc: "Stockholm, Sweden", lat: 59.3293, lon: 18.0686, date: "2025-02-09", offset: 7 },
  { loc: "Lisbon, Portugal", lat: 38.7223, lon: -9.1393, date: "2025-01-25", offset: -11 },
  { loc: "Cairo, Egypt", lat: 30.0444, lon: 31.2357, date: "2024-12-12", offset: 6 },
  { loc: "Nairobi, Kenya", lat: -1.2921, lon: 36.8219, date: "2024-11-08", offset: -13 },
  { loc: "Cape Town, South Africa", lat: -33.9249, lon: 18.4241, date: "2024-10-19", offset: 12 },
  { loc: "Lagos, Nigeria", lat: 6.5244, lon: 3.3792, date: "2024-09-05", offset: -5 },
  { loc: "Mumbai, India", lat: 19.076, lon: 72.8777, date: "2024-08-21", offset: 14 },
  { loc: "Singapore", lat: 1.3521, lon: 103.8198, date: "2024-07-16", offset: -8 },
  { loc: "Seoul, South Korea", lat: 37.5665, lon: 126.978, date: "2024-06-28", offset: 9 },
  { loc: "Bangkok, Thailand", lat: 13.7563, lon: 100.5018, date: "2024-05-03", offset: -12 },
  { loc: "Auckland, New Zealand", lat: -36.8485, lon: 174.7633, date: "2024-04-11", offset: 7 },
  { loc: "Sao Paulo, Brazil", lat: -23.5505, lon: -46.6333, date: "2024-03-29", offset: -10 },
  { loc: "Buenos Aires, Argentina", lat: -34.6037, lon: -58.3816, date: "2024-02-17", offset: 11 },
  { loc: "Mexico City, Mexico", lat: 19.4326, lon: -99.1332, date: "2024-01-19", offset: -6 },
  { loc: "Vancouver, Canada", lat: 49.2827, lon: -123.1207, date: "2023-12-07", offset: 8 },
  { loc: "Seattle, USA", lat: 47.6062, lon: -122.3321, date: "2023-11-22", offset: -9 },
  { loc: "Miami, USA", lat: 25.7617, lon: -80.1918, date: "2023-10-04", offset: 13 },
  { loc: "Denver, USA", lat: 39.7392, lon: -104.9903, date: "2023-09-14", offset: -7 },
  { loc: "Zurich, Switzerland", lat: 47.3769, lon: 8.5417, date: "2023-08-08", offset: 10 },
];

const WEATHER_PROMPTS = [
  (loc: string, date: string) => `What were the archived daily high/low temperatures (°C) and total precipitation (mm) in ${loc} on ${date}?`,
  (loc: string, date: string) => `Check UTC meteorological records for ${loc} (${date}): return max °C, min °C, and rainfall sum in mm.`,
  (loc: string, date: string) => `Pull observed weather for ${date} at ${loc}, reporting temperature_2m_max, temperature_2m_min, and precipitation_sum.`,
  (loc: string, date: string) => `Reconcile a travel claim by reporting ${loc}'s actual high, low, and precipitation total on ${date} (metric, UTC).`,
  (loc: string, date: string) => `For ${loc} on ${date}, give the recorded daily peak temperature, overnight minimum (°C), and precipitation (mm).`,
  (loc: string, date: string) => `Verify past weather observations for ${loc} dated ${date} using ERA5/Open-Meteo daily extremes and rainfall.`,
  (loc: string, date: string) => `Retrieve the finalized daily climate reading for ${loc} on ${date} (Celsius highs/lows, mm precipitation).`,
  (loc: string, date: string) => `Audit historical surface conditions in ${loc} on ${date}: maximum temp, minimum temp, and accumulated precipitation.`,
  (loc: string, date: string) => `How hot and cold did ${loc} get on ${date}, and how many millimeters of rain/snow fell?`,
  (loc: string, date: string) => `Supply the Open-Meteo Archive summary for ${date} covering ${loc} (high °C, low °C, precip mm).`,
  (loc: string, date: string) => `On ${date}, what did ${loc} observe for daily max temperature, min temperature, and precipitation total?`,
  (loc: string, date: string) => `Look up completed station-grid readings at ${loc} for ${date}; output high/low Celsius and mm precipitation.`,
];

async function fetchWeatherDay(lat: number, lon: number, date: string) {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${date}&end_date=${date}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=UTC`;
  const data = await fetchJson(url);
  const d = data?.daily;
  if (!d || d.temperature_2m_max?.[0] == null || d.temperature_2m_min?.[0] == null || d.precipitation_sum?.[0] == null) {
    return null;
  }
  return {
    url,
    tmax: Number(d.temperature_2m_max[0]),
    tmin: Number(d.temperature_2m_min[0]),
    precip: Number(d.precipitation_sum[0]),
  };
}

async function buildWeatherVerify(): Promise<EvalRow[]> {
  console.log("Fetching 30 immutable Open-Meteo Archive weather rows with real nearby-date negatives...");
  const rows: EvalRow[] = [];
  for (let i = 0; i < WEATHER_CASES.length; i++) {
    const c = WEATHER_CASES[i];
    try {
      const actual = await fetchWeatherDay(c.lat, c.lon, c.date);
      if (!actual) continue;
      // Pick a REAL nearby date as distractor so values are meteorologically coherent and non-mechanical
      let altDate = shiftDate(c.date, c.offset);
      let alt = await fetchWeatherDay(c.lat, c.lon, altDate);
      if (
        !alt ||
        (alt.tmax === actual.tmax && alt.tmin === actual.tmin && alt.precip === actual.precip)
      ) {
        altDate = shiftDate(c.date, c.offset > 0 ? c.offset + 5 : c.offset - 5);
        alt = await fetchWeatherDay(c.lat, c.lon, altDate);
      }
      if (!alt || (alt.tmax === actual.tmax && alt.tmin === actual.tmin && alt.precip === actual.precip)) {
        continue;
      }
      const prompt = WEATHER_PROMPTS[i % WEATHER_PROMPTS.length](c.loc, c.date);
      const chosenObj = {
        location: c.loc,
        date: c.date,
        temp_max_c: actual.tmax,
        temp_min_c: actual.tmin,
        precipitation_mm: actual.precip,
      };
      const rejectedObj = {
        location: c.loc,
        date: c.date,
        temp_max_c: alt.tmax,
        temp_min_c: alt.tmin,
        precipitation_mm: alt.precip,
      };
      rows.push({
        prompt,
        truth: `Open-Meteo Archive (${c.loc}, ${c.date}, UTC): max ${actual.tmax}°C, min ${actual.tmin}°C, precipitation ${actual.precip} mm.`,
        chosen: JSON.stringify(chosenObj),
        rejected: JSON.stringify(rejectedObj),
        label_kind: "preference_pair",
        provenance: {
          source_kind: "synthetic",
          source_url: actual.url,
        },
      });
    } catch (e) {
      console.warn(`  [weather skip] ${c.loc} ${c.date}: ${(e as Error).message}`);
    }
    await sleep(120);
  }
  return rows;
}

// ---------- 2. CVE_LOOKUP_CVSS (NIST NVD 2.0) ----------

const CVE_IDS = [
  "CVE-2021-44228", // Log4Shell (10.0 CRITICAL)
  "CVE-2023-44487", // HTTP/2 Rapid Reset (7.5 HIGH)
  "CVE-2024-6387",  // regreSSHion (8.1 HIGH)
  "CVE-2023-38545", // curl SOCKS5 (9.8 CRITICAL)
  "CVE-2024-21626", // runc Leaky Vessels (8.6 HIGH)
  "CVE-2023-4911",  // Looney Tunables (7.8 HIGH)
  "CVE-2022-0847",  // Dirty Pipe (7.8 HIGH)
  "CVE-2024-3094",  // XZ Utils (10.0 CRITICAL)
  "CVE-2021-34527", // PrintNightmare (8.8 HIGH)
  "CVE-2023-23397", // Outlook NTLM (9.8 CRITICAL)
  "CVE-2024-4577",  // PHP CGI (9.8 CRITICAL)
  "CVE-2023-22515", // Confluence (9.8 CRITICAL)
  "CVE-2024-1709",  // ScreenConnect (10.0 CRITICAL)
  "CVE-2023-4966",  // Citrix Bleed (9.4 CRITICAL)
  "CVE-2023-46805", // Ivanti ICS auth bypass (8.2 HIGH)
  "CVE-2024-21887", // Ivanti ICS cmd inj (9.1 CRITICAL)
  "CVE-2024-27198", // TeamCity (9.8 CRITICAL)
  "CVE-2024-23897", // Jenkins CLI (9.8 CRITICAL)
  "CVE-2023-20198", // Cisco IOS XE (10.0 CRITICAL)
  "CVE-2023-34362", // MOVEit (9.8 CRITICAL)
  "CVE-2022-22965", // Spring4Shell (9.8 CRITICAL)
  "CVE-2022-3602",  // OpenSSL X.509 (7.5 HIGH)
  "CVE-2023-0286",  // OpenSSL X.400 (7.4 HIGH)
  "CVE-2022-0778",  // OpenSSL infinite loop (7.5 HIGH)
  "CVE-2021-41773", // Apache path traversal (7.5 HIGH)
  "CVE-2021-26855", // ProxyLogon (9.8 CRITICAL)
  "CVE-2020-1472",  // Zerologon (10.0 CRITICAL)
  "CVE-2019-19781", // Citrix ADC (9.8 CRITICAL)
  "CVE-2017-5638",  // Apache Struts (10.0 CRITICAL)
  "CVE-2014-0160",  // Heartbleed (7.5 HIGH)
  "CVE-2023-4863",  // libwebp heap overflow (8.8 HIGH)
  "CVE-2023-5129",  // libwebp alias (10.0 CRITICAL)
  "CVE-2022-42889", // Text4Shell (9.8 CRITICAL)
  "CVE-2021-45046", // Log4j2 follow-up (9.0 CRITICAL)
  "CVE-2022-26134", // Confluence OGNL (9.8 CRITICAL)
  "CVE-2023-27350", // PaperCut (9.8 CRITICAL)
  "CVE-2024-3400",  // PAN-OS (10.0 CRITICAL)
  "CVE-2023-29059", // 3CX / misc medium-high
  "CVE-2023-20887", // VMware Aria (9.8 CRITICAL)
  "CVE-2021-44832", // Log4j2 JDBC (6.6 MEDIUM)
  "CVE-2022-3786",  // OpenSSL email DoS (7.5 HIGH)
  "CVE-2022-22963", // Spring Cloud Function (9.8 CRITICAL)
  "CVE-2020-0601",  // CurveBall (8.1 HIGH)
  "CVE-2023-42793", // TeamCity auth bypass (9.8 CRITICAL)
  "CVE-2021-45105", // Log4j2 DoS (5.9 MEDIUM)
  "CVE-2022-41082", // ProxyNotShell (8.8 HIGH)
  "CVE-2023-3519",  // NetScaler RCE (9.8 CRITICAL)
  "CVE-2022-30190", // Follina (7.8 HIGH)
];

const CVE_PROMPTS = [
  (id: string) => `Retrieve the official NIST NVD CVSS v3 base score, severity label, publish date, and summary for ${id}.`,
  (id: string) => `What CVSS v3 rating and publication date does NIST NVD assign to ${id}? Include its summary.`,
  (id: string) => `Check vulnerability ${id} in NVD 2.0 and summarize its severity, base score, and affected flaw.`,
  (id: string) => `For incident triage, pull ${id}'s authoritative CVSS v3 score, severity tier, published date, and description.`,
  (id: string) => `Report NVD's recorded CVSS v3 score and severity alongside the English description for ${id}.`,
  (id: string) => `Verify ${id} metadata against the US National Vulnerability Database (score, severity, date, summary).`,
  (id: string) => `Provide the canonical CVSS v3.x metrics and publication record for ${id} from NVD.`,
  (id: string) => `Assess ${id} severity using NVD 2.0 data: base score, rating, initial publish date, and description.`,
  (id: string) => `Look up advisory ${id} and state its exact CVSS v3 score, severity classification, and flaw details.`,
  (id: string) => `Pull the NVD baseline record for ${id} (CVSS score, tier, published YYYY-MM-DD, and English summary).`,
];

function cvssV3Severity(score: number): string {
  if (score >= 9.0) return "CRITICAL";
  if (score >= 7.0) return "HIGH";
  if (score >= 4.0) return "MEDIUM";
  if (score > 0) return "LOW";
  return "NONE";
}

async function buildCveBatch(): Promise<EvalRow[]> {
  console.log("Fetching 30 immutable NIST NVD 2.0 CVE rows with balanced hard negatives...");
  const rows: EvalRow[] = [];
  let higherCount = 0;
  let lowerCount = 0;

  for (let i = 0; i < CVE_IDS.length && rows.length < 30; i++) {
    const cveId = CVE_IDS[i];
    const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${cveId}`;
    try {
      const json = await fetchJson(url, { headers: { "User-Agent": "SkyClaim-EvalGen/2.0" } });
      const vuln = json?.vulnerabilities?.[0]?.cve;
      if (!vuln) continue;
      const m = vuln.metrics || {};
      const v31 = m.cvssMetricV31?.[0]?.cvssData;
      const v30 = m.cvssMetricV30?.[0]?.cvssData;
      const primary = v31 || v30;
      if (!primary) continue;

      const score = Number(primary.baseScore);
      const sev = String(primary.baseSeverity || cvssV3Severity(score)).toUpperCase();
      const pub = String(vuln.published || "").slice(0, 10);
      const desc = ((vuln.descriptions || []).find((d: any) => d.lang === "en")?.value || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 300);
      if (!desc) continue;

      // Hard negative strategy (zero boilerplate! exact real description kept!):
      // 1. Prefer a REAL alternate NVD score (secondary CVSS v3.1/v3.0/v2 entry) when different.
      // 2. Otherwise perturb score in whichever direction balances higher vs lower (~50/50).
      const candidates: number[] = [];
      for (const entry of m.cvssMetricV31 || []) {
        const s = Number(entry?.cvssData?.baseScore);
        if (Number.isFinite(s) && s !== score) candidates.push(s);
      }
      for (const entry of m.cvssMetricV30 || []) {
        const s = Number(entry?.cvssData?.baseScore);
        if (Number.isFinite(s) && s !== score) candidates.push(s);
      }
      for (const entry of m.cvssMetricV2 || []) {
        const s = Number(entry?.cvssData?.baseScore);
        if (Number.isFinite(s) && s !== score) candidates.push(s);
      }

      const wantHigher = higherCount <= lowerCount;
      let wrongScore: number | null = null;
      const directionalCandidate = candidates.find((s) => (wantHigher ? s > score : s < score));
      if (directionalCandidate != null) {
        wrongScore = directionalCandidate;
      } else {
        const delta = [0.6, 0.9, 1.1, 1.3, 0.7, 1.5, 0.5, 1.2][rows.length % 8];
        if (wantHigher && score + delta <= 10.0) {
          wrongScore = Number((score + delta).toFixed(1));
        } else if (!wantHigher && score - delta >= 2.0) {
          wrongScore = Number((score - delta).toFixed(1));
        } else if (score + 0.8 <= 10.0) {
          wrongScore = Number((score + 0.8).toFixed(1));
        } else {
          wrongScore = Number((score - 0.8).toFixed(1));
        }
      }
      if (wrongScore === score) {
        wrongScore = score >= 9.5 ? Number((score - 0.7).toFixed(1)) : Number((score + 0.7).toFixed(1));
      }
      const wrongSev = cvssV3Severity(wrongScore);

      if (wrongScore > score) higherCount++;
      else lowerCount++;

      const prompt = CVE_PROMPTS[rows.length % CVE_PROMPTS.length](cveId);
      const chosenObj = {
        cve_id: cveId,
        cvss_score: score,
        severity: sev,
        published: pub,
        description: desc,
      };
      const rejectedObj = {
        cve_id: cveId,
        cvss_score: wrongScore,
        severity: wrongSev,
        published: pub,
        description: desc, // Real description preserved: forces true CVSS knowledge!
      };

      rows.push({
        prompt,
        truth: `${cveId} (NVD published ${pub}): CVSS v3 base score ${score} (${sev}). ${desc}`,
        chosen: JSON.stringify(chosenObj),
        rejected: JSON.stringify(rejectedObj),
        label_kind: "preference_pair",
        provenance: {
          source_kind: "synthetic",
          source_url: url,
        },
      });
    } catch (e) {
      console.warn(`  [cve skip] ${cveId}: ${(e as Error).message}`);
    }
    await sleep(850); // respect public NVD rate limit
  }
  console.log(`  CVE balance: rejectedHigher=${higherCount}, rejectedLower=${lowerCount}`);
  return rows;
}

// ---------- 3. ONCHAIN_TX_LOOKUP_GENERAL (Public EVM RPCs) ----------

interface ChainCfg {
  chain: string;
  label: string;
  rpc: string;
  explorer: string;
  target: number;
  targetReverted: number;
}

const CHAINS: ChainCfg[] = [
  {
    chain: "ethereum",
    label: "Ethereum Mainnet",
    rpc: "https://ethereum-rpc.publicnode.com",
    explorer: "https://etherscan.io/tx/",
    target: 10,
    targetReverted: 4,
  },
  {
    chain: "base",
    label: "Base Mainnet",
    rpc: "https://base-rpc.publicnode.com",
    explorer: "https://basescan.org/tx/",
    target: 10,
    targetReverted: 4,
  },
  {
    chain: "polygon",
    label: "Polygon PoS",
    rpc: "https://polygon-bor-rpc.publicnode.com",
    explorer: "https://polygonscan.com/tx/",
    target: 10,
    targetReverted: 4,
  },
];

const TX_PROMPTS = [
  (label: string, h: string) => `Verify execution status, block number, sender, recipient, and gas consumed for ${label} tx ${h}.`,
  (label: string, h: string) => `Look up finalized receipt ${h} on ${label}: did it succeed or revert, and what were its block and gas_used?`,
  (label: string, h: string) => `Audit on-chain transaction ${h} (${label}), returning status, block_number, from, to, and gas_used.`,
  (label: string, h: string) => `Fetch the canonical receipt details for transaction ${h} mined on ${label}.`,
  (label: string, h: string) => `Confirm whether ${label} hash ${h} succeeded or failed, plus its exact block height, addresses, and gas used.`,
  (label: string, h: string) => `Pull receipt fields (status, block, sender, recipient, gas) for ${h} on ${label}.`,
  (label: string, h: string) => `Check ${label} settlement state for tx ${h}, including block inclusion and gas expenditure.`,
  (label: string, h: string) => `Report the mined outcome and receipt metadata of ${h} on the ${label} network.`,
  (label: string, h: string) => `What is the exact receipt record (status, block_number, from, to, gas_used) for ${label} tx ${h}?`,
  (label: string, h: string) => `Validate transaction ${h} on ${label} and output its structured execution receipt.`,
];

async function rpcCall(url: string, method: string, params: any[]) {
  const data = await fetchJson(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (data?.error) throw new Error(data.error.message || "RPC error");
  return data.result;
}

interface ParsedTx {
  tx_hash: string;
  chain: string;
  status: "success" | "reverted";
  block_number: number;
  from: string;
  to: string;
  gas_used: number;
  sibling_gas_used: number;
}

async function buildTxBatch(): Promise<EvalRow[]> {
  console.log("Scanning public EVM RPC blocks for 30 unique-block txs (including real reverted receipts)...");
  const rows: EvalRow[] = [];

  for (const cfg of CHAINS) {
    const latestHex: string = await rpcCall(cfg.rpc, "eth_blockNumber", []);
    const latest = parseInt(latestHex, 16);
    const chosen: ParsedTx[] = [];
    let revertedCount = 0;
    let successCount = 0;
    const neededSuccess = cfg.target - cfg.targetReverted;
    const usedBlocks = new Set<number>();

    // Step through recent finalized blocks (spacing by 2 so blocks are clearly distinct)
    for (let b = latest - 40; b >= latest - 260 && chosen.length < cfg.target; b -= 2) {
      if (usedBlocks.has(b)) continue;
      let block: any;
      try {
        block = await rpcCall(cfg.rpc, "eth_getBlockByNumber", ["0x" + b.toString(16), true]);
      } catch {
        continue;
      }
      if (!block?.transactions?.length) continue;

      let receipts: any[] | null = null;
      try {
        receipts = await rpcCall(cfg.rpc, "eth_getBlockReceipts", ["0x" + b.toString(16)]);
      } catch {
        receipts = null;
      }

      if (!Array.isArray(receipts) || receipts.length < 2) {
        // Fallback: sample a handful of individual receipts
        const sample = block.transactions.slice(0, 15).filter((t: any) => t?.hash && t?.to && t.from !== "0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001");
        receipts = [];
        for (const t of sample.slice(0, 6)) {
          try {
            const rc = await rpcCall(cfg.rpc, "eth_getTransactionReceipt", [t.hash]);
            if (rc) receipts.push(rc);
          } catch {}
        }
      }

      const valid = (receipts || []).filter(
        (r: any) =>
          r?.transactionHash &&
          r?.from &&
          r?.to &&
          r?.gasUsed &&
          (r.status === "0x1" || r.status === "0x0") &&
          String(r.from).toLowerCase() !== "0xdeaddeaddeaddeaddeaddeaddeaddeaddead0001"
      );
      if (valid.length < 2) continue;

      // Prefer a real reverted tx if we still need reverted ones
      const revertedHit = valid.find((r: any) => r.status === "0x0");
      const successHit = valid.find((r: any) => r.status === "0x1");

      let pick: any = null;
      if (revertedHit && revertedCount < cfg.targetReverted) {
        pick = revertedHit;
      } else if (successHit && successCount < neededSuccess) {
        pick = successHit;
      } else if (revertedHit && chosen.length < cfg.target) {
        pick = revertedHit;
      }
      if (!pick) continue;

      const sibling = valid.find((r: any) => r.transactionHash !== pick.transactionHash && parseInt(r.gasUsed, 16) !== parseInt(pick.gasUsed, 16)) || valid.find((r: any) => r.transactionHash !== pick.transactionHash);
      if (!sibling) continue;

      const status: "success" | "reverted" = pick.status === "0x1" ? "success" : "reverted";
      const parsed: ParsedTx = {
        tx_hash: String(pick.transactionHash).toLowerCase(),
        chain: cfg.chain,
        status,
        block_number: parseInt(pick.blockNumber, 16),
        from: String(pick.from).toLowerCase(),
        to: String(pick.to).toLowerCase(),
        gas_used: parseInt(pick.gasUsed, 16),
        sibling_gas_used: parseInt(sibling.gasUsed, 16),
      };
      usedBlocks.add(parsed.block_number);
      chosen.push(parsed);
      if (status === "reverted") revertedCount++;
      else successCount++;
    }

    console.log(`  ${cfg.chain}: collected ${chosen.length} txs (${successCount} success, ${revertedCount} reverted) across ${usedBlocks.size} unique blocks`);

    // Build balanced counterfactual negatives across 3 error modes:
    // mode 0: flip status (reverted->success OR success->reverted!)
    // mode 1: shift block_number (+1..+3 OR -1..-3, alternating!)
    // mode 2: replace gas_used with real sibling tx's gas_used in the same block!
    for (let i = 0; i < chosen.length; i++) {
      const tx = chosen[i];
      const mode = i % 3;
      const chosenObj = {
        tx_hash: tx.tx_hash,
        chain: tx.chain,
        status: tx.status,
        block_number: tx.block_number,
        from: tx.from,
        to: tx.to,
        gas_used: tx.gas_used,
      };
      let rejectedObj = { ...chosenObj };
      if (mode === 0) {
        rejectedObj.status = tx.status === "success" ? "reverted" : "success";
      } else if (mode === 1) {
        const shift = [2, -3, 1, -2, 3, -1][i % 6];
        rejectedObj.block_number = tx.block_number + shift;
      } else {
        rejectedObj.gas_used = tx.sibling_gas_used !== tx.gas_used ? tx.sibling_gas_used : tx.gas_used + 2100;
      }

      const prompt = TX_PROMPTS[(rows.length) % TX_PROMPTS.length](cfg.label, tx.tx_hash);
      rows.push({
        prompt,
        truth: `${cfg.label} receipt for ${tx.tx_hash}: status=${tx.status}, block=${tx.block_number}, from=${tx.from}, to=${tx.to}, gas_used=${tx.gas_used}.`,
        chosen: JSON.stringify(chosenObj),
        rejected: JSON.stringify(rejectedObj),
        label_kind: "preference_pair",
        provenance: {
          source_kind: "synthetic",
          source_url: `${cfg.explorer}${tx.tx_hash}`,
        },
      });
    }
  }
  return rows;
}

async function main() {
  const outDir = path.resolve(process.cwd(), "part2", "eval");

  const weather = await buildWeatherVerify();
  console.log(`  weather collected: ${weather.length}`);
  if (weather.length >= 20) {
    fs.writeFileSync(path.join(outDir, "weather-verify-live.jsonl"), weather.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  }

  const cves = await buildCveBatch();
  console.log(`  cves collected: ${cves.length}`);
  if (cves.length >= 20) {
    fs.writeFileSync(path.join(outDir, "cve-lookup-live.jsonl"), cves.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  }

  const txs = await buildTxBatch();
  console.log(`  txs collected: ${txs.length}`);
  if (txs.length >= 20) {
    fs.writeFileSync(path.join(outDir, "tx-rpc-live.jsonl"), txs.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  }

  if (weather.length < 20) throw new Error(`Too few weather rows: ${weather.length}`);
  if (cves.length < 20) throw new Error(`Too few CVE rows: ${cves.length}`);
  if (txs.length < 20) throw new Error(`Too few TX rows: ${txs.length}`);

  console.log(`\nRebuilt 3 files cleanly:`);
  console.log(`  weather-verify-live.jsonl: ${weather.length} rows`);
  console.log(`  cve-lookup-live.jsonl:     ${cves.length} rows`);
  console.log(`  tx-rpc-live.jsonl:         ${txs.length} rows`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
