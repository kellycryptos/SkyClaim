import fs from "node:fs";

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

function diversifyFile(
  filePath: string,
  name: string,
  makePrompt: (row: any, chosen: any, idx: number) => string
) {
  const lines = fs
    .readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows = lines.map((l, idx) => {
    const obj = JSON.parse(l);
    const chosen = JSON.parse(obj.chosen);
    obj.prompt = makePrompt(obj, chosen, idx);
    return obj;
  });

  // Strict audit
  let maxJ = 0;
  let near75 = 0;
  let schemaMismatch = 0;
  let dupChosenRej = 0;
  const seen = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (seen.has(r.prompt)) throw new Error(`${name}: duplicate prompt ${i}`);
    seen.add(r.prompt);
    if (r.chosen === r.rejected || r.truth === r.rejected) dupChosenRej++;
    const ck = Object.keys(JSON.parse(r.chosen)).sort().join(",");
    const rk = Object.keys(JSON.parse(r.rejected)).sort().join(",");
    if (ck !== rk) schemaMismatch++;
    for (let j = i + 1; j < rows.length; j++) {
      const s = jaccard(r.prompt, rows[j].prompt);
      if (s > maxJ) maxJ = s;
      if (s >= 0.75) {
        near75++;
        console.log(`  WARN ${name} (${i},${j}) J=${s.toFixed(3)}: "${r.prompt}" vs "${rows[j].prompt}"`);
      }
    }
  }
  fs.writeFileSync(filePath, rows.map((r) => JSON.stringify(r)).join("\n") + "\n", "utf8");
  console.log(`[FINAL AUDIT] ${name}: rows=${rows.length}, maxJaccard=${maxJ.toFixed(3)}, near75=${near75}, schemaMismatch=${schemaMismatch}, dupChosenRej=${dupChosenRej}`);
  if (near75 > 0 || schemaMismatch > 0 || dupChosenRej > 0) {
    throw new Error(`${name} failed strict audit`);
  }
}

// 30 distinct Regulatory EDGAR prompts
const REG_TEMPLATES = [
  (e: string, f: string, p: string) => `Fetch ${e}'s ${f} on SEC EDGAR for period ${p}, including accession number and archive link.`,
  (e: string, f: string, p: string) => `Did ${e} submit form ${f} covering ${p}? Report filing_date, report_date, accession, and URL.`,
  (e: string, f: string, p: string) => `Locate statutory ${f} disclosure for ${e} (${p}) inside the EDGAR registry.`,
  (e: string, f: string, p: string) => `Legal review needs ${e} form ${f} (${p}): return exact accession_number and filing link.`,
  (e: string, f: string, p: string) => `Pull authoritative acceptance/filing dates and EDGAR document URL for ${e}'s ${p} ${f}.`,
  (e: string, f: string, p: string) => `Verify whether ${e} filed ${f} around ${p}, distinguishing filingDate from reportDate.`,
  (e: string, f: string, p: string) => `Audit trail lookup: retrieve ${e} ${f} metadata (${p}) from data.sec.gov.`,
  (e: string, f: string, p: string) => `Provide SEC archive URI plus item codes (if any) for ${e} form ${f}, period ${p}.`,
  (e: string, f: string, p: string) => `What exact accession ID identifies ${e}'s ${f} covering ${p}?`,
  (e: string, f: string, p: string) => `Confirm regulatory submission details when ${e} reported ${f} for ${p}.`,
  (e: string, f: string, p: string) => `Extract official ${f} record fields for issuer ${e} (reporting date ${p}).`,
  (e: string, f: string, p: string) => `Compliance desk query: inspect ${e}'s ${f} filed for ${p} and link the primary filing.`,
  (e: string, f: string, p: string) => `Which EDGAR accession number and URL correspond to ${e} ${f} (${p})?`,
  (e: string, f: string, p: string) => `Check public issuer ${e} for statutory form ${f} tied to ${p}; output structured filing JSON.`,
  (e: string, f: string, p: string) => `Cross-reference ${e}'s SEC submission history to locate the ${f} covering ${p}.`,
  (e: string, f: string, p: string) => `Give me the direct sec.gov/Archives link and date pair for ${e} ${f} (${p}).`,
  (e: string, f: string, p: string) => `For due diligence, confirm form ${f} metadata published by ${e} for period ${p}.`,
  (e: string, f: string, p: string) => `Retrieve exact SEC accession, form code, and item list on ${e} ${f} (${p}).`,
  (e: string, f: string, p: string) => `Has EDGAR recorded ${e}'s ${f} for ${p}? Include filing_date and report_date.`,
  (e: string, f: string, p: string) => `Find the canonical federal disclosure (${f}, ${p}) submitted by ${e}.`,
  (e: string, f: string, p: string) => `Investor-relations audit: pin down ${e}'s ${f} accession and archive address (${p}).`,
  (e: string, f: string, p: string) => `Return verified ${f} registry metadata for ${e}, period ending or dated ${p}.`,
  (e: string, f: string, p: string) => `Monitor EDGAR feed for ${e} form ${f} (${p}) and cite exact accession/URL.`,
  (e: string, f: string, p: string) => `Counsel requested ${e}'s exact ${f} filing date versus report date for ${p}.`,
  (e: string, f: string, p: string) => `Identify the primary HTML document path under sec.gov for ${e} ${f} (${p}).`,
  (e: string, f: string, p: string) => `Look up statutory filing ${f} submitted by ${e} matching period ${p}.`,
  (e: string, f: string, p: string) => `Reconcile ${e}'s quarterly/event filing ${f} (${p}) against live SEC records.`,
  (e: string, f: string, p: string) => `Summarize filing count, dates, items, and archive link for ${e} ${f}, ${p}.`,
  (e: string, f: string, p: string) => `Supply the immutable EDGAR citation covering ${e}'s ${f} for ${p}.`,
  (e: string, f: string, p: string) => `Validate which exact accession belongs to ${e} form ${f} dated ${p}.`,
];

