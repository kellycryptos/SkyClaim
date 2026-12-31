import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";

export const dynamic = "force-dynamic";

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === "::1" || low === "::" || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80")) return true;
    if (low.startsWith("::ffff:")) {
      return isPrivateIp(low.slice(7));
    }
    return false;
  }
  return true;
}

function extractUrl(raw: string): string {
  const m = raw.match(/https?:\/\/[^\s"'<>)]+/i);
  if (m) return m[0];
  const bare = raw.trim().replace(/^['"]|['"]$/g, "");
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?$/.test(bare)) {
    return `https://${bare}`;
  }
  return "";
}

async function validatePublicUrl(urlStr: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(urlStr);
  } catch {
    throw new Error("Invalid URL format.");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    throw new Error("Only http and https URLs are allowed.");
  }
  if (u.username || u.password) {
    throw new Error("Credentials in URLs are not permitted.");
  }
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") {
    throw new Error("Target host is not permitted.");
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Private or loopback IP targets are blocked.");
  } else {
    const records = await dns.lookup(host, { all: true }).catch(() => []);
    if (!records.length) throw new Error("Could not resolve target hostname.");
    if (records.some((r) => isPrivateIp(r.address))) {
      throw new Error("Target resolves to a non-public IP address.");
    }
  }
  return u;
}

async function handleProbe(urlRaw: string, questionRaw: string) {
  const candidate = extractUrl(urlRaw) || extractUrl(questionRaw);
  if (!candidate) {
    return NextResponse.json({ status: "error", error: "Provide a valid http/https endpoint URL to probe." }, { status: 400 });
  }

  let target: URL;
  try {
    target = await validatePublicUrl(candidate);
  } catch (err: any) {
    return NextResponse.json({ status: "blocked", error: err?.message || "Invalid target URL." }, { status: 400 });
  }

  const start = Date.now();
  try {
    const res = await fetch(target.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(5500),
      headers: { "User-Agent": "SkyClaimUptimeProbe/1.0" },
      cache: "no-store",
    });
    const latencyMs = Date.now() - start;
    const contentType = res.headers.get("content-type") || "";
    const location = res.headers.get("location") || null;

    let isValidJson = false;
    let jsonKeys: string[] = [];
    let bodyBytes = 0;
    if (contentType.toLowerCase().includes("json")) {
      const txt = await res.text();
      bodyBytes = Buffer.byteLength(txt, "utf8");
      if (bodyBytes <= 250_000) {
        try {
          const parsed = JSON.parse(txt);
          isValidJson = true;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            jsonKeys = Object.keys(parsed).slice(0, 12);
          }
        } catch {}
      }
    } else {
      await res.body?.cancel().catch(() => {});
    }

    const healthy = res.status >= 200 && res.status < 400;
    const summary =
      `Endpoint ${target.origin}${target.pathname} responded HTTP ${res.status} in ${latencyMs} ms` +
      `${contentType ? ` (${contentType.split(";")[0].trim()})` : ""}` +
      `${isValidJson ? `, valid JSON${jsonKeys.length ? ` with keys [${jsonKeys.join(", ")}]` : ""}` : ""}` +
      `${location ? `, redirects to ${location}` : ""}. Status: ${healthy ? "UP" : "DEGRADED/DOWN"}.`;

    return NextResponse.json({
      status: healthy ? "up" : "down",
      url: target.toString(),
      http_status: res.status,
      latency_ms: latencyMs,
      content_type: contentType || null,
      is_valid_json: isValidJson,
      json_keys: jsonKeys,
      body_bytes: bodyBytes || null,
      redirect_location: location,
      tls_https: target.protocol === "https:",
      summary,
      answer: summary,
      source: "skyclaim-synthetic-probe-v1",
      as_of: new Date().toISOString(),
    });
  } catch (err: any) {
    const latencyMs = Date.now() - start;
    const summary = `Endpoint ${target.origin}${target.pathname} failed health check after ${latencyMs} ms (unreachable or timed out). Status: DOWN.`;
    return NextResponse.json({
      status: "down",
      url: target.toString(),
      http_status: null,
      latency_ms: latencyMs,
      tls_https: target.protocol === "https:",
      summary,
      answer: summary,
      source: "skyclaim-synthetic-probe-v1",
      as_of: new Date().toISOString(),
    });
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const url = sp.get("url") || sp.get("endpoint") || sp.get("target") || sp.get("host") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  if (!url.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing url, endpoint, or question parameter." }, { status: 400 });
  }
  return handleProbe(url, q);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const url = String(body?.url || body?.endpoint || body?.target || body?.host || "");
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  if (!url.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing url, endpoint, or question field." }, { status: 400 });
  }
  return handleProbe(url, q);
}
