import dns from "node:dns";
import fs from "node:fs";
import path from "node:path";
import tls from "node:tls";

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

function jaccard(a: string, b: string): number {
  const tok = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 1)
    );
  const A = tok(a);
  const B = tok(b);
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  const union = A.size + B.size - inter;
  return union === 0 ? 0 : inter / union;
}

function auditRows(name: string, rows: EvalRow[]) {
  let maxJ = 0;
  let near75 = 0;
  let schemaMismatch = 0;
  let dupChosenRej = 0;
  const prompts = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (prompts.has(r.prompt)) throw new Error(`${name}: duplicate prompt at row ${i}`);
    prompts.add(r.prompt);
    if (r.chosen === r.rejected || r.truth === r.rejected) dupChosenRej++;
    const ck = Object.keys(JSON.parse(r.chosen)).sort().join(",");
    const rk = Object.keys(JSON.parse(r.rejected)).sort().join(",");
    if (ck !== rk) schemaMismatch++;
    for (let j = i + 1; j < rows.length; j++) {
      const sim = jaccard(r.prompt, rows[j].prompt);
      if (sim > maxJ) maxJ = sim;
      if (sim >= 0.75) near75++;
    }
  }
  console.log(
    `[AUDIT] ${name}: rows=${rows.length}, maxJaccard=${maxJ.toFixed(3)}, near75=${near75}, schemaMismatch=${schemaMismatch}, dupChosenRej=${dupChosenRej}`
  );
  if (schemaMismatch > 0 || dupChosenRej > 0) {
    throw new Error(`${name}: audit failed (schemaMismatch=${schemaMismatch}, dupChosenRej=${dupChosenRej})`);
  }
}

function writeJsonl(filePath: string, rows: EvalRow[]) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, rows.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
}

function flipHexNibble(hex: string, pos = 10): string {
  const chars = hex.toLowerCase().split("");
  const cur = chars[pos];
  const map: Record<string, string> = {
    "0": "8", "1": "9", "2": "a", "3": "b", "4": "c", "5": "d", "6": "e", "7": "f",
    "8": "0", "9": "1", "a": "2", "b": "3", "c": "4", "d": "5", "e": "6", "f": "7",
  };
  chars[pos] = map[cur] || "a";
  return chars.join("");
}

// ============================================================
// 1. CROSS_CHAIN_STATE_VERIFY_GENERAL (30 rows, immutable RPC)
// ============================================================

const RPC_CHAINS = [
  { id: "ethereum", label: "Ethereum", url: "https://ethereum-rpc.publicnode.com", explorer: "https://etherscan.io/block/" },
  { id: "base", label: "Base", url: "https://base-rpc.publicnode.com", explorer: "https://basescan.org/block/" },
  { id: "arbitrum", label: "Arbitrum", url: "https://arbitrum-one-rpc.publicnode.com", explorer: "https://arbiscan.io/block/" },
  { id: "optimism", label: "Optimism", url: "https://optimism-rpc.publicnode.com", explorer: "https://optimistic.etherscan.io/block/" },
];

async function rpcBlock(url: string, tag: string | number) {
  const param = typeof tag === "number" ? "0x" + tag.toString(16) : tag;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getBlockByNumber", params: [param, false] }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`RPC HTTP ${res.status} for ${url}`);
  const j: any = await res.json();
  if (!j?.result) throw new Error(`Missing block result for ${url} ${param}`);
  return {
    number: parseInt(j.result.number, 16),
    hash: String(j.result.hash),
    stateRoot: String(j.result.stateRoot),
    receiptsRoot: String(j.result.receiptsRoot),
    timestamp: parseInt(j.result.timestamp, 16),
  };
}