// 30 distinct Threat Intel prompts
const TI_TEMPLATES = [
  (ip: string) => `Is IPv4 ${ip} listed on Feodo Tracker botnet C2 or Spamhaus DROP?`,
  (ip: string) => `Firewall gate check: classify ${ip} as malicious or safe infrastructure.`,
  (ip: string) => `Evaluate threat-feed hits for indicator ${ip} before whitelisting egress.`,
  (ip: string) => `SOC analyst triage — does ${ip} show active malware C2 reputation?`,
  (ip: string) => `Screen outbound destination ${ip} against public abuse blocklists.`,
  (ip: string) => `Should our IDS raise an alert on traffic reaching ${ip}?`,
  (ip: string) => `Verify whether ${ip} belongs to hijacked netblocks or clean DNS/reserved space.`,
  (ip: string) => `Reputation verdict requested for host ${ip}: malicious boolean, category, source.`,
  (ip: string) => `Check public IOC intelligence covering ${ip} for botnet command infrastructure.`,
  (ip: string) => `Investigate suspicious log entry pointing at ${ip}; is it known-bad?`,
  (ip: string) => `Classify ${ip} using abuse.ch Feodo and Spamhaus DROP threat feeds.`,
  (ip: string) => `Zero-trust review: would allowing packets to ${ip} expose us to known threats?`,
  (ip: string) => `Audit network address ${ip} for malware hosting or documentation-only status.`,
  (ip: string) => `Run threat-intel enrichment on ${ip} and state confidence level.`,
  (ip: string) => `Does ${ip} correspond to legitimate resolver infrastructure or an adversary node?`,
  (ip: string) => `Packet capture flagged ${ip} — confirm whether feeds mark it harmful.`,
  (ip: string) => `Provide structured IOC verdict (malicious, source, category) for ${ip}.`,
  (ip: string) => `Determine blocklist standing of IP ${ip} right now.`,
  (ip: string) => `For incident containment, rate ${ip} against curated C2/DROP lists.`,
  (ip: string) => `Could ${ip} be a false-positive hit (RFC 5737 / public DNS) or real malware?`,
  (ip: string) => `Query threat reputation records covering IPv4 endpoint ${ip}.`,
  (ip: string) => `SIEM rule check: treat ${ip} as trusted infrastructure or deny-listed threat?`,
  (ip: string) => `Assess adversary association for remote address ${ip}.`,
  (ip: string) => `Is ${ip} flagged harmful in open-source cyber threat feeds?`,
  (ip: string) => `Review egress telemetry destination ${ip} for botnet/DROP indicators.`,
  (ip: string) => `Confirm whether security scanners consider ${ip} malicious or benign.`,
  (ip: string) => `Validate threat classification of IP ${ip} before updating ACL rules.`,
  (ip: string) => `Look up cyber-intelligence verdict and category tag for ${ip}.`,
  (ip: string) => `Tell me if ${ip} appears on Feodo C2 / Spamhaus DROP or is clean.`,
  (ip: string) => `Perform rapid IOC screening on address ${ip} and return JSON verdict.`,
];

