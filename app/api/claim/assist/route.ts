import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitDistributed } from "@/lib/budget-guard";
import { POST as extractPost } from "@/app/api/miner/extract/route";
import { POST as grammarPost } from "@/app/api/miner/grammar/route";
import { POST as weatherVerifyPost } from "@/app/api/miner/weather-verify/route";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const AIRPORT_TO_CITY: Record<string, string> = {
  JFK: "New York",
  KJFK: "New York",
  EWR: "New York",
  KEWR: "New York",
  LGA: "New York",
  KLGA: "New York",
  ORD: "Chicago",
  KORD: "Chicago",
  MDW: "Chicago",
  KMDW: "Chicago",
  BOS: "Boston",
  KBOS: "Boston",
  IAD: "Washington",
  KIAD: "Washington",
  DCA: "Washington",
  KDCA: "Washington",
  ATL: "Atlanta",
  KATL: "Atlanta",
  MIA: "Miami",
  KMIA: "Miami",
  DFW: "Dallas",
  KDFW: "Dallas",
  IAH: "Houston",
  KIAH: "Houston",
  DEN: "Denver",
  KDEN: "Denver",
  PHX: "Phoenix",
  KPHX: "Phoenix",
  LAX: "Los Angeles",
  KLAX: "Los Angeles",
  SFO: "San Francisco",
  KSFO: "San Francisco",
  SEA: "Seattle",
  KSEA: "Seattle",
  LHR: "London",
  EGLL: "London",
  LGW: "London",
  EGKK: "London",
  CDG: "Paris",
  LFPG: "Paris",
  ORY: "Paris",
  LFPO: "Paris",
  FRA: "Frankfurt",
  EDDF: "Frankfurt",
  AMS: "Amsterdam",
  EHAM: "Amsterdam",
  MAD: "Madrid",
  LEMD: "Madrid",
  FCO: "Rome",
  LIRF: "Rome",
  DUB: "Dublin",
  EIDW: "Dublin",
  ZRH: "Zurich",
  LSZH: "Zurich",
  NRT: "Tokyo",
  RJAA: "Tokyo",
  HND: "Tokyo",
  RJTT: "Tokyo",
  SYD: "Sydney",
  YSSY: "Sydney",
  SIN: "Singapore",
  WSSS: "Singapore",
  DXB: "Dubai",
  OMDB: "Dubai",
  YYZ: "Toronto",
  CYYZ: "Toronto",
};

