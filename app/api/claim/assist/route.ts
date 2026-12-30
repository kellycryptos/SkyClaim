import { NextRequest, NextResponse } from "next/server";
import { checkRateLimitDistributed } from "@/lib/budget-guard";
import {
  lookupArchiveWeatherWithMiner,
  parseFlightNoticeWithMiner,
  proofreadLetterWithMiner,
} from "@/lib/skyclaim-assist";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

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
      return NextResponse.json(await parseFlightNoticeWithMiner(text));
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
      const result = await proofreadLetterWithMiner(
        text,
        typeof body?.language === "string" ? body.language : "en-US"
      );
      return NextResponse.json(result, { status: result.ok ? 200 : 502 });
    } catch (err: any) {
      console.error("[claim/assist:proofread] failed:", err?.message || err);
      return NextResponse.json(
        {
          ok: false,
          offline: true,
          minerId: "7812",
          minerSlug: "skyclaim-grammar-lt-v1",
          intent: "GRAMMAR_SPELL_CHECK_GENERAL",
          error: "Proofreader unavailable right now.",
        },
        { status: 502 }
      );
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
    try {
      const result = await lookupArchiveWeatherWithMiner(rawLocation, date);
      return NextResponse.json(result, {
        status: result.ok ? 200 : result.notFound ? 404 : 502,
      });
    } catch (err: any) {
      console.error("[claim/assist:archive-weather] failed:", err?.message || err);
      return NextResponse.json(
        {
          ok: false,
          offline: true,
          minerId: "6765",
          minerSlug: "skyclaim-archive-wx-v1",
          intent: "WEATHER_FORECAST_VERIFY_GENERAL",
          error: "Archive weather lookup unavailable right now.",
        },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    { error: "Unsupported action. Use parse, proofread, or archive-weather." },
    { status: 400 }
  );
}
