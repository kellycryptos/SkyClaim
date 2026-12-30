import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DOMAIN_PROFILES: Record<string, string[]> = {
  billing: ["bill", "billing", "invoice", "charge", "charged", "refund", "payment", "card", "subscription", "fee", "price", "pricing", "overcharged", "receipt", "renew", "renewal", "cancel", "plan", "upgrade", "downgrade", "payout", "wire", "ach", "credit"],
  technical: ["bug", "error", "crash", "timeout", "500", "404", "api", "endpoint", "sdk", "deploy", "server", "database", "latency", "slow", "broken", "exception", "stack", "integration", "webhook", "ssl", "tls", "dns", "config", "failed", "failing", "outage", "down", "sync"],
  account: ["login", "log in", "password", "reset", "2fa", "mfa", "otp", "locked", "lock", "access", "permission", "role", "signup", "sign up", "register", "email", "verify", "verification", "suspended", "banned", "profile", "delete", "username", "sso", "oauth"],
  security: ["phishing", "scam", "fraud", "hack", "hacked", "breach", "leak", "unauthorized", "exploit", "vulnerability", "cve", "malware", "spam", "suspicious", "compromised", "token", "stolen", "spoof", "attack"],
  shipping: ["ship", "shipping", "delivery", "deliver", "delivered", "package", "parcel", "tracking", "delay", "delayed", "lost", "carrier", "courier", "customs", "address", "transit", "warehouse", "order"],
  sales: ["demo", "quote", "enterprise", "discount", "trial", "seat", "seats", "contract", "procurement", "rfp", "vendor", "partnership", "license", "licensing", "budget", "buy", "purchase"],
  legal: ["gdpr", "ccpa", "privacy", "terms", "tos", "compliance", "audit", "soc2", "subpoena", "lawsuit", "attorney", "counsel", "copyright", "trademark", "dmca", "liability", "indemnity", "nda", "dpa"],
  feature: ["feature", "request", "roadmap", "enhancement", "suggestion", "support", "dark mode", "export", "import", "integration", "would love", "please add"],
  positive: ["great", "love", "amazing", "excellent", "awesome", "fantastic", "happy", "satisfied", "recommend", "thank", "best", "good"],
  negative: ["terrible", "awful", "horrible", "worst", "bad", "hate", "broken", "refund", "scam", "disappointed", "angry", "useless"],
  urgent: ["urgent", "asap", "immediately", "emergency", "critical", "outage", "down", "sev0", "sev1", "blocked", "production"],
  spam: ["crypto giveaway", "free money", "click here", "limited time", "act now", "wire transfer", "lottery", "winner", "viagra", "casino", "unsubscribe"],
  news: ["announced", "reported", "according", "press release", "breaking", "journalist", "quarter", "earnings", "merger", "acquisition"],
  finance: ["stock", "equity", "dividend", "yield", "bond", "forex", "fx", "inflation", "gdp", "cpi", "interest rate", "revenue", "ebitda", "margin", "profit", "loss", "valuation"],
  sports: ["goal", "score", "match", "game", "win", "tournament", "championship", "league", "player", "coach", "season", "nba", "nfl", "epl", "fifa"],
  health: ["patient", "clinical", "trial", "symptom", "diagnosis", "drug", "medication", "dose", "therapy", "doctor", "hospital", "vaccine", "disease"],
};

