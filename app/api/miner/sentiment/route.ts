import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const POS_WORDS: Record<string, number> = {
  amazing: 3.2, awesome: 3.1, excellent: 3.2, outstanding: 3.4, fantastic: 3.1, wonderful: 3.0, brilliant: 3.1,
  superb: 3.2, phenomenal: 3.4, love: 2.8, loved: 2.8, loving: 2.5, great: 2.4, good: 1.7, best: 2.9, better: 1.5,
  happy: 2.4, delighted: 2.9, thrilled: 3.0, pleased: 2.0, satisfied: 2.0, impressed: 2.3, impressive: 2.3,
  fast: 1.3, quick: 1.2, smooth: 1.5, reliable: 2.0, dependable: 1.9, seamless: 2.2, intuitive: 1.8, clean: 1.2,
  helpful: 2.0, friendly: 2.0, responsive: 1.8, polite: 1.7, professional: 1.7, efficient: 1.8, easy: 1.5,
  recommend: 2.2, recommended: 2.2, worth: 1.5, valuable: 2.0, perfect: 3.0, solid: 1.6, strong: 1.6,
  win: 2.0, winning: 2.0, profit: 1.8, profitable: 2.0, surge: 1.8, surged: 1.8, rally: 1.7, growth: 1.6,
  exceeded: 2.3, exceed: 2.0, outperform: 2.1, outperformed: 2.2, upgrade: 1.5, success: 2.2, successful: 2.3,
  enjoy: 2.0, enjoyed: 2.0, beautiful: 2.4, crisp: 1.4, accurate: 2.0, clear: 1.2, generous: 1.9, fair: 1.3,
  thank: 1.5, thanks: 1.5, grateful: 2.2, glad: 1.8, fine: 0.7, nice: 1.6, cool: 1.2, sturdy: 1.6,
  comfortable: 1.8, affordable: 1.6, cheap: 0.8, safe: 1.6, secure: 1.8, trusted: 2.0, trustworthy: 2.2,
  exciting: 2.2, excited: 2.2, bullish: 2.3, optimistic: 2.1, positive: 1.8, approved: 1.5, innovative: 2.0,
};

const NEG_WORDS: Record<string, number> = {
  terrible: -3.2, awful: -3.2, horrible: -3.3, worst: -3.4, pathetic: -3.0, atrocious: -3.3, dreadful: -3.0,
  disaster: -3.1, nightmare: -3.0, scam: -3.4, fraud: -3.3, fraudulent: -3.3, fake: -2.6, trash: -2.8,
  garbage: -2.8, useless: -2.8, worthless: -2.9, broken: -2.5, broke: -2.3, dead: -2.4, failed: -2.4,
  fail: -2.2, failure: -2.4, bad: -2.1, poor: -2.1, weak: -1.6, disappointing: -2.4, disappointed: -2.3,
  disappointment: -2.4, frustrating: -2.2, frustrated: -2.2, angry: -2.3, furious: -2.9, hate: -3.0, hated: -3.0,
  dislike: -1.9, regret: -2.1, refund: -1.4, cancel: -1.5, cancelled: -1.5, canceled: -1.5, slow: -1.4,
  laggy: -1.8, buggy: -2.1, bug: -1.4, crash: -2.4, crashed: -2.4, crashing: -2.4, freeze: -1.8, error: -1.6,
  errors: -1.6, issue: -1.1, issues: -1.1, problem: -1.4, problems: -1.4, defect: -2.2, defective: -2.4,
  damaged: -2.2, rude: -2.5, unhelpful: -2.2, unresponsive: -2.2, ignored: -2.0, delay: -1.5, delayed: -1.6,
  late: -1.4, missing: -1.6, lost: -1.8, wrong: -1.9, inaccurate: -2.0, misleading: -2.3, deceptive: -2.6,
  overpriced: -2.0, expensive: -1.3, ugly: -1.8, confusing: -1.7, complicated: -1.2, difficult: -1.3,
  hard: -0.9, painful: -2.1, annoyance: -1.7, annoying: -1.9, unpleasant: -2.0, unacceptable: -2.7,
  dangerous: -2.3, unsafe: -2.4, insecure: -2.3, breach: -2.5, hacked: -2.7, loss: -1.9, losses: -2.0,
  drop: -1.2, dropped: -1.4, plunged: -2.4, plummeted: -2.5, bearish: -2.2, pessimistic: -2.0, negative: -1.8,
  rejected: -1.9, never: -1.0, stuck: -1.4, leak: -1.8, leaked: -2.0, complain: -1.8, complaint: -1.8,
  mediocre: -1.4, underwhelming: -1.9, flaky: -1.9, unreliable: -2.2, outage: -2.3,
};

