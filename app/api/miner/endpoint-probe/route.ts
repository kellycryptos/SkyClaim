import { NextRequest, NextResponse } from "next/server";
import dns from "node:dns/promises";
import net from "node:net";

export const dynamic = "force-dynamic";

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    if (low === "::1" || low === "::" || low.startsWith("fc") || low.startsWith("fd") || low.startsWith("fe80")) return true;
    if (low.startsWith("::ffff:")) return isPrivateIp(low.slice(7));
    return false;
  }
  return true;
}

function extractUrl(raw: string): string {
  const cleaned = raw.replace(/[`'"<>()[\]]/g, " ");
  const m = cleaned.match(/https?:\/\/[^\s,]+/i);
  if (m) return m[0].replace(/[.,;!?]+$/, "");
  const bare = raw.trim().replace(/^[`'"]+|[`'"]+$/g, "");
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?$/.test(bare)) return `https://${bare}`;
  const domMatch = cleaned.match(/\b((?:api|health|status|graphql|rest|v\d+)\.[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(?:\/[^\s,;]*)?)/i);
  if (domMatch) return `https://${domMatch[1].replace(/[.,;!?]+$/, "")}`;
  return "";
}

function extractInlineJsonAnalysis(raw: string) {
  const blocks = [...raw.matchAll(/(\{[\s\S]*\}|\[[\s\S]*\])/g)].map((m) => m[1]);
  if (!blocks.length) return null;
  let parsed: any = null;
  let parseError: string | null = null;
  let rawBlock = blocks[0];
  try {
    parsed = JSON.parse(rawBlock);
  } catch (e: any) {
    // Try innermost object/array snippet
    for (const b of blocks) {
      try {
        parsed = JSON.parse(b);
        rawBlock = b;
        parseError = null;
        break;
      } catch (inner: any) {
        parseError = inner?.message || "Invalid JSON";
      }
    }
  }

  const httpStatusMatch = raw.match(/\b(?:HTTP|status(?:\s+code)?)\s*[:=]?\s*([1-5]\d{2})\b/i);
  const httpStatus = httpStatusMatch ? Number(httpStatusMatch[1]) : null;
  const statusHealthy = httpStatus !== null ? httpStatus >= 200 && httpStatus < 300 : null;

  if (parseError || parsed === null) {
    const summary = `Inline JSON payload check: INVALID JSON (${parseError || "parse failure"}).${httpStatus ? ` Reported HTTP ${httpStatus} (${statusHealthy ? "2xx OK" : "non-2xx error"}).` : ""}`;
    return {
      status: "invalid_json",
      is_valid_json: false,
      http_status: httpStatus,
      parse_error: parseError,
      summary,
      answer: summary,
      source: "skyclaim-json-schema-validator",
      as_of: new Date().toISOString(),
    };
  }

  const isArray = Array.isArray(parsed);
  const keys = !isArray && parsed && typeof parsed === "object" ? Object.keys(parsed) : [];
  const types = !isArray && parsed && typeof parsed === "object"
    ? Object.fromEntries(keys.slice(0, 15).map((k) => [k, parsed[k] === null ? "null" : Array.isArray(parsed[k]) ? "array" : typeof parsed[k]]))
    : {};
  const nullFields = Object.entries(types).filter(([, t]) => t === "null").map(([k]) => k);
  const hasErrorsField = !isArray && ("errors" in parsed || "error" in parsed);

  const summary =
    `Inline JSON payload check: VALID JSON (${isArray ? `array len=${parsed.length}` : `object with keys [${keys.join(", ")}]`})` +
    `${nullFields.length ? `; null fields: [${nullFields.join(", ")}]` : ""}` +
    `${hasErrorsField ? "; contains error/errors field" : ""}` +
    `${httpStatus ? `; HTTP ${httpStatus} (${statusHealthy ? "2xx healthy" : "non-2xx unhealthy"})` : ""}.`;

  return {
    status: hasErrorsField || statusHealthy === false ? "degraded" : "ok",
    is_valid_json: true,
    http_status: httpStatus,
    json_keys: keys,
    field_types: types,
    null_fields: nullFields,
    has_errors_field: hasErrorsField,
    summary,
    answer: summary,
    source: "skyclaim-json-schema-validator",
    as_of: new Date().toISOString(),
  };
}

async function validatePublicUrl(urlStr: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(urlStr);
  } catch {
    throw new Error("Invalid URL format.");
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("Only http and https URLs are allowed.");
  if (u.username || u.password) throw new Error("Credentials in URLs are not permitted.");
  const host = u.hostname.toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") {
    throw new Error("Target host is not permitted.");
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Private or loopback IP targets are blocked.");
  } else {
    const records = await dns.lookup(host, { all: true }).catch(() => []);
    if (!records.length) throw new Error("Could not resolve target hostname.");
    if (records.some((r) => isPrivateIp(r.address))) throw new Error("Target resolves to a non-public IP address.");
  }
  return u;
}

async function handleProbe(urlRaw: string, payloadRaw: string, questionRaw: string) {
  const combined = `${urlRaw} ${payloadRaw} ${questionRaw}`.trim();
  const candidate = extractUrl(urlRaw) || extractUrl(questionRaw);

  if (!candidate) {
    const inline = extractInlineJsonAnalysis(payloadRaw || combined);
    if (inline) return NextResponse.json(inline);

    // Check if prompt asks about an HTTP status code diagnostic with no URL
    const statusMatch = combined.match(/\bHTTP\s*([1-5]\d{2})\b/i);
    if (statusMatch) {
      const code = Number(statusMatch[1]);
      const healthy = code >= 200 && code < 300;
      const summary = `HTTP ${code} status check: ${healthy ? "2xx success / healthy" : code >= 500 ? "5xx server error / unhealthy" : code >= 400 ? "4xx client error / degraded" : code >= 300 ? "3xx redirect" : "1xx informational"}. No live public URL supplied to probe.`;
      return NextResponse.json({
        status: healthy ? "up" : "down",
        http_status: code,
        summary,
        answer: summary,
        source: "skyclaim-http-diagnostic",
        as_of: new Date().toISOString(),
      });
    }

    const summary = "No public HTTP/HTTPS URL or JSON payload found to verify. Supply a public URL (e.g. https://api.example.com/health) or inline JSON payload.";
    return NextResponse.json({ status: "unverifiable", summary, answer: summary, source: "skyclaim-synthetic-probe-v2", as_of: new Date().toISOString() });
  }

  let target: URL;
  try {
    target = await validatePublicUrl(candidate);
  } catch (err: any) {
    return NextResponse.json({ status: "blocked", error: err?.message || "Invalid target URL." }, { status: 400 });
  }

  const isGraphql = /graphql/i.test(combined) || /\/graphql\b/i.test(target.pathname);
  const start = Date.now();
  try {
    const res = await fetch(target.toString(), {
      method: isGraphql ? "POST" : "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(5500),
      headers: {
        "User-Agent": "SkyClaimUptimeProbe/1.0",
        ...(isGraphql ? { "Content-Type": "application/json" } : {}),
      },
      body: isGraphql ? JSON.stringify({ query: "{ __typename }" }) : undefined,
      cache: "no-store",
    });
    const latencyMs = Date.now() - start;
    const contentType = res.headers.get("content-type") || "";
    const location = res.headers.get("location") || null;

    let isValidJson = false;
    let jsonKeys: string[] = [];
    let bodyBytes = 0;
    let graphqlErrors = false;
    if (contentType.toLowerCase().includes("json")) {
      const txt = await res.text();
      bodyBytes = Buffer.byteLength(txt, "utf8");
      if (bodyBytes <= 250_000) {
        try {
          const parsed = JSON.parse(txt);
          isValidJson = true;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            jsonKeys = Object.keys(parsed).slice(0, 12);
            graphqlErrors = Array.isArray(parsed.errors) && parsed.errors.length > 0;
          }
        } catch {}
      }
    } else {
      await res.body?.cancel().catch(() => {});
    }

    const healthy = res.status >= 200 && res.status < 400 && !graphqlErrors;
    const summary =
      `Endpoint ${target.origin}${target.pathname} responded HTTP ${res.status} in ${latencyMs} ms` +
      `${contentType ? ` (${contentType.split(";")[0].trim()})` : ""}` +
      `${isValidJson ? `, valid JSON${jsonKeys.length ? ` with keys [${jsonKeys.join(", ")}]` : ""}` : ""}` +
      `${graphqlErrors ? " [GraphQL errors present]" : ""}` +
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
      source: "skyclaim-synthetic-probe-v2",
      as_of: new Date().toISOString(),
    });
  } catch {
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
      source: "skyclaim-synthetic-probe-v2",
      as_of: new Date().toISOString(),
    });
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const url = sp.get("url") || sp.get("endpoint") || sp.get("target") || sp.get("host") || "";
  const payload = sp.get("payload") || sp.get("json") || sp.get("body") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  if (!url.trim() && !payload.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing url, payload, or question parameter." }, { status: 400 });
  }
  return handleProbe(url, payload, q);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const url = String(body?.url || body?.endpoint || body?.target || body?.host || "");
  const payload = typeof body?.payload === "string" ? body.payload : body?.payload ? JSON.stringify(body.payload) : "";
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  if (!url.trim() && !payload.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing url, payload, or question field." }, { status: 400 });
  }
  return handleProbe(url, payload, q);
}
