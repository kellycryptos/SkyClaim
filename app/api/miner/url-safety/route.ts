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
  const [feed, ips] = await Promise.all([getOpenPhishSet(), resolveDnsA(host)]);

  const reasons: string[] = [];
  let riskScore = 0;
  const listedExact = feed.urls.has(parsed.href.toLowerCase());
  const listedHost = feed.hosts.has(host);

  if (listedExact || listedHost) {
    riskScore += 85;
    reasons.push("Matched active OpenPhish phishing feed");
  }
  if (parsed.protocol === "http:") {
    riskScore += 15;
    reasons.push("Unencrypted HTTP scheme");
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    riskScore += 35;
    reasons.push("Raw IPv4 host instead of registered domain");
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
  const verdict = riskScore >= 60 ? "malicious" : riskScore >= 30 ? "suspicious" : "safe";
  const safe = verdict === "safe";

  return NextResponse.json({
    url: parsed.href,
    domain: host,
    safe,
    verdict,
    risk_score: riskScore,
    listed_in_feeds: listedExact || listedHost,
    feeds_checked: feed.loaded ? ["openphish", "google_dns_a", "url_lexical_audit"] : ["google_dns_a", "url_lexical_audit"],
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
    return NextResponse.json({ error: err?.message || "URL scan failed" }, { status: 502 });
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
    return NextResponse.json({ error: err?.message || "URL scan failed" }, { status: 502 });
  }
}
