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

const TICKER_STOPWORDS = new Set([
  "HAS", "ITS", "THE", "AND", "FOR", "SEC", "USA", "CEO", "CFO", "COO", "CTO", "IPO", "ETF", "ARE", "DID", "WAS",
  "PDF", "ALL", "NEW", "NOT", "CAN", "HOW", "ANY", "ONE", "TWO", "OUT", "NOW", "EDGAR", "FORM", "FORMS", "FILE",
  "FILED", "FILING", "WHAT", "WHEN", "WHERE", "WHICH", "WHO", "WHY", "WITH", "FROM", "THAT", "THIS", "THOSE",
  "HAVE", "HAD", "DOES", "WILL", "WOULD", "COULD", "SHOULD", "LAST", "YEAR", "YEARS", "DATE", "DATES", "ABOUT",
  "INTO", "OVER", "UNDER", "AFTER", "HOLD", "INFO", "NEWS", "CHECK", "SHOW", "FIND", "LIST", "TELL", "GIVE",
  "ALSO", "BEEN", "MORE", "MOST", "THAN", "THEIR", "THEM", "THEN", "THEY", "ITEM", "ITEMS", "RISK", "DEBT",
  "CASH", "EPS", "USD", "EUR", "QTR", "FY", "Q1", "Q2", "Q3", "Q4", "INC", "CORP", "LTD", "LLC", "PLC", "CO",
  "ANY", "YES", "NO", "DID", "MAY", "JUNE", "JULY", "SEPT", "OCT", "NOV", "DEC", "JAN", "FEB", "MAR", "APR",
  "AUG", "ONLY", "BOTH", "EACH", "MADE", "SAID", "SOME", "SUCH", "VERY", "USED", "TIME", "DAYS", "WEEK", "VIEW",
  "PAGE", "LINK", "URL", "HTTP", "HTML", "JSON", "DATA", "NOTE", "TEXT", "READ", "COPY", "NEXT", "PAST", "TRUE",
  "FALSE", "OPEN", "NONE", "NULL", "PART", "FULL", "NAME", "TYPE", "CODE", "RATE", "HIGH", "LOW", "SALE", "SALES",
  "LOSS", "GAIN", "NET", "TAX", "LAW", "RULE", "BANK", "FUND", "BOND", "PLAN", "WARN", "DUE", "PER", "VIA",
]);

const WELL_KNOWN_ISSUERS: Record<string, { cik: string; ticker: string; title: string }> = {
  apple: { cik: "0000320193", ticker: "AAPL", title: "Apple Inc." },
  tesla: { cik: "0001318605", ticker: "TSLA", title: "Tesla, Inc." },
  microsoft: { cik: "0000789019", ticker: "MSFT", title: "Microsoft Corporation" },
  nvidia: { cik: "0001045810", ticker: "NVDA", title: "NVIDIA Corporation" },
  amazon: { cik: "0001018724", ticker: "AMZN", title: "Amazon.com, Inc." },
  alphabet: { cik: "0001652044", ticker: "GOOGL", title: "Alphabet Inc." },
  google: { cik: "0001652044", ticker: "GOOGL", title: "Alphabet Inc." },
  meta: { cik: "0001326801", ticker: "META", title: "Meta Platforms, Inc." },
  coinbase: { cik: "0001679788", ticker: "COIN", title: "Coinbase Global, Inc." },
  microstrategy: { cik: "0001050446", ticker: "MSTR", title: "Strategy Inc" },
  strategy: { cik: "0001050446", ticker: "MSTR", title: "Strategy Inc" },
  palantir: { cik: "0001321655", ticker: "PLTR", title: "Palantir Technologies Inc." },
  netflix: { cik: "0001065280", ticker: "NFLX", title: "Netflix, Inc." },
  berkshire: { cik: "0001067983", ticker: "BRK-B", title: "Berkshire Hathaway Inc." },
  jpmorgan: { cik: "0000019617", ticker: "JPM", title: "JPMorgan Chase & Co." },
  blackrock: { cik: "0002012383", ticker: "BLK", title: "BlackRock, Inc." },
  intel: { cik: "0000050863", ticker: "INTC", title: "Intel Corporation" },
  amd: { cik: "0000002488", ticker: "AMD", title: "Advanced Micro Devices, Inc." },
  boeing: { cik: "0000012927", ticker: "BA", title: "Boeing Co" },
  exxon: { cik: "0000034088", ticker: "XOM", title: "Exxon Mobil Corp" },
  pfizer: { cik: "0000078003", ticker: "PFE", title: "Pfizer Inc." },
  disney: { cik: "0001744489", ticker: "DIS", title: "Walt Disney Co" },
  salesforce: { cik: "0001108524", ticker: "CRM", title: "Salesforce, Inc." },
  oracle: { cik: "0001341439", ticker: "ORCL", title: "Oracle Corp" },
  robinhood: { cik: "0001783879", ticker: "HOOD", title: "Robinhood Markets, Inc." },
  circle: { cik: "0001876042", ticker: "CRCL", title: "Circle Internet Group, Inc." },
};