const NEGATORS = new Set(["not", "no", "never", "neither", "nor", "nothing", "nowhere", "hardly", "barely", "scarcely", "without", "dont", "don't", "didnt", "didn't", "isnt", "isn't", "wasnt", "wasn't", "werent", "weren't", "wont", "won't", "cant", "can't", "couldnt", "couldn't", "shouldnt", "shouldn't", "wouldnt", "wouldn't"]);
const INTENSIFIERS: Record<string, number> = {
  very: 1.35, extremely: 1.55, incredibly: 1.5, really: 1.3, super: 1.4, totally: 1.35, completely: 1.4,
  absolutely: 1.5, utterly: 1.45, deeply: 1.3, hugely: 1.4, massively: 1.45, terribly: 1.4, remarkably: 1.35,
  slightly: 0.65, somewhat: 0.7, mildly: 0.6, barely: 0.5,
};
const CONTRAST_WORDS = new Set(["but", "however", "although", "though", "yet", "nevertheless", "nonetheless", "despite"]);

function extractText(raw: string): string {
  const quoted = raw.match(/['"“]([\s\S]{4,})['"”]/);
  if (quoted) return quoted[1].trim();
  return raw.replace(/^(?:what(?:'s| is) the sentiment of|analyze (?:the )?sentiment of|sentiment analysis for)[^:\n]{0,50}:\s*/i, "").trim();
}

function scoreSentiment(text: string) {
  const clauses = text.split(/\b(?:but|however|although|though|yet)\b/i);
  const tokens = text.toLowerCase().replace(/[^a-z0-9'\s!?]/g, " ").split(/\s+/).filter(Boolean);
  let posSum = 0;
  let negSum = 0;
  let hits = 0;
  const matchedPos: string[] = [];
  const matchedNeg: string[] = [];
  let seenContrast = false;

  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    if (CONTRAST_WORDS.has(w)) {
      seenContrast = true;
      continue;
    }
    const base = POS_WORDS[w] ?? NEG_WORDS[w];
    if (base === undefined) continue;
    let val = base;

    // Look back up to 3 words for negation or intensifier
    let negated = false;
    let mult = 1.0;
    for (let j = Math.max(0, i - 3); j < i; j++) {
      const prev = tokens[j];
      if (NEGATORS.has(prev)) negated = true;
      if (INTENSIFIERS[prev] !== undefined) mult *= INTENSIFIERS[prev];
    }
    if (negated) val *= -0.78;
    val *= mult;
    // Slight recency boost after contrast conjunctions ("great food, but terrible service")
    if (seenContrast && clauses.length > 1) val *= 1.2;

    hits++;
    if (val > 0) {
      posSum += val;
      matchedPos.push(negated ? `not ${w}` : w);
    } else if (val < 0) {
      negSum += val;
      matchedNeg.push(negated ? `not ${w}` : w);
    }
  }

  // Exclamation amplification
  const excl = Math.min((text.match(/!/g) || []).length, 3);
  const net = (posSum + negSum) * (1 + excl * 0.08);
  const compound = hits === 0 ? 0 : Number((net / Math.sqrt(net * net + 9)).toFixed(4));

  const label = compound >= 0.15 ? "positive" : compound <= -0.15 ? "negative" : (posSum > 0.8 && Math.abs(negSum) > 0.8 ? "mixed" : "neutral");
  const confidence = Number(Math.min(0.98, Math.max(0.52, 0.55 + Math.abs(compound) * 0.42)).toFixed(3));
  const summary = `Sentiment: ${label} (compound ${compound}, pos=${posSum.toFixed(2)}, neg=${negSum.toFixed(2)}).`;

  return {
    sentiment: label,
    verdict: label,
    compound_score: compound,
    score: compound,
    polarity: Number(((compound + 1) / 2).toFixed(4)),
    positive_score: Number(posSum.toFixed(3)),
    negative_score: Number(negSum.toFixed(3)),
    positive_terms: matchedPos.slice(0, 12),
    negative_terms: matchedNeg.slice(0, 12),
    confidence,
    answer: summary,
    reason: `Matched ${hits} weighted sentiment term(s); pos=[${matchedPos.slice(0, 4).join(", ")}], neg=[${matchedNeg.slice(0, 4).join(", ")}].`,
    as_of: new Date().toISOString(),
    source: "skyclaim-deterministic-lexicon-v1",
  };
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const explicit = sp.get("text") || sp.get("content") || sp.get("review");
  const raw = explicit || sp.get("query") || sp.get("question") || sp.get("prompt") || "";
  if (!raw.trim()) return NextResponse.json({ error: "Missing required query parameter: text" }, { status: 400 });
  return NextResponse.json(scoreSentiment(explicit ? raw : extractText(raw)));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const explicit = body?.text || body?.content || body?.review;
  const raw = String(explicit || body?.query || body?.question || body?.prompt || "");
  if (!raw.trim()) return NextResponse.json({ error: "Missing required field: text" }, { status: 400 });
  return NextResponse.json(scoreSentiment(explicit ? raw : extractText(raw)));
}
