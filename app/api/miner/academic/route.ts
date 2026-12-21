import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function searchLiterature(qRaw: string) {
  const q = qRaw.trim();

  // 1. Primary: EMBL-EBI EuropePMC REST API
  try {
    const epmcUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=${encodeURIComponent(q)}&format=json&resultType=core&pageSize=5`;
    const res = await fetch(epmcUrl, {
      headers: { "User-Agent": "SkyClaim-Telegraph-Miner/1.0" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      const hits: any[] = data?.resultList?.result || [];
      if (hits.length > 0) {
        const titles = hits.map((h) => String(h.title || "").replace(/<[^>]+>/g, "").trim()).filter(Boolean);
        const dois = hits.map((h) => h.doi).filter(Boolean);
        const sources = hits
          .map((h) => (h.doi ? `https://doi.org/${h.doi}` : h.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${h.pmid}/` : null))
          .filter(Boolean);
        const total = Number(data?.hitCount || hits.length);
        const summaryLines = hits.slice(0, 3).map(
          (h, idx) =>
            `${idx + 1}. "${String(h.title || "").replace(/<[^>]+>/g, "").trim()}" (${h.pubYear || "n.d."}${h.journalTitle ? `, ${h.journalTitle}` : ""}${h.doi ? `, DOI: ${h.doi}` : ""})`
        );
        const brief = `Found ${total} peer-reviewed results in EuropePMC for "${q}". Top matches: ${summaryLines.join(" | ")}`;
        return NextResponse.json({
          answer: brief,
          brief,
          paper_titles: titles,
          dois,
          total_matches: total,
          source_count: sources.length,
          sources,
          provider: "EuropePMC",
        });
      }
    }
  } catch {}

  // 2. Fallback: OpenAlex scholarly API (zero key, fast)
  try {
    const oaUrl = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per-page=5&mailto=contact@skyclaim.dev`;
    const oaRes = await fetch(oaUrl, {
      headers: { "User-Agent": "SkyClaimResearch/1.0" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    if (oaRes.ok) {
      const oaData = await oaRes.json();
      const works: any[] = oaData?.results || [];
      if (works.length > 0) {
        const titles = works.map((w) => String(w.title || "").trim()).filter(Boolean);
        const dois = works.map((w) => (w.doi ? String(w.doi).replace(/^https?:\/\/doi\.org\//i, "") : null)).filter(Boolean);
        const sources = works.map((w) => w.doi || w.id).filter(Boolean);
        const total = Number(oaData?.meta?.count || works.length);
        const summaryLines = works.slice(0, 3).map(
          (w, idx) => `${idx + 1}. "${w.title}" (${w.publication_year || "n.d."}${w.doi ? `, ${w.doi}` : ""})`
        );
        const brief = `Found ${total} scholarly works in OpenAlex for "${q}". Top matches: ${summaryLines.join(" | ")}`;
        return NextResponse.json({
          answer: brief,
          brief,
          paper_titles: titles,
          dois,
          total_matches: total,
          source_count: sources.length,
          sources,
          provider: "OpenAlex",
        });
      }
    }
  } catch {}

  // 3. Fallback: Crossref Works API
  try {
    const crUrl = `https://api.crossref.org/works?query=${encodeURIComponent(q)}&rows=5`;
    const crRes = await fetch(crUrl, {
      headers: { "User-Agent": "SkyClaimResearch/1.0 (mailto:contact@skyclaim.dev)" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    if (crRes.ok) {
      const crData = await crRes.json();
      const items: any[] = crData?.message?.items || [];
      const titles = items.map((it) => (Array.isArray(it.title) ? it.title[0] : it.title)).filter(Boolean);
      const dois = items.map((it) => it.DOI).filter(Boolean);
      const sources = dois.map((d) => `https://doi.org/${d}`);
      const total = Number(crData?.message?.["total-results"] || items.length);
      const brief = `Found ${total} scholarly records in Crossref for "${q}": ${titles.slice(0, 3).join("; ")}.`;

      return NextResponse.json({
        answer: brief,
        brief,
        paper_titles: titles,
        dois,
        total_matches: total,
        source_count: sources.length,
        sources,
        provider: "Crossref",
      });
    }
  } catch {}

  return NextResponse.json({ error: "Upstream academic search APIs unavailable." }, { status: 502 });
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("query") || req.nextUrl.searchParams.get("question") || "";
  if (!q.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: query" }, { status: 400 });
  }
  return searchLiterature(q);
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const q = String(body?.query || body?.question || "");
  if (!q.trim()) {
    return NextResponse.json({ error: "Missing required field: query" }, { status: 400 });
  }
  return searchLiterature(q);
}
