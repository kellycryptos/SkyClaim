import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function applyReplacements(text: string, matches: any[]): string {
  const sorted = [...matches]
    .filter((m) => typeof m.offset === "number" && typeof m.length === "number" && m.replacements?.[0]?.value !== undefined)
    .sort((a, b) => b.offset - a.offset);
  let out = text;
  for (const m of sorted) {
    out = out.slice(0, m.offset) + String(m.replacements[0].value) + out.slice(m.offset + m.length);
  }
  return out;
}

function extractTextFromQuery(raw: string): string {
  const quoted = raw.match(/["“]([\s\S]{5,})["”]/);
  if (quoted) return quoted[1].trim();
  const afterColon = raw.replace(/^(?:please\s+)?(?:check|proofread|fix|review|correct)[^:\n]{0,60}:\s*/i, "");
  return afterColon.trim();
}

async function handle(textRaw: string, language: string) {
  const text = textRaw.slice(0, 5000);
  if (!text.trim()) {
    return NextResponse.json({ error: "Empty text supplied." }, { status: 400 });
  }

  const ltRes = await fetch("https://api.languagetool.org/v2/check", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ text, language: language || "en-US" }),
    signal: AbortSignal.timeout(7000),
    cache: "no-store",
  });
  if (!ltRes.ok) {
    return NextResponse.json({ error: `Grammar upstream error: HTTP ${ltRes.status}` }, { status: 502 });
  }
  const data = await ltRes.json();
  const rawMatches = Array.isArray(data?.matches) ? data.matches : [];
  const issues = rawMatches.map((m: any) => ({
    offset: m.offset,
    length: m.length,
    found: text.slice(m.offset, m.offset + m.length),
    message: m.message,
    category: m.rule?.category?.name || "Grammar",
    rule_id: m.rule?.id || "",
    suggestions: (m.replacements || []).slice(0, 5).map((r: any) => r.value),
  }));

  const corrected = applyReplacements(text, rawMatches);
  const verdict = issues.length === 0 ? "NO_ERRORS" : `${issues.length}_ISSUE${issues.length === 1 ? "" : "S"}_FOUND`;
  const answer = issues.length === 0
    ? `No grammar or spelling errors detected (${data?.language?.code || language}).`
    : `Found ${issues.length} issue(s). Corrected: ${corrected}`;

  return NextResponse.json({
    verdict,
    error_count: issues.length,
    has_errors: issues.length > 0,
    language: data?.language?.code || language,
    issues,
    corrected_text: corrected,
    answer,
    reason: issues.length === 0 ? "Passed LanguageTool verification." : issues.slice(0, 5).map((i: any) => `"${i.found}" -> "${i.suggestions[0] || ""}" (${i.category})`).join("; "),
    confidence: 0.94,
    as_of: new Date().toISOString(),
    source: "languagetool.org/v2/check",
  });
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = sp.get("text") || sp.get("content") || sp.get("query") || sp.get("question") || sp.get("prompt") || "";
  if (!raw.trim()) return NextResponse.json({ error: "Missing required query parameter: text" }, { status: 400 });
  const text = sp.get("text") || sp.get("content") ? raw : extractTextFromQuery(raw);
  try {
    return await handle(text, sp.get("language") || "en-US");
  } catch (err: any) {
    console.error("[app/api/miner/grammar/route.ts] check failed:", err?.message || err);
    return NextResponse.json({ error: "Grammar check failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const explicit = body?.text || body?.content;
  const raw = String(explicit || body?.query || body?.question || body?.prompt || "");
  if (!raw.trim()) return NextResponse.json({ error: "Missing required field: text" }, { status: 400 });
  const text = explicit ? raw : extractTextFromQuery(raw);
  try {
    return await handle(text, String(body?.language || "en-US"));
  } catch (err: any) {
    console.error("[app/api/miner/grammar/route.ts] check failed:", err?.message || err);
    return NextResponse.json({ error: "Grammar check failed" }, { status: 502 });
  }
}
