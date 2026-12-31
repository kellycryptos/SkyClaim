import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SEC_HEADERS = {
  "User-Agent": "SkyClaimTelegraph/1.0 (https://skyclaimpro.vercel.app; contact@skyclaimpro.vercel.app)",
  Accept: "application/json",
};

interface TickerEntry {
  cik_str: number;
  ticker: string;
  title: string;
}

let cachedTickers: { fetchedAt: number; list: TickerEntry[] } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000;

async function getTickers(): Promise<TickerEntry[]> {
  if (cachedTickers && Date.now() - cachedTickers.fetchedAt < CACHE_TTL_MS) {
    return cachedTickers.list;
  }
  const res = await fetch("https://www.sec.gov/files/company_tickers.json", {
    headers: SEC_HEADERS,
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`SEC tickers HTTP ${res.status}`);
  const data = await res.json();
  const list: TickerEntry[] = Object.values(data || {});
  cachedTickers = { fetchedAt: Date.now(), list };
  return list;
}

function padCik(cik: number | string): string {
  return String(cik).replace(/\D/g, "").padStart(10, "0");
}

function detectForm(raw: string): string {
  const m = raw.match(/\b(10-K|10-Q|8-K|20-F|6-K|S-1|S-3|S-8|DEF\s*14A|13F-HR|424B\d|FORM\s+4)\b/i);
  if (!m) return "";
  return m[1].toUpperCase().replace(/\s+/g, " ");
}

async function resolveCompany(tickerRaw: string, companyRaw: string, cikRaw: string, questionRaw: string) {
  if (cikRaw && /^\d{1,10}$/.test(cikRaw.trim())) {
    return { cik: padCik(cikRaw.trim()), ticker: tickerRaw.toUpperCase() || null, title: null };
  }
  const cikInQ = questionRaw.match(/\bCIK\s*[:#]?\s*(\d{4,10})\b/i);
  if (cikInQ) return { cik: padCik(cikInQ[1]), ticker: null, title: null };

  const tickers = await getTickers();
  const cleanTicker = tickerRaw.trim().toUpperCase();
  if (cleanTicker) {
    const exact = tickers.find((t) => t.ticker.toUpperCase() === cleanTicker);
    if (exact) return { cik: padCik(exact.cik_str), ticker: exact.ticker, title: exact.title };
  }

  const hint = `${companyRaw} ${questionRaw}`.trim();
  const upperHint = hint.toUpperCase();

  // Check exact ticker token (prefer known uppercase 2-5 letter tickers not matching common words).
  const skip = new Set(["HAS", "ITS", "THE", "AND", "FOR", "SEC", "USA", "CEO", "CFO", "IPO", "ETF", "ARE", "DID", "WAS", "PDF", "ALL", "NEW", "NOT", "CAN", "HOW", "ANY", "ONE", "TWO", "OUT", "NOW"]);
  const rawTokens = hint.match(/\b[A-Z]{2,5}\b/g) || [];
  for (const tok of rawTokens) {
    if (skip.has(tok)) continue;
    const hit = tickers.find((t) => t.ticker.toUpperCase() === tok);
    if (hit) return { cik: padCik(hit.cik_str), ticker: hit.ticker, title: hit.title };
  }

  // Match company name substring against top issuers first.
  const lowHint = hint.toLowerCase();
  for (const t of tickers.slice(0, 2500)) {
    const firstWord = t.title.toLowerCase().split(/[\s,./-]+/)[0];
    if (firstWord && firstWord.length >= 4 && new RegExp(`\\b${firstWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(lowHint)) {
      if (upperHint.includes(t.ticker.toUpperCase()) || lowHint.includes(firstWord)) {
        return { cik: padCik(t.cik_str), ticker: t.ticker, title: t.title };
      }
    }
  }
  return null;
}

async function handleEdgar(tickerRaw: string, companyRaw: string, cikRaw: string, formRaw: string, questionRaw: string) {
  const company = await resolveCompany(tickerRaw, companyRaw, cikRaw, questionRaw);
  if (!company) {
    return NextResponse.json(
      { status: "not_found", summary: "Could not resolve an SEC EDGAR issuer from the supplied ticker, company name, or CIK." },
      { status: 404 }
    );
  }
  const subRes = await fetch(`https://data.sec.gov/submissions/CIK${company.cik}.json`, {
    headers: SEC_HEADERS,
    signal: AbortSignal.timeout(6500),
    cache: "no-store",
  });
  if (!subRes.ok) {
    return NextResponse.json({ status: "error", error: "SEC EDGAR submissions lookup failed." }, { status: 502 });
  }
  const sub = await subRes.json();
  const recent = sub?.filings?.recent || {};
  const forms: string[] = Array.isArray(recent.form) ? recent.form : [];
  const formFilter = (formRaw.trim().toUpperCase() || detectForm(questionRaw)).replace(/^FORM\s+/, "");

  const cikInt = String(Number(company.cik));
  const matches: any[] = [];
  for (let i = 0; i < forms.length && matches.length < 6; i++) {
    const f = String(forms[i] || "").toUpperCase();
    if (formFilter && f !== formFilter && !f.startsWith(formFilter)) continue;
    const acc = String(recent.accessionNumber?.[i] || "");
    const accClean = acc.replace(/-/g, "");
    const primaryDoc = String(recent.primaryDocument?.[i] || "");
    matches.push({
      form: f,
      filing_date: recent.filingDate?.[i] || null,
      report_date: recent.reportDate?.[i] || null,
      acceptance_datetime: recent.acceptanceDateTime?.[i] || null,
      accession_number: acc,
      primary_document: primaryDoc || null,
      url: accClean && primaryDoc ? `https://www.sec.gov/Archives/edgar/data/${cikInt}/${accClean}/${primaryDoc}` : null,
      description: recent.primaryDocDescription?.[i] || null,
    });
  }

  const issuerName = sub.name || company.title || company.ticker || `CIK ${company.cik}`;
  const tickerOut = (Array.isArray(sub.tickers) && sub.tickers[0]) || company.ticker || null;
  if (!matches.length) {
    const summary = `SEC EDGAR checked for ${issuerName}${tickerOut ? ` (${tickerOut})` : ""} [CIK ${company.cik}]: no recent ${formFilter || "statutory"} filings found in the recent feed.`;
    return NextResponse.json({
      status: "not_found",
      cik: company.cik,
      issuer: issuerName,
      ticker: tickerOut,
      form_filter: formFilter || null,
      filings: [],
      summary,
      answer: summary,
      source: "sec-edgar-submissions",
      as_of: new Date().toISOString(),
    });
  }

  const latest = matches[0];
  const summary =
    `SEC EDGAR latest${formFilter ? ` ${formFilter}` : ""} filing for ${issuerName}${tickerOut ? ` (${tickerOut})` : ""} [CIK ${company.cik}]: ` +
    `${latest.form} filed ${latest.filing_date} (accepted ${latest.acceptance_datetime || "n/a"}, report date ${latest.report_date || "n/a"}, accession ${latest.accession_number}).` +
    `${latest.url ? ` Document: ${latest.url}` : ""}`;

  return NextResponse.json({
    status: "ok",
    cik: company.cik,
    issuer: issuerName,
    ticker: tickerOut,
    form_filter: formFilter || null,
    latest_filing: latest,
    filings: matches,
    summary,
    answer: summary,
    source: "sec-edgar-submissions",
    as_of: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const ticker = sp.get("ticker") || sp.get("symbol") || "";
  const company = sp.get("company") || sp.get("issuer") || "";
  const cik = sp.get("cik") || "";
  const form = sp.get("form") || sp.get("filing_type") || "";
  const q = sp.get("question") || sp.get("query") || sp.get("prompt") || sp.get("q") || "";
  if (!ticker.trim() && !company.trim() && !cik.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing ticker, company, cik, or question parameter." }, { status: 400 });
  }
  try {
    return await handleEdgar(ticker, company, cik, form, q);
  } catch (err: any) {
    console.error("[sec-edgar] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "SEC EDGAR lookup failed." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const ticker = String(body?.ticker || body?.symbol || "");
  const company = String(body?.company || body?.issuer || "");
  const cik = String(body?.cik || "");
  const form = String(body?.form || body?.filing_type || "");
  const q = String(body?.question || body?.query || body?.prompt || body?.q || "");
  if (!ticker.trim() && !company.trim() && !cik.trim() && !q.trim()) {
    return NextResponse.json({ status: "error", error: "Missing ticker, company, cik, or question field." }, { status: 400 });
  }
  try {
    return await handleEdgar(ticker, company, cik, form, q);
  } catch (err: any) {
    console.error("[sec-edgar] failed:", err?.message || err);
    return NextResponse.json({ status: "error", error: "SEC EDGAR lookup failed." }, { status: 502 });
  }
}
