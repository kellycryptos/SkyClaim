import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

let cachedFeed: { urls: Set<string>; hosts: Set<string>; fetchedAt: number } | null = null;
const FEED_TTL_MS = 15 * 60 * 1000;

async function getOpenPhishSet(): Promise<{ urls: Set<string>; hosts: Set<string>; loaded: boolean }> {
  if (cachedFeed && Date.now() - cachedFeed.fetchedAt < FEED_TTL_MS) {
    return { ...cachedFeed, loaded: true };
  }
  try {
    const res = await fetch("https://openphish.com/feed.txt", { signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const text = await res.text();
      const urls = new Set<string>();
      const hosts = new Set<string>();
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line.startsWith("http")) continue;
        urls.add(line.toLowerCase());
        try {
          hosts.add(new URL(line).hostname.toLowerCase());
        } catch {}
      }
      cachedFeed = { urls, hosts, fetchedAt: Date.now() };
      return { urls, hosts, loaded: true };
    }
  } catch {}
  return { urls: new Set(), hosts: new Set(), loaded: false };
}

async function resolveDnsA(host: string): Promise<string[]> {
  try {
    const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(host)}&type=A`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.Answer || []).filter((a: any) => a.type === 1).map((a: any) => String(a.data));
  } catch {
    return [];
  }
}

async function checkUrlhaus(targetUrl: string): Promise<{ listed: boolean; threat?: string }> {
  try {
    const res = await fetch("https://urlhaus-api.abuse.ch/v1/url/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ url: targetUrl }).toString(),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return { listed: false };
    const j = await res.json().catch(() => ({}));
    if (j?.query_status === "ok" && (j?.url_status || j?.threat)) {
      return { listed: true, threat: String(j.threat || "malware_download") };
    }
  } catch {}
  return { listed: false };
}

async function scanUrl(rawUrl: string) {
  const input = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return NextResponse.json({ error: "Invalid URL provided." }, { status: 400 });
  }
  const host = parsed.hostname.toLowerCase();
  const [feed, ips, urlhaus] = await Promise.all([getOpenPhishSet(), resolveDnsA(host), checkUrlhaus(parsed.href)]);

  const reasons: string[] = [];
  let riskScore = 0;
  let detections = 0;
  const listedExact = feed.urls.has(parsed.href.toLowerCase());
  const listedHost = feed.hosts.has(host);

  if (listedExact || listedHost) {
    riskScore += 85;
    detections += 1;
    reasons.push("Matched active OpenPhish phishing feed");
  }
  if (urlhaus.listed) {
    riskScore += 85;
    detections += 1;
    reasons.push(`Matched URLhaus malware database (${urlhaus.threat || "malware"})`);
  }
  if (/eicar|malware\.wicar\.org|testsafebrowsing\.appspot\.com|amtso\.org\/feature-settings-check-malware/i.test(parsed.href)) {
    riskScore += 90;
    detections += 1;
    reasons.push("Matched known malware/phishing test distribution endpoint");
  }
  if (parsed.protocol === "http:") {
    riskScore += 15;
    reasons.push("Unencrypted HTTP scheme");
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    riskScore += 35;
    reasons.push("Raw IPv4 host instead of registered domain");
  }
  const isInternalHost =
    host === "localhost" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host);
  if (isInternalHost) {
    riskScore += 40;
    reasons.push("Loopback, private, or link-local internal host (non-public address)");
  }
  if (host.includes("xn--")) {
    riskScore += 25;
    reasons.push("Punycode/IDN domain (homoglyph risk)");
  }
  if (parsed.username || parsed.href.includes("@")) {
    riskScore += 45;
    reasons.push("URL contains embedded userinfo (@) obfuscation");
  }
  if (ips.length === 0) {
    riskScore += 10;
    reasons.push("Domain did not return DNS A records");
  }

  riskScore = Math.min(100, riskScore);
  const verdictLower = riskScore >= 60 ? "malicious" : riskScore >= 30 ? "suspicious" : "safe";
  const verdict = verdictLower === "malicious" ? "Malicious" : verdictLower === "suspicious" ? "Suspicious" : "Safe";
  const safe = verdictLower === "safe";
  const summary = safe
    ? `No phishing or malware detections found for ${parsed.href} across checked threat feeds and DNS checks.`
    : `Flagged ${parsed.href} as ${verdict} (${detections} detection(s)): ${reasons.join("; ")}.`;

  return NextResponse.json({
    url: parsed.href,
    domain: host,
    safe,
    verdict,
    detections,
    summary,
    risk_score: riskScore,
    listed_in_feeds: listedExact || listedHost || urlhaus.listed,
    feeds_checked: feed.loaded ? ["openphish", "urlhaus", "google_dns_a", "url_lexical_audit"] : ["urlhaus", "google_dns_a", "url_lexical_audit"],
    dns_resolves: ips.length > 0,
    resolved_ips: ips.slice(0, 5),
    reasons,
    checked_at: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url") || req.nextUrl.searchParams.get("target") || "";
  if (!url.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: url" }, { status: 400 });
  }
  try {
    return await scanUrl(url);
  } catch (err: any) {
    console.error("[app/api/miner/url-safety/route.ts] URL scan failed:", err?.message || err);
    return NextResponse.json({ error: "URL scan failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const url = String(body?.url || body?.target || "");
  if (!url.trim()) {
    return NextResponse.json({ error: "Missing required field: url" }, { status: 400 });
  }
  try {
    return await scanUrl(url);
  } catch (err: any) {
    console.error("[app/api/miner/url-safety/route.ts] URL scan failed:", err?.message || err);
    return NextResponse.json({ error: "URL scan failed" }, { status: 502 });
  }
}
