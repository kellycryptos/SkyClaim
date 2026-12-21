import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function searchTrials(questionRaw: string) {
  const q = questionRaw.trim();
  const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(q)}&pageSize=5&countTotal=true`;
  const res = await fetch(url, {
    headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
    signal: AbortSignal.timeout(5500),
    cache: "no-store",
  });
  if (!res.ok) {
    return NextResponse.json({ error: "Upstream ClinicalTrials.gov API error." }, { status: 502 });
  }
  const data = await res.json();
  const studies: any[] = data?.studies || [];
  const total = Number(data?.totalCount ?? studies.length);

  if (!studies.length) {
    return NextResponse.json({
      answer: `No clinical trials found on ClinicalTrials.gov matching "${q}".`,
      brief: `0 studies matched "${q}".`,
      source_count: 0,
      sources: [],
    });
  }

  const summaries: string[] = [];
  const sources: string[] = [];
  for (const s of studies) {
    const idMod = s?.protocolSection?.identificationModule || {};
    const statusMod = s?.protocolSection?.statusModule || {};
    const designMod = s?.protocolSection?.designModule || {};
    const nct = idMod.nctId || "UNKNOWN";
    const title = idMod.briefTitle || idMod.officialTitle || nct;
    const status = statusMod.overallStatus || "UNKNOWN";
    const phases = Array.isArray(designMod.phases) ? designMod.phases.join("/") : "";
    summaries.push(`${nct} (${status}${phases ? `, ${phases}` : ""}): ${title}`);
    sources.push(`https://clinicaltrials.gov/study/${nct}`);
  }

  const answer = `ClinicalTrials.gov lists ${total} studies for "${q}". Top records: ${summaries.slice(0, 3).join(" | ")}`;
  return NextResponse.json({
    answer,
    brief: answer,
    total_matches: total,
    source_count: sources.length,
    sources,
    provider: "ClinicalTrials.gov API v2",
  });
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("question") || req.nextUrl.searchParams.get("query") || "";
  if (!q.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: question" }, { status: 400 });
  }
  return searchTrials(q);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const q = String(body?.question || body?.query || "");
  if (!q.trim()) {
    return NextResponse.json({ error: "Missing required field: question" }, { status: 400 });
  }
  return searchTrials(q);
}
