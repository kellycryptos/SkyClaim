import { NextRequest, NextResponse } from "next/server";
import tls from "node:tls";
import dns from "node:dns";
import net from "node:net";

export const dynamic = "force-dynamic";

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm.startsWith("::ffff:")) {
      const mapped = norm.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIp(mapped);
    }
    return norm === "::1" || norm === "::" || norm.startsWith("fe80:") || norm.startsWith("fc") || norm.startsWith("fd");
  }
  return true;
}

function normalizeHost(raw: string): string | null {
  let h = raw.trim();
  if (!h) return null;
  if (/^https?:\/\//i.test(h)) {
    try {
      h = new URL(h).hostname;
    } catch {
      return null;
    }
  } else {
    h = h.split("/")[0].split(":")[0];
  }
  if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(h)) return null;
  return h.toLowerCase();
}

function inspectTlsCert(host: string): Promise<any> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host,
        port: 443,
        servername: host,
        rejectUnauthorized: false,
        timeout: 5000,
      },
      () => {
        try {
          const cert = socket.getPeerCertificate(false);
          const authorized = socket.authorized;
          const authError = socket.authorizationError ? String(socket.authorizationError) : null;
          const validFrom = cert?.valid_from || null;
          const validTo = cert?.valid_to || null;
          const expiresMs = validTo ? Date.parse(validTo) : NaN;
          const daysRemaining = Number.isFinite(expiresMs)
            ? Math.floor((expiresMs - Date.now()) / (1000 * 60 * 60 * 24))
            : null;
          const notExpired = daysRemaining !== null && daysRemaining >= 0;
          const hasCert = Boolean(cert && cert.subject);
          const certificateValid = Boolean(hasCert && authorized && notExpired);
          socket.end();
          resolve({
            host,
            certificate_valid: certificateValid,
            authorized,
            authorization_error: authError,
            subject: cert?.subject?.CN || null,
            issuer: cert?.issuer?.O || cert?.issuer?.CN || null,
            valid_from: validFrom,
            valid_to: validTo,
            days_remaining: daysRemaining,
            checked_at: new Date().toISOString(),
          });
        } catch (err) {
          socket.destroy();
          reject(err);
        }
      }
    );
    socket.on("timeout", () => {
      socket.destroy();
      reject(new Error("TLS handshake timeout"));
    });
    socket.on("error", (err) => {
      socket.destroy();
      reject(err);
    });
  });
}

async function handleSsl(rawHost: string) {
  const host = normalizeHost(rawHost);
  if (!host) {
    return NextResponse.json({ error: "Invalid hostname; provide a domain like example.com" }, { status: 400 });
  }
  try {
    const resolved = await dns.promises.lookup(host, { all: true }).catch(() => []);
    if (!resolved.length || resolved.some((r) => isPrivateOrReservedIp(r.address))) {
      return NextResponse.json({ error: "Target hostname resolves to a disallowed or unresolvable IP." }, { status: 400 });
    }
    const info = await inspectTlsCert(host);
    return NextResponse.json(info, { status: 200 });
  } catch (err: any) {
    return NextResponse.json(
      {
        host,
        certificate_valid: false,
        authorized: false,
        authorization_error: err?.message || "TLS connection failed",
        checked_at: new Date().toISOString(),
      },
      { status: 200 }
    );
  }
}

export async function GET(req: NextRequest) {
  const host = req.nextUrl.searchParams.get("host") || "";
  if (!host.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: host" }, { status: 400 });
  }
  return handleSsl(host);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const host = String(body?.host || "");
  if (!host.trim()) {
    return NextResponse.json({ error: "Missing required field: host" }, { status: 400 });
  }
  return handleSsl(host);
}
