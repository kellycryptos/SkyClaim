import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function unique<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}

function extractStructured(text: string, requestedFields: string[]) {
  const emails = unique(text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []);
  const urls = unique(text.match(/https?:\/\/[^\s"'<>)]+/g) || []);
  const phones = unique((text.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g) || []).map((s) => s.trim()));
  const dates = unique([
    ...(text.match(/\b\d{4}-\d{2}-\d{2}\b/g) || []),
    ...(text.match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g) || []),
    ...(text.match(/\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+\d{4}\b/gi) || []),
  ]);
  const amounts = unique([
    ...(text.match(/(?:\$|€|£|¥|AUD\s?|CAD\s?|USD\s?|EUR\s?|GBP\s?)\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?/g) || []),
    ...(text.match(/\b\d{1,3}(?:,\d{3})*(?:\.\d{2})\s?(?:USD|EUR|GBP|AUD|CAD|JPY|CHF|SEK)\b/gi) || []),
  ]);
  const percentages = unique(text.match(/\b\d+(?:\.\d+)?%/g) || []);
  const ids = unique(text.match(/\b(?:INV|ORD|PO|REF|TX|ID|TICKET|CASE|RECEIPT)[-#:\s]?[A-Z0-9]{4,}\b/gi) || []);

  // Key: Value inline pairs (e.g. "Total: $42.50", "Merchant: Acme Coffee")
  const keyValues: Record<string, string> = {};
  for (const line of text.split(/\r?\n|;/)) {
    const kv = line.match(/^\s*([A-Za-z][A-Za-z0-9 _-]{1,28})\s*[:=]\s*([^\r\n;]{1,120})\s*$/);
    if (kv) keyValues[kv[1].trim().toLowerCase().replace(/\s+/g, "_")] = kv[2].trim();
  }

  // Try merchant / org extraction
  const merchant =
    keyValues.merchant ||
    keyValues.vendor ||
    keyValues.company ||
    keyValues.store ||
    keyValues.seller ||
    (text.match(/(?:at|from|by|merchant[:\s]+)\s*([A-Z][A-Za-z0-9&.,' -]{2,35}(?:Inc\.?|LLC|Ltd\.?|Corp\.?|GmbH|Co\.?|Coffee|Market|Store)?)/)?.[1]?.trim() || null);

  // Total amount heuristic
  const totalMatch = text.match(/(?:total|amount due|grand total|balance due)[:\s]*((?:\$|€|£|¥|USD|EUR|GBP)?\s?\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/i);
  const total = keyValues.total || keyValues.amount_due || (totalMatch ? totalMatch[1].trim() : amounts[amounts.length - 1] || null);

  // Named entities (capitalized multi-word spans)
  const entities = unique(
    (text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3}\b/g) || [])
      .filter((e) => !/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/.test(e))
  ).slice(0, 20);

  const fields: Record<string, any> = {
    ...keyValues,
    merchant: merchant || undefined,
    date: keyValues.date || dates[0] || undefined,
    total: total || undefined,
    emails: emails.length ? emails : undefined,
    urls: urls.length ? urls : undefined,
    phones: phones.length ? phones : undefined,
    dates: dates.length ? dates : undefined,
    amounts: amounts.length ? amounts : undefined,
    percentages: percentages.length ? percentages : undefined,
    identifiers: ids.length ? ids : undefined,
  };
  Object.keys(fields).forEach((k) => fields[k] === undefined && delete fields[k]);

  // If caller asked for specific field names, surface them cleanly
  const requestedResult: Record<string, any> = {};
  for (const rf of requestedFields) {
    const key = rf.toLowerCase().trim().replace(/\s+/g, "_");
    requestedResult[key] = fields[key] ?? keyValues[key] ?? null;
  }

  const summaryParts: string[] = [];
  if (merchant) summaryParts.push(`merchant=${merchant}`);
  if (fields.date) summaryParts.push(`date=${fields.date}`);
  if (total) summaryParts.push(`total=${total}`);
  if (emails.length) summaryParts.push(`emails=${emails.length}`);
  if (urls.length) summaryParts.push(`urls=${urls.length}`);
  if (phones.length) summaryParts.push(`phones=${phones.length}`);
  if (ids.length) summaryParts.push(`ids=${ids.join("/")}`);
  const summary = summaryParts.length ? `Extracted: ${summaryParts.join(", ")}.` : `Extracted ${Object.keys(fields).length} structured field group(s).`;

  return {
    title: merchant || keyValues.title || keyValues.subject || "Extracted Content",
    content: text.slice(0, 1000),
    url: urls[0] || "",
    fields: requestedFields.length ? { ...fields, ...requestedResult } : fields,
    entities,
    emails,
    urls,
    phones,
    dates,
    amounts,
    percentages,
    identifiers: ids,
    merchant,
    date: fields.date || null,
    total,
    summary,
    brief: summary,
    verdict: summary,
    answer: summary,
    reason: `Deterministic extraction found ${Object.keys(fields).length} populated field(s) and ${entities.length} entity span(s).`,
    confidence: Object.keys(fields).length > 0 ? 0.92 : 0.45,
    as_of: new Date().toISOString(),
    source: "skyclaim-structured-extractor-v1",
  };
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = sp.get("content") || sp.get("text") || sp.get("query") || sp.get("question") || sp.get("prompt") || "";
  if (!raw.trim()) return NextResponse.json({ error: "Missing required query parameter: content" }, { status: 400 });
  const rf = (sp.get("fields") || "").split(",").map((s) => s.trim()).filter(Boolean);
  return NextResponse.json(extractStructured(raw, rf));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = String(body?.content || body?.text || body?.query || body?.question || body?.prompt || "");
  if (!raw.trim()) return NextResponse.json({ error: "Missing required field: content" }, { status: 400 });
  const rf = Array.isArray(body?.fields)
    ? body.fields.map(String).filter(Boolean)
    : String(body?.fields || "").split(",").map((s) => s.trim()).filter(Boolean);
  return NextResponse.json(extractStructured(raw, rf));
}