function parseLabelsFromQuery(raw: string): string[] {
  const m = raw.match(/(?:as|into|between|categories?|labels?)[:\s]+([^:?.\n]{3,140}?)(?:\s*:\s|['"“])/i);
  if (!m) return [];
  return m[1]
    .replace(/\b(?:or|and|one of|the following)\b/gi, ",")
    .split(/[,;|/]/)
    .map((s) => s.replace(/\b(?:issue|ticket|category|label)\b/gi, "").trim())
    .filter((s) => s.length >= 2 && s.length <= 32);
}

function extractBodyText(raw: string): string {
  const quoted = raw.match(/['"“]([\s\S]{4,})['"”]/);
  if (quoted) return quoted[1].trim();
  const afterColon = raw.match(/:\s*([\s\S]{6,})$/);
  if (afterColon) return afterColon[1].trim();
  return raw.trim();
}

function scoreLabel(textLow: string, tokens: Set<string>, label: string): number {
  const lLow = label.toLowerCase().trim();
  let score = 0;
  // Direct label mention in body text
  if (textLow.includes(lLow)) score += 3.0;
  const labelWords = lLow.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
  for (const lw of labelWords) {
    if (tokens.has(lw)) score += 2.0;
    const prof = DOMAIN_PROFILES[lw];
    if (prof) {
      for (const kw of prof) {
        if (kw.includes(" ")) {
          if (textLow.includes(kw)) score += 1.6;
        } else if (tokens.has(kw)) {
          score += 1.3;
        }
      }
    }
    // Partial match against profile keys
    for (const [pk, kws] of Object.entries(DOMAIN_PROFILES)) {
      if (pk.includes(lw) || lw.includes(pk)) {
        for (const kw of kws) {
          if (tokens.has(kw)) score += 0.9;
        }
      }
    }
  }
  return Number(score.toFixed(3));
}

function classify(text: string, labels: string[]) {
  const candidateLabels = labels.length > 0 ? labels : ["billing", "technical", "account", "security", "shipping", "sales", "legal", "general"];
  const textLow = text.toLowerCase();
  const tokens = new Set(textLow.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean));

  const scored = candidateLabels.map((label) => ({
    label,
    raw_score: scoreLabel(textLow, tokens, label),
  })).sort((a, b) => b.raw_score - a.raw_score);

  const total = scored.reduce((a, b) => a + b.raw_score, 0);
  const top = scored[0];
  const withProb = scored.map((s) => ({
    label: s.label,
    score: total > 0 ? Number((s.raw_score / total).toFixed(4)) : Number((1 / scored.length).toFixed(4)),
    raw_score: s.raw_score,
  }));

  const predicted = total > 0 ? top.label : (labels[0] || "general");
  const confidence = total > 0 ? Number(Math.min(0.97, Math.max(0.51, withProb[0].score)).toFixed(3)) : 0.35;
  const answer = `Category: ${predicted} (confidence ${confidence}).`;

  return {
    category: predicted,
    label: predicted,
    verdict: predicted,
    labels: withProb.filter((x) => x.raw_score > 0).map((x) => x.label),
    scores: withProb,
    confidence,
    answer,
    reason: total > 0
      ? `Top match "${predicted}" (${withProb[0].score}) across ${candidateLabels.length} candidate label(s).`
      : `No strong keyword hit; defaulted to "${predicted}".`,
    as_of: new Date().toISOString(),
    source: "skyclaim-taxonomy-classifier-v1",
  };
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const explicitText = sp.get("text") || sp.get("content");
  const raw = explicitText || sp.get("query") || sp.get("question") || sp.get("prompt") || "";
  if (!raw.trim()) return NextResponse.json({ error: "Missing required query parameter: text" }, { status: 400 });
  const rawLabels = sp.get("labels") || sp.get("categories") || "";
  const labels = rawLabels
    ? rawLabels.split(",").map((s) => s.trim()).filter(Boolean)
    : parseLabelsFromQuery(raw);
  return NextResponse.json(classify(explicitText ? raw : extractBodyText(raw), labels));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const explicitText = body?.text || body?.content;
  const raw = String(explicitText || body?.query || body?.question || body?.prompt || "");
  if (!raw.trim()) return NextResponse.json({ error: "Missing required field: text" }, { status: 400 });
  let labels: string[] = [];
  if (Array.isArray(body?.labels)) labels = body.labels.map(String).filter(Boolean);
  else if (Array.isArray(body?.categories)) labels = body.categories.map(String).filter(Boolean);
  else if (typeof body?.labels === "string") labels = body.labels.split(",").map((s: string) => s.trim()).filter(Boolean);
  else labels = parseLabelsFromQuery(raw);
  return NextResponse.json(classify(explicitText ? raw : extractBodyText(raw), labels));
}
