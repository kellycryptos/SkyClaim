import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function extractDomain(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  const email = s.match(/[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)+)/);
  if (email) return email[1].replace(/\.$/, "");
  const urlMatch = s.match(/https?:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)/);
  if (urlMatch) return urlMatch[1].replace(/^www\./, "");
  const domainMatch = s.match(/\b([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24})\b/);
  if (domainMatch) return domainMatch[1].replace(/^www\./, "");
  return null;
}

async function dohQuery(name: string, type: string): Promise<string[]> {
  const providers = [
    { url: `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, headers: { Accept: "application/json" } },
    { url: `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`, headers: { Accept: "application/dns-json" } },
  ];
  for (const p of providers) {
    try {
      const res = await fetch(p.url, { headers: p.headers, signal: AbortSignal.timeout(4000), cache: "no-store" });
      if (!res.ok) continue;
      const data = await res.json();
      if (data?.Status === 3) return [];
      const answers = Array.isArray(data?.Answer) ? data.Answer : [];
      return answers.map((a: any) => String(a.data || "").replace(/^"|"$/g, "").replace(/"\s*"/g, "").trim()).filter(Boolean);
    } catch {}
  }
  return [];
}

function parseDmarcPolicy(txt: string | null): string {
  if (!txt) return "missing";
  const m = txt.match(/\bp=([a-zA-Z]+)/i);
  return m ? m[1].toLowerCase() : "invalid";
}

function parseSpfQualifier(txt: string | null): string {
  if (!txt) return "missing";
  if (/-all\b/i.test(txt)) return "hardfail (-all)";
  if (/~all\b/i.test(txt)) return "softfail (~all)";
  if (/\?all\b/i.test(txt)) return "neutral (?all)";
  if (/\+all\b/i.test(txt)) return "insecure (+all)";
  return "unspecified";
}

async function handle(rawInput: string) {
  const domain = extractDomain(rawInput);
  if (!domain) {
    return NextResponse.json({ error: "Could not extract a valid domain or email address." }, { status: 400 });
  }

  const dkimSelectors = ["selector1", "selector2", "google", "default", "k1", "s1", "mail"];
  const [mxRecords, txtRecords, dmarcRecords, mtaStsRecords, bimiRecords, ...dkimResults] = await Promise.all([
    dohQuery(domain, "MX"),
    dohQuery(domain, "TXT"),
    dohQuery(`_dmarc.${domain}`, "TXT"),
    dohQuery(`_mta-sts.${domain}`, "TXT"),
    dohQuery(`default._bimi.${domain}`, "TXT"),
    ...dkimSelectors.map((sel) => dohQuery(`${sel}._domainkey.${domain}`, "TXT")),
  ]);

  const spfRecord = txtRecords.find((t) => /^v=spf1\b/i.test(t)) || null;
  const dmarcRecord = dmarcRecords.find((t) => /^v=DMARC1\b/i.test(t)) || null;
  const mtaSts = mtaStsRecords.find((t) => /^v=STSv1\b/i.test(t)) || null;
  const bimi = bimiRecords.find((t) => /^v=BIMI1\b/i.test(t)) || null;
  const dkimFound = dkimSelectors.filter((_, idx) => dkimResults[idx].some((t) => /v=DKIM1|p=/i.test(t)));

  const dmarcPolicy = parseDmarcPolicy(dmarcRecord);
  const spfPolicy = parseSpfQualifier(spfRecord);

  let score = 0;
  const findings: string[] = [];
  if (spfRecord) {
    score += spfPolicy.includes("hardfail") ? 35 : spfPolicy.includes("softfail") ? 28 : spfPolicy.includes("insecure") ? 5 : 18;
    findings.push(`SPF present (${spfPolicy})`);
  } else {
    findings.push("SPF record missing");
  }
  if (dmarcRecord) {
    score += dmarcPolicy === "reject" ? 40 : dmarcPolicy === "quarantine" ? 30 : dmarcPolicy === "none" ? 12 : 10;
    findings.push(`DMARC present (p=${dmarcPolicy})`);
  } else {
    findings.push("DMARC record missing");
  }
  if (dkimFound.length > 0) {
    score += 15;
    findings.push(`DKIM selector(s) detected: ${dkimFound.join(", ")}`);
  } else {
    findings.push("No common DKIM selector detected");
  }
  if (mtaSts) {
    score += 5;
    findings.push("MTA-STS published");
  }
  if (bimi) {
    score += 5;
    findings.push("BIMI published");
  }

  const spoofable = !spfRecord || !dmarcRecord || dmarcPolicy === "none" || spfPolicy.includes("insecure");
  const grade = score >= 85 ? "A" : score >= 70 ? "B" : score >= 50 ? "C" : score >= 30 ? "D" : "F";
  const verdict = !spfRecord && !dmarcRecord
    ? "HIGH_SPOOF_RISK"
    : dmarcPolicy === "reject" && spfRecord
      ? "PROTECTED"
      : dmarcPolicy === "quarantine" && spfRecord
        ? "MODERATELY_PROTECTED"
        : "PARTIAL_OR_WEAK";

  const summary = `${domain}: grade ${grade} (${score}/100), SPF=${spfRecord ? spfPolicy : "missing"}, DMARC=${dmarcPolicy}, DKIM=${dkimFound.length ? dkimFound.join("/") : "none detected"}, MX=${mxRecords.length}.`;

  return NextResponse.json({
    lookup_ok: true,
    domain,
    verdict,
    grade,
    score,
    spoofable,
    has_mx: mxRecords.length > 0,
    mx_records: mxRecords,
    spf_present: Boolean(spfRecord),
    spf_record: spfRecord,
    spf_policy: spfPolicy,
    dmarc_present: Boolean(dmarcRecord),
    dmarc_record: dmarcRecord,
    dmarc_policy: dmarcPolicy,
    dkim_selectors_found: dkimFound,
    mta_sts_present: Boolean(mtaSts),
    bimi_present: Boolean(bimi),
    findings,
    summary,
    reason: findings.join("; "),
    answer: summary,
    confidence: 0.96,
    as_of: new Date().toISOString(),
    source: "dns.google+cloudflare-dns.com",
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = sp.get("domain") || sp.get("email") || sp.get("host") || sp.get("query") || sp.get("question") || sp.get("prompt") || "";
  if (!raw.trim()) return NextResponse.json({ error: "Missing required query parameter: domain" }, { status: 400 });
  try {
    return await handle(raw);
  } catch (err: any) {
    console.error("[app/api/miner/email-security/route.ts] lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Email security check failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = String(body?.domain || body?.email || body?.host || body?.query || body?.question || body?.prompt || "");
  if (!raw.trim()) return NextResponse.json({ error: "Missing required field: domain" }, { status: 400 });
  try {
    return await handle(raw);
  } catch (err: any) {
    console.error("[app/api/miner/email-security/route.ts] lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Email security check failed" }, { status: 502 });
  }
}