function jsonPostRequest(url: string, payload: Record<string, unknown>): NextRequest {
  return new NextRequest(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

function parseFlightFromText(text: string): string | null {
  const upper = text.toUpperCase();
  const explicit = upper.match(/\bFLIGHT\s+(?:NO\.?|NUMBER|#)?\s*([A-Z]{2}\s?\d{1,4})\b/);
  if (explicit) return explicit[1].replace(/\s+/g, "");
  const match = upper.match(/\b(BA|AF|DL|LH|KL|VS|AA|UA|EI|IB|SK|AY|LX|SN|TP|AZ|OS|DY|EK|QR|SQ|QF|AC|NH|JL|CX)\s?(\d{1,4})\b/);
  if (match) return `${match[1]}${match[2]}`;
  return null;
}

function parseDelayMinutesFromText(text: string): number | null {
  const hm = text.match(/(\d{1,2})\s*(?:h|hr|hrs|hour|hours)\s*(\d{1,2})?\s*(?:m|min|mins|minute|minutes)?/i);
  if (hm) {
    const mins = Number(hm[1]) * 60 + Number(hm[2] || 0);
    if (mins > 0 && mins <= 2880) return mins;
  }
  const mOnly = text.match(/\bdelay(?:ed)?\s+(?:by\s+|of\s+)?(\d{2,4})\s*(?:m|min|mins|minutes)\b/i);
  if (mOnly) {
    const mins = Number(mOnly[1]);
    if (mins > 0 && mins <= 2880) return mins;
  }
  return null;
}

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "127.0.0.1";

  const rateLimit = await checkRateLimitDistributed(clientIp);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: rateLimit.reason || "Rate limit exceeded.", resetSeconds: rateLimit.resetSeconds },
      { status: 429, headers: { "Retry-After": String(rateLimit.resetSeconds) } }
    );
  }

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || "").trim();

  if (action === "parse") {
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, 4000) : "";
    if (!text) {
      return NextResponse.json({ error: "Paste a flight notice or receipt first." }, { status: 400 });
    }
    try {
      const minerRes = await extractPost(
        jsonPostRequest("http://local/api/miner/extract", {
          content: text,
          fields: "date,total,merchant,identifiers",
        })
      );
      const data = await minerRes.json().catch(() => ({}));
      const rawDate = Array.isArray(data?.dates) && data.dates[0] ? String(data.dates[0]) : "";
      const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
        ? rawDate
        : !Number.isNaN(Date.parse(rawDate))
        ? new Date(Date.parse(rawDate)).toISOString().slice(0, 10)
        : null;
      return NextResponse.json({
        ok: true,
        minerId: "7811",
        minerSlug: "skyclaim-extract-v1",
        intent: "CONTENT_EXTRACTION_GENERAL",
        flightNumber: parseFlightFromText(text),
        flightDate: isoDate,
        delayMinutes: parseDelayMinutesFromText(text),
        identifiers: Array.isArray(data?.identifiers) ? data.identifiers.slice(0, 5) : [],
        amounts: Array.isArray(data?.amounts) ? data.amounts.slice(0, 5) : [],
        summary: String(data?.summary || ""),
      });
    } catch (err: any) {
      console.error("[claim/assist:parse] failed:", err?.message || err);
      return NextResponse.json({ error: "Could not parse pasted text." }, { status: 500 });
    }
  }

  if (action === "proofread") {
    const text = typeof body?.text === "string" ? body.text.trim().slice(0, 5000) : "";
    if (!text) {
      return NextResponse.json({ error: "Draft letter is empty." }, { status: 400 });
    }
    try {
      const minerRes = await grammarPost(
        jsonPostRequest("http://local/api/miner/grammar", {
          text,
          language: typeof body?.language === "string" ? body.language : "en-US",
        })
      );
      if (!minerRes.ok) {
        return NextResponse.json({
          ok: false,
          offline: true,
          minerId: "7812",
          minerSlug: "skyclaim-grammar-lt-v1",
          intent: "GRAMMAR_SPELL_CHECK_GENERAL",
          error: "Proofreader unavailable right now.",
        }, { status: 502 });
      }
      const data = await minerRes.json();
      return NextResponse.json({
        ok: true,
        minerId: "7812",
        minerSlug: "skyclaim-grammar-lt-v1",
        intent: "GRAMMAR_SPELL_CHECK_GENERAL",
        errorCount: Number(data?.error_count || 0),
        correctedText: String(data?.corrected_text || text),
        issues: Array.isArray(data?.issues) ? data.issues.slice(0, 8) : [],
        summary: String(data?.answer || ""),
      });
    } catch (err: any) {
      console.error("[claim/assist:proofread] failed:", err?.message || err);
      return NextResponse.json({
        ok: false,
        offline: true,
        minerId: "7812",
        minerSlug: "skyclaim-grammar-lt-v1",
        intent: "GRAMMAR_SPELL_CHECK_GENERAL",
        error: "Proofreader unavailable right now.",
      }, { status: 502 });
    }
  }

  if (action === "archive-weather") {
    const rawLocation = typeof body?.location === "string" ? body.location.trim().toUpperCase() : "";
    const date = typeof body?.date === "string" ? body.date.trim() : "";
    if (!rawLocation || !/^[A-Z0-9\s,.-]{2,40}$/.test(rawLocation)) {
      return NextResponse.json({ error: "Invalid airport or city." }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Invalid date. Expected YYYY-MM-DD." }, { status: 400 });
    }
    const city = AIRPORT_TO_CITY[rawLocation] || rawLocation;
    try {
      const minerRes = await weatherVerifyPost(
        jsonPostRequest("http://local/api/miner/weather-verify", {
          location: city,
          date,
        })
      );
      if (!minerRes.ok) {
        return NextResponse.json({
          ok: false,
          offline: true,
          minerId: "6765",
          minerSlug: "skyclaim-archive-wx-v1",
          intent: "WEATHER_FORECAST_VERIFY_GENERAL",
          error: "Archive record unavailable for this location/date.",
        }, { status: minerRes.status === 404 ? 404 : 502 });
      }
      const data = await minerRes.json();
      return NextResponse.json({
        ok: true,
        minerId: "6765",
        minerSlug: "skyclaim-archive-wx-v1",
        intent: "WEATHER_FORECAST_VERIFY_GENERAL",
        airport: rawLocation,
        location: String(data?.location || city),
        date: String(data?.date || date),
        condition: String(data?.condition || ""),
        tempMaxC: data?.temp_max_c ?? null,
        tempMinC: data?.temp_min_c ?? null,
        precipitationMm: data?.precipitation_mm ?? null,
        windMaxKmh: data?.wind_max_kmh ?? null,
        windGustsMaxKmh: data?.wind_gusts_max_kmh ?? null,
        summary: String(data?.answer || ""),
      });
    } catch (err: any) {
      console.error("[claim/assist:archive-weather] failed:", err?.message || err);
      return NextResponse.json({
        ok: false,
        offline: true,
        minerId: "6765",
        minerSlug: "skyclaim-archive-wx-v1",
        intent: "WEATHER_FORECAST_VERIFY_GENERAL",
        error: "Archive weather lookup unavailable right now.",
      }, { status: 502 });
    }
  }

  return NextResponse.json(
    { error: "Unsupported action. Use parse, proofread, or archive-weather." },
    { status: 400 }
  );
}
