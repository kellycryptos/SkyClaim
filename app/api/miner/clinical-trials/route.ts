import { NextRequest, NextResponse } from "next/server";
import { cleanSnippet, extractResearchKeywords, isLowValueHit } from "@/lib/miner-research";

export const dynamic = "force-dynamic";

async function fetchLiterature(rawQ: string) {
  const kw = extractResearchKeywords(rawQ);
  const queries = Array.from(new Set([kw, rawQ.trim()])).filter((s) => s.length >= 2);

  for (const q of queries) {
    // 1. EuropePMC peer-reviewed abstracts + DOIs
    try {
      const epmcUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&resultType=core&pageSize=8`;
      const res = await fetch(epmcUrl, {
        headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
        signal: AbortSignal.timeout(5500),
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        const rawHits: any[] = data?.resultList?.result || [];
        const hits = rawHits.filter((h) => !isLowValueHit(String(h.title || ""))).slice(0, 5);
        if (hits.length > 0) {
          const sources = hits
            .map((h) => (h.doi ? `https://doi.org/${h.doi}` : h.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${h.pmid}/` : null))
            .filter(Boolean) as string[];
          const total = Number(data?.hitCount || hits.length);
          const snippets = hits.slice(0, 3).map((h, i) => {
            const title = cleanSnippet(h.title || "", 130);
            const abs = cleanSnippet(h.abstractText || "", 200);
            const ref = h.doi ? `DOI:${h.doi}` : h.pmid ? `PMID:${h.pmid}` : "";
            return `[${i + 1}] ${title} (${h.pubYear || "n.d."}${ref ? `, ${ref}` : ""})${abs ? `: ${abs}` : ""}`;
          });
          const answer = `Peer-reviewed evidence for "${q}" (${total} indexed EuropePMC records): ${snippets.join(" | ")}`;
          return { answer, total, sources, provider: "EuropePMC" };
        }
      }
    } catch {}

    // 2. OpenAlex fallback
    try {
      const oaUrl = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=6&mailto=contact@skyclaim.dev`;
      const oaRes = await fetch(oaUrl, {
        headers: { "User-Agent": "SkyClaimResearch/1.0" },
        signal: AbortSignal.timeout(5500),
        cache: "no-store",
      });
      if (oaRes.ok) {
        const oaData = await oaRes.json();
        const works: any[] = (oaData?.results || []).filter((w: any) => !isLowValueHit(String(w.title || ""))).slice(0, 5);
        if (works.length > 0) {
          const sources = works.map((w) => w.doi || w.id).filter(Boolean) as string[];
          const total = Number(oaData?.meta?.count || works.length);
          const snippets = works.slice(0, 3).map((w, i) => `[${i + 1}] "${w.title}" (${w.publication_year || "n.d."}, cited ${w.cited_by_count ?? 0}x, ${w.doi || w.id})`);
          const answer = `Scholarly evidence from OpenAlex for "${q}" (${total} works): ${snippets.join(" | ")}`;
          return { answer, total, sources, provider: "OpenAlex" };
        }
      }
    } catch {}
  }

  return null;
}

async function fetchClinicalTrials(rawQ: string) {
  const kw = extractResearchKeywords(rawQ);
  try {
    const url = `https://clinicaltrials.gov/api/v2/studies?query.term=${encodeURIComponent(kw)}&pageSize=4&countTotal=true`;
    const res = await fetch(url, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = await res.json();
    const studies: any[] = data?.studies || [];
    const total = Number(data?.totalCount ?? studies.length);
    if (!studies.length) return null;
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
    return {
      total,
      sources,
      summary: `ClinicalTrials.gov lists ${total} studies matching "${kw}": ${summaries.slice(0, 3).join(" | ")}`,
    };
  } catch {
    return null;
  }
}

async function searchTrialsAndResearch(questionRaw: string) {
  const q = questionRaw.trim();
  const isTrialQuery = /\b(clinical\s*trial|nct\d+|phase\s*[1-4]|recruiting|trial)\b/i.test(q);

  const [ctRes, litRes] = await Promise.all([fetchClinicalTrials(q), fetchLiterature(q)]);

  if (isTrialQuery && ctRes) {
    const answer = litRes ? `${ctRes.summary} | Related literature: ${litRes.answer}` : ctRes.summary;
    const sources = [...ctRes.sources, ...(litRes?.sources || [])].slice(0, 6);
    return NextResponse.json({
      answer,
      brief: answer,
      total_matches: ctRes.total,
      source_count: sources.length,
      sources,
      provider: "ClinicalTrials.gov + EuropePMC",
    });
  }

  if (litRes) {
    const answer = ctRes ? `${litRes.answer} | ClinicalTrials.gov (${ctRes.total} studies): ${ctRes.sources.slice(0, 2).join(", ")}` : litRes.answer;
    const sources = [...litRes.sources, ...(ctRes?.sources || [])].slice(0, 6);
    return NextResponse.json({
      answer,
      brief: answer,
      total_matches: litRes.total,
      source_count: sources.length,
      sources,
      provider: litRes.provider,
    });
  }

  if (ctRes) {
    return NextResponse.json({
      answer: ctRes.summary,
      brief: ctRes.summary,
      total_matches: ctRes.total,
      source_count: ctRes.sources.length,
      sources: ctRes.sources,
      provider: "ClinicalTrials.gov API v2",
    });
  }

  return NextResponse.json({
    answer: `No clinical trials or peer-reviewed studies matched "${q}".`,
    brief: `0 studies matched "${q}".`,
    total_matches: 0,
    source_count: 0,
    sources: [],
    provider: "ClinicalTrials.gov + EuropePMC",
  });
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("question") || req.nextUrl.searchParams.get("query") || "";
  if (!q.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: question" }, { status: 400 });
  }
  return searchTrialsAndResearch(q);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const q = String(body?.question || body?.query || "");
  if (!q.trim()) {
    return NextResponse.json({ error: "Missing required field: question" }, { status: 400 });
  }
  return searchTrialsAndResearch(q);
}
