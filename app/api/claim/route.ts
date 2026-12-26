import { NextRequest, NextResponse } from "next/server";
import { verifyFlightDisruption } from "@/lib/skyclaim-consensus";
import { checkRateLimitDistributed } from "@/lib/budget-guard";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    // 1. Rate Limiting by client IP (Distributed via Upstash Redis or In-Memory fallback)
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "127.0.0.1";

    const rateLimit = await checkRateLimitDistributed(clientIp);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: rateLimit.reason || "Rate limit exceeded. Please wait before submitting another query.",
          resetSeconds: rateLimit.resetSeconds,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.resetSeconds),
            "X-RateLimit-Remaining": "0",
          },
        }
      );
    }

    // 2. Validate request input
    const body = await req.json().catch(() => ({}));
    const todayIso = new Date().toISOString().split("T")[0];
    let { flightNumber, flightDate = todayIso, forceDemo = false, network = "base", arrivalDelayMinutes } = body;

    if (!flightNumber || typeof flightNumber !== "string") {
      return NextResponse.json(
        { error: "Invalid flight number. Example format: BA178, DL401, AF112." },
        { status: 400 }
      );
    }

    if (typeof flightDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(flightDate.trim())) {
      return NextResponse.json(
        { error: "Invalid flightDate. Expected YYYY-MM-DD format." },
        { status: 400 }
      );
    }
    flightDate = flightDate.trim();

    let parsedDelayMinutes: number | undefined;
    if (arrivalDelayMinutes !== undefined && arrivalDelayMinutes !== null && arrivalDelayMinutes !== "") {
      const n = Number(arrivalDelayMinutes);
      if (!Number.isFinite(n) || n < 0 || n > 2880) {
        return NextResponse.json(
          { error: "Invalid arrivalDelayMinutes. Expected a number between 0 and 2880 minutes." },
          { status: 400 }
        );
      }
      parsedDelayMinutes = Math.round(n);
    }

    flightNumber = flightNumber.trim().toUpperCase();

    // Validate flight, corridor, or airport format:
    // 1. Standard flight code: 2-3 alphanumeric carrier code followed by 1-4 digits (e.g. BA178, DL401, AF112)
    // 2. Airport IATA/ICAO code: 3-4 letters (e.g. JFK, ORD, BOS, KJFK, KORD, KBOS)
    // 3. Corridor pair: ORIGIN-DEST (e.g. JFK-LHR, ORD-CDG)
    // 4. Special test vector: DISCREPANCY
    const isFlightNumber = /^[A-Z0-9]{2,3}\s?[0-9]{1,4}[A-Z]?$/.test(flightNumber);
    const isAirportCode = /^[A-Z]{3,4}$/.test(flightNumber);
    const isCorridorPair = /^[A-Z]{3,4}-[A-Z]{3,4}$/.test(flightNumber);
    const isSpecialTest = flightNumber === "DISCREPANCY";
    if (!isFlightNumber && !isAirportCode && !isCorridorPair && !isSpecialTest) {
      return NextResponse.json(
        { error: "Invalid flight number or airport code. Examples: BA178, DL401, AF112, JFK-LHR, or US departure hubs JFK, ORD, BOS, KEWR." },
        { status: 400 }
      );
    }

    // 3. Execute consensus verification with budget caps and rate limit remaining count
    const result = await verifyFlightDisruption(
      flightNumber,
      flightDate,
      Boolean(forceDemo),
      rateLimit.remaining,
      false,
      network === "solana" ? "solana" : "base",
      undefined,
      undefined,
      false,
      parsedDelayMinutes
    );

    return NextResponse.json(result, {
      status: 200,
      headers: {
        "X-RateLimit-Remaining": String(rateLimit.remaining),
      },
    });
  } catch (error: any) {
    const isBudgetError = error?.message?.includes("budget cap") || error?.message?.includes("Daily spend limit");
    const correlationId = `err_${Date.now()}`;
    console.error(`[${correlationId}] Claim API verification failed:`, error?.message);

    return NextResponse.json(
      {
        error: isBudgetError
          ? "Service spend limit reached. Please try again later."
          : "Flight disruption verification failed.",
        correlationId,
      },
      { status: isBudgetError ? 429 : 500 }
    );
  }
}