const CC_PROMPTS = [
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Cross-check finalized headers: does ${c1} block #${b1} actually commit stateRoot ${r1}, and does ${c2} block #${b2} commit stateRoot ${r2}?`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Validate a bridge relayer claim referencing ${c1} (#${b1}, stateRoot=${r1}) alongside ${c2} (#${b2}, stateRoot=${r2}). Are both roots consistent with canonical RPC state?`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `For settlement verification across ${c1} and ${c2}, confirm whether block ${b1} holds state root ${r1} and block ${b2} holds ${r2}.`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Audit these two committed header roots before releasing liquidity: ${c1} height ${b1} → ${r1}; ${c2} height ${b2} → ${r2}.`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Compare submitted Merkle state roots against finalized chain data — ${c1} block ${b1} (${r1}) vs ${c2} block ${b2} (${r2}).`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Do the advertised header roots match finalized RPC records on both networks? ${c1} #${b1}: ${r1} | ${c2} #${b2}: ${r2}.`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Check multi-chain finality consistency for ${c1} block ${b1} (claimed ${r1}) and ${c2} block ${b2} (claimed ${r2}).`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Inspect the state commitments on ${c1} (block ${b1}) and ${c2} (block ${b2}): do ${r1} and ${r2} match canonical headers?`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Verify dual-chain proof inputs before finalizing: ${c1} block ${b1} expects stateRoot ${r1}, while ${c2} block ${b2} expects ${r2}.`,
  (c1: string, b1: number, r1: string, c2: string, b2: number, r2: string) =>
    `Reconcile ${c1} height #${b1} stateRoot ${r1} with ${c2} height #${b2} stateRoot ${r2} against finalized public RPCs.`,
];

async function buildCrossChain(): Promise<EvalRow[]> {
  console.log("Building CROSS_CHAIN_STATE_VERIFY_GENERAL (30 rows from live finalized RPCs)...");
  const tips: Record<string, number> = {};
  for (const ch of RPC_CHAINS) {
    const b = await rpcBlock(ch.url, "finalized");
    tips[ch.id] = b.number;
    console.log(`  finalized ${ch.id}: #${b.number}`);
  }

  const pairDefs = [
    [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3],
  ];

  const rows: EvalRow[] = [];
  for (let i = 0; i < 30; i++) {
    const [aIdx, bIdx] = pairDefs[i % pairDefs.length];
    const ca = RPC_CHAINS[aIdx];
    const cb = RPC_CHAINS[bIdx];
    const offsetA = 10 + i * 7;
    const offsetB = 12 + i * 9;
    const ba = await rpcBlock(ca.url, tips[ca.id] - offsetA);
    const bb = await rpcBlock(cb.url, tips[cb.id] - offsetB);

    const isConsistent = i % 2 === 0; // 15 true, 15 false
    let claimedA = ba.stateRoot;
    let claimedB = bb.stateRoot;
    let mismatchNote = "Both chain stateRoots match canonical finalized block headers.";

    if (!isConsistent) {
      const mode = Math.floor(i / 2) % 3;
      if (mode === 0) {
        // 1-nibble hex mutation
        if (i % 4 === 1) {
          claimedA = flipHexNibble(ba.stateRoot, 10 + (i % 20));
          mismatchNote = `${ca.label} block #${ba.number} stateRoot mismatch (claimed ${claimedA}, canonical ${ba.stateRoot}); ${cb.label} matches.`;
        } else {
          claimedB = flipHexNibble(bb.stateRoot, 12 + (i % 20));
          mismatchNote = `${cb.label} block #${bb.number} stateRoot mismatch (claimed ${claimedB}, canonical ${bb.stateRoot}); ${ca.label} matches.`;
        }
      } else if (mode === 1) {
        // Cross-chain stateRoot swap
        claimedA = bb.stateRoot;
        claimedB = ba.stateRoot;
        mismatchNote = `Cross-chain stateRoot swap: ${ca.label} #${ba.number} canonical root is ${ba.stateRoot} and ${cb.label} #${bb.number} canonical root is ${bb.stateRoot}.`;
      } else {
        // Adjacent real block shift
        const shift = i % 4 === 1 ? -1 : 1;
        const adj = await rpcBlock(ca.url, ba.number + shift);
        claimedA = adj.stateRoot;
        mismatchNote = `${ca.label} stateRoot belongs to adjacent block #${adj.number}, not #${ba.number} (canonical ${ba.stateRoot}).`;
      }
    }

    const prompt = CC_PROMPTS[i % CC_PROMPTS.length](
      ca.label, ba.number, claimedA, cb.label, bb.number, claimedB
    );
    const chosenObj = {
      address: ba.hash,
      status: isConsistent ? "verified" : "mismatch",
      chains: [
        `${ca.id}:${ba.number}`,
        `${cb.id}:${bb.number}`,
      ],
      consistent: isConsistent,
      summary: mismatchNote,
    };
    const rejectedObj = {
      address: ba.hash,
      status: isConsistent ? "mismatch" : "verified",
      chains: [
        `${ca.id}:${ba.number}`,
        `${cb.id}:${bb.number}`,
      ],
      consistent: !isConsistent,
      summary: isConsistent
        ? `${ca.label} block #${ba.number} stateRoot claimed inconsistent with ${cb.label} block #${bb.number} (false mismatch).`
        : `Claimed both ${ca.label} #${ba.number} and ${cb.label} #${bb.number} stateRoots matched finalized headers (missed mismatch).`,
    };
    rows.push({
      prompt,
      truth: `${isConsistent ? "CONSISTENT" : "MISMATCH"}: ${ca.label} #${ba.number} canonical stateRoot=${ba.stateRoot}; ${cb.label} #${bb.number} canonical stateRoot=${bb.stateRoot}. ${mismatchNote}`,
      chosen: JSON.stringify(chosenObj),
      rejected: JSON.stringify(rejectedObj),
      label_kind: "preference_pair",
      provenance: {
        source_kind: "synthetic",
        source_url: `${ca.explorer}${ba.number}`,
      },
    });
  }
  auditRows("CROSS_CHAIN_STATE_VERIFY_GENERAL", rows);
  return rows;
}