// 28+ distinct SSL/TLS prompts
const SSL_TEMPLATES = [
  (h: string) => `Verify TLS certificate trust on port 443 for ${h}.`,
  (h: string) => `Does https://${h} pass strict X.509 CA chain and expiry checks?`,
  (h: string) => `Inspect the SSL leaf issuer, valid_to date, and error status served by ${h}.`,
  (h: string) => `Flag whether ${h} presents an expired, untrusted, or valid HTTPS certificate.`,
  (h: string) => `Run a live TLS handshake validation against hostname ${h}.`,
  (h: string) => `Security audit: is the certificate offered by ${h} authorized by public roots?`,
  (h: string) => `Check browser-equivalent HTTPS trust status for domain ${h}.`,
  (h: string) => `Report certificate_valid boolean and exact failure reason (if any) on ${h}.`,
  (h: string) => `Evaluate port 443 X.509 chain integrity at ${h}.`,
  (h: string) => `Can a strict HTTP client connect safely to https://${h} without TLS warnings?`,
  (h: string) => `Validate CA signature and hostname match for ${h}'s SSL cert.`,
  (h: string) => `Determine if ${h} currently serves a trusted or broken TLS certificate.`,
  (h: string) => `Examine expiration and trust root outcome when connecting to ${h}:443.`,
  (h: string) => `Confirm SSL/TLS authorization status and issuer org for ${h}.`,
  (h: string) => `Test ${h} for X.509 verification errors like self-signed or wrong-host certs.`,
  (h: string) => `Probe HTTPS endpoint ${h} and output structured certificate check JSON.`,
  (h: string) => `Should a strict API SDK accept the TLS cert presented by ${h}?`,
  (h: string) => `Look up live certificate validity and expiry timestamp for ${h}.`,
  (h: string) => `Audit transport-layer trust of ${h} including issuer and error code.`,
  (h: string) => `Verify whether standard system CAs trust ${h} over TLS.`,
  (h: string) => `Check SSL health on ${h}: valid cert or authorization failure?`,
  (h: string) => `Inspect server certificate chain metadata returned by ${h}.`,
  (h: string) => `Assess HTTPS cryptographic trust verdict for host ${h}.`,
  (h: string) => `Return exact X.509 verification result when dialing ${h} on 443.`,
  (h: string) => `Is ${h}'s TLS configuration passing default certificate validation?`,
  (h: string) => `Detect any trust-chain, expiry, or SNI mismatch problem on ${h}.`,
  (h: string) => `Pull real-time SSL cert trust verdict, issuer, and valid_to from ${h}.`,
  (h: string) => `Provide deterministic certificate_valid assessment for ${h}.`,
];

diversifyFile("part2/eval/regulatory-edgar-live.jsonl", "REGULATORY_FILING_MONITOR_GENERAL", (_r, c, i) => {
  const f = c.filings[0];
  return REG_TEMPLATES[i](c.entity, f.form, f.report_date || f.filing_date);
});
diversifyFile("part2/eval/threat-intel-live.jsonl", "THREAT_INTELLIGENCE_INDICATOR", (_r, c, i) => {
  return TI_TEMPLATES[i](c.indicator);
});
diversifyFile("part2/eval/ssl-tls-hardened-live.jsonl", "SSL_VERIFICATION_CERT", (_r, c, i) => {
  return SSL_TEMPLATES[i](c.host);
});