async function resolveCompany(tickerRaw: string, companyRaw: string, cikRaw: string, questionRaw: string) {
  if (cikRaw && /^\d{1,10}$/.test(cikRaw.trim())) {
    return { cik: padCik(cikRaw.trim()), ticker: tickerRaw.toUpperCase() || null, title: null };
  }
  const cikInQ = questionRaw.match(/\bCIK\s*[:#]?\s*(\d{4,10})\b/i);
  if (cikInQ) return { cik: padCik(cikInQ[1]), ticker: null, title: null };

  const tickers = await getTickers();
  const cleanTicker = tickerRaw.trim().replace(/^\$/, "").toUpperCase();
  if (cleanTicker) {
    const exact = tickers.find((t) => t.ticker.toUpperCase() === cleanTicker);
    if (exact) return { cik: padCik(exact.cik_str), ticker: exact.ticker, title: exact.title };
  }

  const hint = `${companyRaw} ${questionRaw}`.trim();
  const lowHint = hint.toLowerCase();

  // 1) Explicit ticker markers first: $TSLA, (TSLA), ticker: TSLA, symbol TSLA
  const explicitMarker = hint.match(/(?:\$([A-Z]{1,5})\b|\(([A-Z]{1,5})\)|\b(?:ticker|symbol)\s*[:=]?\s*([A-Z]{1,5})\b)/);
  if (explicitMarker) {
    const cand = (explicitMarker[1] || explicitMarker[2] || explicitMarker[3] || "").toUpperCase();
    if (cand && !TICKER_STOPWORDS.has(cand)) {
      const hit = tickers.find((t) => t.ticker.toUpperCase() === cand);
      if (hit) return { cik: padCik(hit.cik_str), ticker: hit.ticker, title: hit.title };
    }
  }

  // 2) Well-known issuer name map (prevents false ticker collision with words like "EDGAR" or "FILE")
  for (const [k, v] of Object.entries(WELL_KNOWN_ISSUERS)) {
    if (new RegExp(`\\b${k}\\b`, "i").test(lowHint)) return v;
  }

  // 3) Full / multi-word company name match from SEC company_tickers.json (top issuers ordered by cap/index)
  const cleanCompany = companyRaw.trim().toLowerCase();
  if (cleanCompany.length >= 3) {
    const byName = tickers.find((t) => t.title.toLowerCase().includes(cleanCompany));
    if (byName) return { cik: padCik(byName.cik_str), ticker: byName.ticker, title: byName.title };
  }
  for (const t of tickers.slice(0, 1500)) {
    const cleanedTitle = t.title
      .toLowerCase()
      .replace(/,?\s*\b(inc|corp|corporation|company|co|ltd|llc|plc|holdings|group|technologies|international|systems|enterprises)\b\.?/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleanedTitle.length >= 5 && new RegExp(`\\b${cleanedTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(lowHint)) {
      return { cik: padCik(t.cik_str), ticker: t.ticker, title: t.title };
    }
  }

  // 4) Strict fallback: uppercase 2-5 char ticker NOT in stopwords, prioritizing top 2000 issuers
  const rawTokens = (hint.match(/\b[A-Z]{2,5}\b/g) || []).filter((tok) => !TICKER_STOPWORDS.has(tok));
  for (const tok of rawTokens) {
    const hit = tickers.slice(0, 2000).find((t) => t.ticker.toUpperCase() === tok);
    if (hit) return { cik: padCik(hit.cik_str), ticker: hit.ticker, title: hit.title };
  }
  for (const tok of rawTokens) {
    const hit = tickers.find((t) => t.ticker.toUpperCase() === tok);
    if (hit) return { cik: padCik(hit.cik_str), ticker: hit.ticker, title: hit.title };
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
  const dateHints = [...questionRaw.matchAll(/\b(20\d{2}-\d{2}-\d{2})\b/g)].map((m) => m[1]);
  const allMatches: any[] = [];
  for (let i = 0; i < forms.length; i++) {
    const f = String(forms[i] || "").toUpperCase();
    // Strict exact form match (never confuse 10-Q with 10-Q/A unless exact returns zero hits).
    if (formFilter && f !== formFilter) continue;
    const acc = String(recent.accessionNumber?.[i] || "");
    const accClean = acc.replace(/-/g, "");
    const primaryDoc = String(recent.primaryDocument?.[i] || "");
    const filingDate = recent.filingDate?.[i] || null;
    const reportDate = recent.reportDate?.[i] || null;
    allMatches.push({
      form: f,
      filing_date: filingDate,
      report_date: reportDate,
      acceptance_datetime: recent.acceptanceDateTime?.[i] || null,
      accession_number: acc,
      items: Array.isArray(recent.items?.[i]) ? recent.items[i] : [],
      primary_document: primaryDoc || null,
      url: accClean && primaryDoc ? `https://www.sec.gov/Archives/edgar/data/${cikInt}/${accClean}/${primaryDoc}` : null,
      description: recent.primaryDocDescription?.[i] || null,
    });
  }
  if (allMatches.length === 0 && formFilter) {
    for (let i = 0; i < forms.length && allMatches.length < 6; i++) {
      const f = String(forms[i] || "").toUpperCase();
      if (!f.startsWith(formFilter)) continue;
      const acc = String(recent.accessionNumber?.[i] || "");
      const accClean = acc.replace(/-/g, "");
      const primaryDoc = String(recent.primaryDocument?.[i] || "");
      allMatches.push({
        form: f,
        filing_date: recent.filingDate?.[i] || null,
        report_date: recent.reportDate?.[i] || null,
        acceptance_datetime: recent.acceptanceDateTime?.[i] || null,
        accession_number: acc,
        items: Array.isArray(recent.items?.[i]) ? recent.items[i] : [],
        primary_document: primaryDoc || null,
        url: accClean && primaryDoc ? `https://www.sec.gov/Archives/edgar/data/${cikInt}/${accClean}/${primaryDoc}` : null,
        description: recent.primaryDocDescription?.[i] || null,
      });
    }
  }
  // Prefer filings whose report_date or filing_date matches any YYYY-MM-DD in the prompt.
  let matches = allMatches;
  if (dateHints.length > 0 && allMatches.length > 0) {
    const dated = allMatches.filter((m) => dateHints.includes(m.report_date) || dateHints.includes(m.filing_date));
    if (dated.length > 0) matches = dated;
  }
  matches = matches.slice(0, 6);

  const issuerName = sub.name || company.title || company.ticker || `CIK ${company.cik}`;
  const tickerOut = (Array.isArray(sub.tickers) && sub.tickers[0]) || company.ticker || null;
  if (!matches.length) {
    const summary = `SEC EDGAR checked for ${issuerName}${tickerOut ? ` (${tickerOut})` : ""} [CIK ${company.cik}]: no recent ${formFilter || "statutory"} filings found in the recent feed.`;
    return NextResponse.json({
      status: "not_found",
      cik: company.cik,
      issuer: issuerName,
      ticker: tickerOut,
      entity: `${issuerName}${tickerOut ? ` (${tickerOut})` : ""}`,
      filing_count: 0,
      form_filter: formFilter || null,
      filings: [],
      urls: [],
      summary,
      answer: summary,
      source: "sec-edgar-submissions",
      as_of: new Date().toISOString(),
    });
  }

  const latest = matches[0];
  const summary =
    `SEC EDGAR ${issuerName}${tickerOut ? ` (${tickerOut})` : ""}, CIK ${company.cik} ${latest.form}: ` +
    `accession=${latest.accession_number}, filingDate=${latest.filing_date}, reportDate=${latest.report_date || "n/a"}, ` +
    `accepted=${latest.acceptance_datetime || "n/a"}${latest.items?.length ? `, items=[${latest.items.join(",")}]` : ""}` +
    `${latest.url ? `, url=${latest.url}` : ""}.`;

  return NextResponse.json({
    status: "ok",
    cik: company.cik,
    issuer: issuerName,
    entity: `${issuerName}${tickerOut ? ` (${tickerOut})` : ""}`,
    ticker: tickerOut,
    filing_count: matches.length,
    form_filter: formFilter || null,
    latest_filing: latest,
    filings: matches,
    urls: matches.map((m) => m.url).filter(Boolean),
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