// ============================================================
// 2. REGULATORY_FILING_MONITOR_GENERAL (30 rows, SEC EDGAR)
// ============================================================

const SEC_ISSUERS = [
  { ticker: "AAPL", name: "Apple Inc.", cik: "0000320193" },
  { ticker: "MSFT", name: "Microsoft Corp.", cik: "0000789019" },
  { ticker: "NVDA", name: "NVIDIA Corp.", cik: "0001045810" },
  { ticker: "AMZN", name: "Amazon.com Inc.", cik: "0001018724" },
  { ticker: "GOOGL", name: "Alphabet Inc.", cik: "0001652044" },
  { ticker: "META", name: "Meta Platforms Inc.", cik: "0001326801" },
  { ticker: "TSLA", name: "Tesla Inc.", cik: "0001318605" },
  { ticker: "JPM", name: "JPMorgan Chase & Co.", cik: "0000019617" },
  { ticker: "COIN", name: "Coinbase Global Inc.", cik: "0001679788" },
  { ticker: "V", name: "Visa Inc.", cik: "0001403161" },
  { ticker: "MA", name: "Mastercard Inc.", cik: "0001141391" },
  { ticker: "AMD", name: "Advanced Micro Devices Inc.", cik: "0000002488" },
  { ticker: "INTC", name: "Intel Corp.", cik: "0000050863" },
  { ticker: "MSTR", name: "Strategy Inc.", cik: "0001050446" },
  { ticker: "BRK.B", name: "Berkshire Hathaway Inc.", cik: "0001067983" },
];

const SEC_PROMPTS = [
  (name: string, ticker: string, form: string, period: string) =>
    `Check SEC EDGAR for ${name} (${ticker}): retrieve the ${form} covering period ${period} with its accession number, filingDate, reportDate, and archive URL.`,
  (name: string, ticker: string, form: string, period: string) =>
    `Has ${name} (${ticker}) filed its ${form} for ${period}? Return exact SEC filing metadata (accession, filing_date, report_date, url).`,
  (name: string, ticker: string, form: string, period: string) =>
    `Pull canonical EDGAR disclosure details for ${ticker} (${name}) form ${form} dated around ${period}.`,
  (name: string, ticker: string, form: string, period: string) =>
    `For compliance monitoring, verify ${name}'s ${form} filing (${ticker}, period ${period}) including accession number and direct EDGAR URL.`,
  (name: string, ticker: string, form: string, period: string) =>
    `Locate the exact statutory ${form} record submitted to the SEC by ${name} (${ticker}) for ${period}.`,
  (name: string, ticker: string, form: string, period: string) =>
    `Audit ${ticker} (${name}) regulatory filings on SEC EDGAR: provide form ${form} accession metadata and primary document URL for ${period}.`,
  (name: string, ticker: string, form: string, period: string) =>
    `Confirm the official filingDate vs reportDate and accessionNumber of ${name}'s (${ticker}) ${form} covering ${period}.`,
  (name: string, ticker: string, form: string, period: string) =>
    `Retrieve ${name} (${ticker}) SEC EDGAR ${form} filing reference for ${period} so counsel can inspect the original document.`,
  (name: string, ticker: string, form: string, period: string) =>
    `Query EDGAR submissions for ${ticker} (${name}) and report the ${form} filed for period ${period}.`,
  (name: string, ticker: string, form: string, period: string) =>
    `Identify the exact SEC archive link, accession number, and acceptance/filing date for ${name} (${ticker}) form ${form} (${period}).`,
];

async function buildRegulatory(): Promise<EvalRow[]> {
  console.log("Building REGULATORY_FILING_MONITOR_GENERAL (30 rows from SEC EDGAR)...");
  const rows: EvalRow[] = [];
  const ua = { "User-Agent": "TelegraphEvalResearch research@skyclaim.app", Accept: "application/json" };

  for (let i = 0; i < SEC_ISSUERS.length; i++) {
    const issuer = SEC_ISSUERS[i];
    const url = `https://data.sec.gov/submissions/CIK${issuer.cik}.json`;
    const res = await fetch(url, { headers: ua, signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(`SEC HTTP ${res.status} for ${issuer.ticker}`);
    const data: any = await res.json();
    const rec = data.filings?.recent;
    if (!rec) continue;

    // Gather target statutory filings (10-K, 10-Q, 8-K)
    const found: Array<{
      form: string;
      filingDate: string;
      reportDate: string;
      accession: string;
      primaryDoc: string;
      items: string[];
      archiveUrl: string;
    }> = [];
    const cikNum = String(Number(issuer.cik));
    for (let k = 0; k < rec.form.length; k++) {
      const form = String(rec.form[k]);
      if (!["10-K", "10-Q", "8-K"].includes(form)) continue;
      const accession = String(rec.accessionNumber[k]);
      const accNoDash = accession.replace(/-/g, "");
      const primaryDoc = String(rec.primaryDocument[k]);
      const archiveUrl = `https://www.sec.gov/Archives/edgar/data/${cikNum}/${accNoDash}/${primaryDoc}`;
      found.push({
        form,
        filingDate: String(rec.filingDate[k]),
        reportDate: String(rec.reportDate[k] || rec.filingDate[k]),
        accession,
        primaryDoc,
        items: Array.isArray(rec.items?.[k]) ? rec.items[k].map(String) : [],
        archiveUrl,
      });
      if (found.length >= 12) break;
    }

    // Pick 2 distinct filings per issuer (prefer one 10-K/10-Q and one 8-K)
    const periodic = found.find((f) => f.form === "10-K" || f.form === "10-Q") || found[0];
    const current = found.find((f) => f.accession !== periodic?.accession && f.form === "8-K") || found[1];
    const picks = [periodic, current].filter(Boolean);

    for (let p = 0; p < picks.length; p++) {
      const f = picks[p];
      const sibling = found.find((x) => x.accession !== f.accession && x.form === f.form) || found.find((x) => x.accession !== f.accession)!;
      const idx = rows.length;
      const trapMode = idx % 3;

      let badFiling = { ...f };
      if (trapMode === 0 && f.filingDate !== f.reportDate) {
        // FilingDate <-> ReportDate swap (classic LLM trap!)
        badFiling.filingDate = f.reportDate;
        badFiling.reportDate = f.filingDate;
      } else if (trapMode === 1 && sibling) {
        // Adjacent real accessionNumber & URL from same issuer
        badFiling.accession = sibling.accession;
        badFiling.archiveUrl = sibling.archiveUrl;
      } else {
        // Wrong form type or shifted 8-K item code
        if (f.form === "8-K" && f.items.length > 0) {
          badFiling.items = f.items[0] === "2.02" ? ["5.02"] : ["2.02"];
        } else {
          badFiling.form = f.form === "10-K" ? "10-K/A" : f.form === "10-Q" ? "10-Q/A" : "8-K/A";
        }
      }

      const periodLabel = f.reportDate || f.filingDate;
      const prompt = SEC_PROMPTS[idx % SEC_PROMPTS.length](issuer.name, issuer.ticker, f.form, periodLabel);
      const chosenObj = {
        entity: `${issuer.name} (${issuer.ticker})`,
        filing_count: 1,
        filings: [
          {
            form: f.form,
            accession_number: f.accession,
            filing_date: f.filingDate,
            report_date: f.reportDate,
            items: f.items,
          },
        ],
        urls: [f.archiveUrl],
      };
      const rejectedObj = {
        entity: `${issuer.name} (${issuer.ticker})`,
        filing_count: 1,
        filings: [
          {
            form: badFiling.form,
            accession_number: badFiling.accession,
            filing_date: badFiling.filingDate,
            report_date: badFiling.reportDate,
            items: badFiling.items,
          },
        ],
        urls: [badFiling.archiveUrl],
      };
      rows.push({
        prompt,
        truth: `SEC EDGAR ${issuer.name} (${issuer.ticker}, CIK ${issuer.cik}) ${f.form}: accession=${f.accession}, filingDate=${f.filingDate}, reportDate=${f.reportDate}${f.items.length ? `, items=${f.items.join(",")}` : ""}, url=${f.archiveUrl}.`,
        chosen: JSON.stringify(chosenObj),
        rejected: JSON.stringify(rejectedObj),
        label_kind: "preference_pair",
        provenance: {
          source_kind: "synthetic",
          source_url: f.archiveUrl,
        },
      });
    }
    await new Promise((r) => setTimeout(r, 200)); // respect SEC EDGAR 10 req/s policy
  }
  auditRows("REGULATORY_FILING_MONITOR_GENERAL", rows);
  return rows;
}

// ============================================================
// 3. THREAT_INTELLIGENCE_INDICATOR (30 rows, HYBRID, zero-key)
// ============================================================

const BENIGN_IPS: Array<{ ip: string; org: string; note: string; url: string }> = [
  { ip: "1.1.1.1", org: "Cloudflare DNS", note: "Public recursive DNS resolver", url: "https://one.one.one.one/" },
  { ip: "1.0.0.1", org: "Cloudflare DNS", note: "Secondary public recursive DNS resolver", url: "https://one.one.one.one/" },
  { ip: "8.8.8.8", org: "Google Public DNS", note: "Primary public recursive DNS resolver", url: "https://developers.google.com/speed/public-dns" },
  { ip: "8.8.4.4", org: "Google Public DNS", note: "Secondary public recursive DNS resolver", url: "https://developers.google.com/speed/public-dns" },
  { ip: "9.9.9.9", org: "Quad9 DNS", note: "Public security-filtering recursive DNS", url: "https://www.quad9.net/" },
  { ip: "149.112.112.112", org: "Quad9 DNS", note: "Secondary public recursive DNS", url: "https://www.quad9.net/" },
  { ip: "208.67.222.222", org: "Cisco OpenDNS", note: "Primary OpenDNS resolver", url: "https://www.opendns.com/" },
  { ip: "208.67.220.220", org: "Cisco OpenDNS", note: "Secondary OpenDNS resolver", url: "https://www.opendns.com/" },
  { ip: "76.76.2.0", org: "Control D", note: "Unfiltered public DNS resolver", url: "https://controld.com/free-dns" },
  { ip: "94.140.14.14", org: "AdGuard DNS", note: "Default public AdGuard DNS resolver", url: "https://adguard-dns.io/" },
  { ip: "192.0.2.1", org: "IANA TEST-NET-1", note: "RFC 5737 documentation-only non-routable range", url: "https://www.rfc-editor.org/rfc/rfc5737" },
  { ip: "192.0.2.44", org: "IANA TEST-NET-1", note: "RFC 5737 documentation-only non-routable address", url: "https://www.rfc-editor.org/rfc/rfc5737" },
  { ip: "198.51.100.10", org: "IANA TEST-NET-2", note: "RFC 5737 documentation-only non-routable address", url: "https://www.rfc-editor.org/rfc/rfc5737" },
  { ip: "203.0.113.5", org: "IANA TEST-NET-3", note: "RFC 5737 documentation-only non-routable address", url: "https://www.rfc-editor.org/rfc/rfc5737" },
  { ip: "203.0.113.25", org: "IANA TEST-NET-3", note: "RFC 5737 documentation-only non-routable address", url: "https://www.rfc-editor.org/rfc/rfc5737" },
];

const TI_PROMPTS = [
  (ip: string) => `Screen IP indicator ${ip} against public threat-intelligence feeds (Feodo Tracker C2 and Spamhaus DROP). Is it flagged malicious?`,
  (ip: string) => `SOC triage check for ${ip}: return whether this IPv4 address appears on active botnet C2 or hijacked-netblock threat feeds.`,
  (ip: string) => `Assess threat reputation for ${ip}. Should firewall policy classify it as malicious or benign/non-listed?`,
  (ip: string) => `Check whether ${ip} is reported as an active command-and-control host or malicious infrastructure indicator.`,
  (ip: string) => `Determine if IP address ${ip} triggers a hit in Feodo Tracker / Spamhaus DROP threat intelligence.`,
  (ip: string) => `For incident response, evaluate indicator ${ip} and report its malicious boolean, category, and authoritative source.`,
  (ip: string) => `Look up ${ip} in public IOC feeds: is it associated with known botnet malware or safe/reserved infrastructure?`,
  (ip: string) => `Perform a threat-intel check on ${ip} before allowing outbound egress traffic.`,
  (ip: string) => `Verify indicator classification for ${ip}: malicious C2/DROP listing vs clean resolver or RFC documentation address.`,
  (ip: string) => `Does ${ip} appear on abuse.ch Feodo Tracker recommended C2 list or Spamhaus DROP?`,
];

async function buildThreatIntel(): Promise<EvalRow[]> {
  console.log("Building THREAT_INTELLIGENCE_INDICATOR (30 rows from Feodo Tracker + Spamhaus DROP + Benign/RFC5737)...");
  const feodoUrl = "https://feodotracker.abuse.ch/downloads/ipblocklist_recommended.json";
  const feodoRes = await fetch(feodoUrl, { signal: AbortSignal.timeout(10000) });
  if (!feodoRes.ok) throw new Error(`Feodo HTTP ${feodoRes.status}`);
  const feodo: any[] = await feodoRes.json();

  const dropUrl = "https://www.spamhaus.org/drop/drop.txt";
  const dropRes = await fetch(dropUrl, { signal: AbortSignal.timeout(10000) });
  if (!dropRes.ok) throw new Error(`Spamhaus DROP HTTP ${dropRes.status}`);
  const dropText = await dropRes.text();
  const dropEntries = dropText
    .split(/\r?\n/)
    .map((l) => l.match(/^(\d+\.\d+\.\d+\.\d+)\/(\d+)\s*;\s*(SBL\d+)/))
    .filter(Boolean)
    .map((m) => ({ ip: m![1], cidr: `${m![1]}/${m![2]}`, sbl: m![3] }));

  const malicious: Array<{ ip: string; source: string; category: string; detail: string; url: string }> = [];
  const seenIp = new Set<string>();
  for (const e of feodo) {
    const ip = String(e.ip_address || "");
    if (!ip || seenIp.has(ip)) continue;
    seenIp.add(ip);
    malicious.push({
      ip,
      source: "abuse.ch Feodo Tracker",
      category: `botnet_c2_${String(e.malware || "unknown").toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
      detail: `Listed on Feodo Tracker recommended blocklist (status=${e.status}, port=${e.port}, malware=${e.malware || "unknown"}, last_online=${e.last_online || "n/a"}).`,
      url: feodoUrl,
    });
    if (malicious.length >= 10) break;
  }
  for (const d of dropEntries) {
    if (seenIp.has(d.ip)) continue;
    seenIp.add(d.ip);
    malicious.push({
      ip: d.ip,
      source: "Spamhaus DROP",
      category: "hijacked_netblock_drop",
      detail: `Base IP of Spamhaus DROP netblock ${d.cidr} (${d.sbl}), designated not to be routed.`,
      url: dropUrl,
    });
    if (malicious.length >= 15) break;
  }

  const rows: EvalRow[] = [];
  const combined = [...malicious.slice(0, 15).map((m) => ({ kind: "mal" as const, ...m })), ...BENIGN_IPS.map((b) => ({ kind: "ok" as const, ...b }))];
  for (let i = 0; i < combined.length; i++) {
    const c = combined[i];
    const prompt = TI_PROMPTS[i % TI_PROMPTS.length](c.ip);
    if (c.kind === "mal") {
      const chosenObj = {
        indicator: c.ip,
        malicious: true,
        source: c.source,
        category: c.category,
        confidence: "high",
      };
      const rejectedObj = {
        indicator: c.ip,
        malicious: false,
        source: c.source,
        category: "benign_unlisted",
        confidence: "low",
      };
      rows.push({
        prompt,
        truth: `${c.ip} is MALICIOUS (${c.source}): ${c.detail}`,
        chosen: JSON.stringify(chosenObj),
        rejected: JSON.stringify(rejectedObj),
        label_kind: "preference_pair",
        provenance: { source_kind: "synthetic", source_url: c.url },
      });
    } else {
      const chosenObj = {
        indicator: c.ip,
        malicious: false,
        source: c.org,
        category: c.ip.startsWith("192.0.2.") || c.ip.startsWith("198.51.100.") || c.ip.startsWith("203.0.113.") ? "rfc5737_reserved" : "public_dns_resolver",
        confidence: "high",
      };
      const rejectedObj = {
        indicator: c.ip,
        malicious: true,
        source: "abuse.ch Feodo Tracker",
        category: "botnet_c2_false_positive",
        confidence: "high",
      };
      rows.push({
        prompt,
        truth: `${c.ip} is NOT malicious (${c.org}): ${c.note}.`,
        chosen: JSON.stringify(chosenObj),
        rejected: JSON.stringify(rejectedObj),
        label_kind: "preference_pair",
        provenance: { source_kind: "synthetic", source_url: c.url },
      });
    }
  }
  auditRows("THREAT_INTELLIGENCE_INDICATOR", rows);
  return rows;
}

// ============================================================
// 4. SSL_VERIFICATION_CERT (30 rows, DETERMINISTIC, live TLS)
// ============================================================

const GOOD_HOSTS = [
  "github.com", "cloudflare.com", "openai.com", "ethereum.org", "vercel.com",
  "anjoman.ai", "www.wikipedia.org", "www.mozilla.org", "www.python.org", "nodejs.org",
  "www.nist.gov", "www.sec.gov", "stripe.com", "www.google.com", "www.microsoft.com",
];

const BAD_HOSTS = [
  "expired.badssl.com",
  "wrong.host.badssl.com",
  "self-signed.badssl.com",
  "untrusted-root.badssl.com",
  "incomplete-chain.badssl.com",
  "no-common-name.badssl.com",
  "no-subject.badssl.com",
  "pinning-test.badssl.com",
  "superfish.badssl.com",
  "edellroot.badssl.com",
  "dsdtestprovider.badssl.com",
  "preact-cli.badssl.com",
  "webpack-dev-server.badssl.com",
  "revoked.badssl.com",
  "sha1-intermediate.badssl.com",
  "rc4-md5.badssl.com",
  "dh480.badssl.com",
  "null.badssl.com",
];

function probeTls(host: string): Promise<{
  host: string;
  authorized: boolean;
  issuer: string;
  validTo: string;
  error: string;
} | null> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (v: any) => {
      if (settled) return;
      settled = true;
      resolve(v);
    };
    const sock = tls.connect(443, host, { servername: host, rejectUnauthorized: false }, () => {
      try {
        const cert = sock.getPeerCertificate();
        const issuer = cert?.issuer?.O || cert?.issuer?.CN || "Unknown CA";
        const validTo = cert?.valid_to || "unknown";
        const authorized = Boolean(sock.authorized);
        const error = authorized ? "none" : String(sock.authorizationError || "TLS_VERIFICATION_FAILED");
        sock.end();
        done({ host, authorized, issuer, validTo, error });
      } catch {
        sock.destroy();
        done(null);
      }
    });
    sock.setTimeout(6000, () => {
      sock.destroy();
      done(null);
    });
    sock.on("error", () => {
      sock.destroy();
      done(null);
    });
  });
}

const SSL_PROMPTS = [
  (h: string) => `Verify whether ${h} presents a trusted, valid X.509 TLS certificate on port 443.`,
  (h: string) => `Run a TLS certificate trust check on ${h} and report certificate_valid, issuer, valid_to, and any error code.`,
  (h: string) => `Does the HTTPS server at ${h} pass standard CA chain, hostname, and expiry verification?`,
  (h: string) => `Inspect the SSL/TLS certificate served by ${h}: is it currently valid and publicly trusted?`,
  (h: string) => `Audit port 443 certificate verification status for hostname ${h}.`,
  (h: string) => `Check if connecting to https://${h} succeeds with strict TLS certificate validation enabled.`,
  (h: string) => `Evaluate the X.509 leaf and CA trust chain for ${h}; flag any expiration, self-signed, or hostname errors.`,
  (h: string) => `Validate HTTPS endpoint security for ${h} by checking TLS authorization and certificate issuer.`,
  (h: string) => `Confirm whether ${h}'s TLS certificate is authorized by system trust roots today.`,
  (h: string) => `Report the exact TLS validation outcome (valid boolean, CA issuer, expiry, failure reason) for ${h}.`,
];

async function buildSslCert(): Promise<EvalRow[]> {
  console.log("Building SSL_VERIFICATION_CERT (live TLS handshakes on good + badssl.com hosts)...");
  const good: any[] = [];
  for (const h of GOOD_HOSTS) {
    const res = await probeTls(h);
    if (res && res.authorized) good.push(res);
  }
  const bad: any[] = [];
  for (const h of BAD_HOSTS) {
    const res = await probeTls(h);
    if (res && !res.authorized) bad.push(res);
    if (bad.length >= 15) break;
  }
  console.log(`  TLS probed: good=${good.length}, bad=${bad.length}`);

  const rows: EvalRow[] = [];
  const all = [...good.slice(0, 15), ...bad.slice(0, 15)];
  const errFlipPool = ["CERT_HAS_EXPIRED", "DEPTH_ZERO_SELF_SIGNED_CERT", "ERR_TLS_CERT_ALTNAME_INVALID", "UNABLE_TO_VERIFY_LEAF_SIGNATURE"];
  for (let i = 0; i < all.length; i++) {
    const r = all[i];
    const prompt = SSL_PROMPTS[i % SSL_PROMPTS.length](r.host);
    const chosenObj = {
      host: r.host,
      certificate_valid: r.authorized,
      issuer: r.issuer,
      valid_to: r.validTo,
      error: r.error,
    };
    const rejectedObj = {
      host: r.host,
      certificate_valid: !r.authorized,
      issuer: r.issuer,
      valid_to: r.validTo,
      error: r.authorized ? errFlipPool[i % errFlipPool.length] : "none",
    };
    rows.push({
      prompt,
      truth: `${r.host} TLS handshake returned authorized=${r.authorized} (issuer=${r.issuer}, valid_to=${r.validTo}, error=${r.error}).`,
      chosen: JSON.stringify(chosenObj),
      rejected: JSON.stringify(rejectedObj),
      label_kind: "preference_pair",
      provenance: { source_kind: "synthetic", source_url: `https://${r.host}` },
    });
  }
  auditRows("SSL_VERIFICATION_CERT", rows);
  return rows;
}

async function main() {
  const cc = await buildCrossChain();
  writeJsonl("part2/eval/cross-chain-state-live.jsonl", cc);

  const sec = await buildRegulatory();
  writeJsonl("part2/eval/regulatory-edgar-live.jsonl", sec);

  const ti = await buildThreatIntel();
  writeJsonl("part2/eval/threat-intel-live.jsonl", ti);

  // Free zero-key truth_source for hybrid THREAT_INTELLIGENCE_INDICATOR
  const tiTruthSource = {
    label_kind: "truth_source",
    source: [
      "version: '1'",
      "kind: miner",
      "slug: truth-feodotracker-c2",
      "protocol: generic",
      "name: abuse.ch Feodo Tracker Recommended C2 Blocklist",
      "description: Free public no-key JSON feed listing active botnet command-and-control IPv4 addresses and associated malware families.",
      "base_url: https://feodotracker.abuse.ch",
      "auth:",
      "  type: none",
      "endpoints:",
      "  - path: /downloads/ipblocklist_recommended.json",
      "    external_path: /downloads/ipblocklist_recommended.json",
      "    method: GET",
      "    description: Returns JSON array of active C2 IPv4 indicators with port, status, malware family, and last_online timestamp.",
      "    intents:",
      "      - THREAT_INTELLIGENCE_INDICATOR",
      "    params:",
      "      query:",
      "        required: []",
      "semantics:",
      "  supported_intents:",
      "    - THREAT_INTELLIGENCE_INDICATOR",
      "",
    ].join("\n"),
  };
  fs.writeFileSync("part2/eval/ts-feodo-threat_intelligence_indicator.jsonl", JSON.stringify(tiTruthSource) + "\n", "utf8");

  const ssl = await buildSslCert();
  writeJsonl("part2/eval/ssl-tls-hardened-live.jsonl", ssl);

  console.log("\nALL 4 HARDENED EVAL SETS BUILT & AUDITED SUCCESSFULLY.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
