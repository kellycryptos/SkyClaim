import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const STOPWORDS = new Set([
  "a","an","and","are","as","at","be","been","being","but","by","can","could","did","do","does","doing","done",
  "during","each","few","for","from","further","get","got","had","has","have","having","he","her","here","hers",
  "herself","him","himself","his","how","i","if","in","into","is","it","its","itself","just","let","like","make",
  "many","may","me","might","more","most","much","must","my","myself","no","nor","not","now","of","off","on","once",
  "only","or","other","our","ours","ourselves","out","over","own","please","same","say","shall","she","should","so",
  "some","such","take","than","that","the","their","theirs","them","themselves","then","there","these","they","this",
  "those","through","to","too","under","until","up","us","use","used","using","very","want","was","way","we","were",
  "what","when","where","which","while","who","whom","why","will","with","within","without","would","yes","yet","you",
  "your","yours","yourself","extract","keywords","keyword","keyphrases","top","text","from","following","article","give",
]);

function extractKeywords(text: string, limit: number) {
  const clean = text.slice(0, 15000);
  const words = clean.toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(Boolean);

  // Build candidate phrases split on stopwords / punctuation (RAKE-style)
  const phrases: string[][] = [];
  const rawChunks = clean.toLowerCase().split(/[.,;:!?()[\]{}"“”'/\n\r]+/);
  for (const chunk of rawChunks) {
    const toks = chunk.replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(Boolean);
    let cur: string[] = [];
    for (const t of toks) {
      if (STOPWORDS.has(t) || t.length < 3 || /^\d+$/.test(t)) {
        if (cur.length > 0) { phrases.push(cur); cur = []; }
      } else {
        cur.push(t);
      }
    }
    if (cur.length > 0) phrases.push(cur);
  }

  const wordFreq = new Map<string, number>();
  const wordDeg = new Map<string, number>();
  for (const p of phrases) {
    const len = p.length;
    for (const w of p) {
      wordFreq.set(w, (wordFreq.get(w) || 0) + 1);
      wordDeg.set(w, (wordDeg.get(w) || 0) + (len - 1));
    }
  }

  const wordScore = new Map<string, number>();
  for (const [w, f] of wordFreq) {
    const deg = (wordDeg.get(w) || 0) + f;
    wordScore.set(w, deg / f);
  }

  // Score unique phrases (1 to 3 words) AND sliding 1-2 word windows inside longer runs
  const phraseScores = new Map<string, { score: number; freq: number }>();
  const recordPhrase = (sub: string[]) => {
    const key = sub.join(" ");
    const prev = phraseScores.get(key) || { score: 0, freq: 0 };
    const s = sub.reduce((acc, w) => acc + (wordScore.get(w) || 0), 0);
    phraseScores.set(key, { score: Number((s + (prev.freq > 0 ? 0.35 : 0)).toFixed(3)), freq: prev.freq + 1 });
  };
  for (const p of phrases) {
    if (p.length <= 3) {
      recordPhrase(p);
    } else {
      for (let i = 0; i < p.length; i++) {
        recordPhrase([p[i]]);
        if (i + 1 < p.length) recordPhrase([p[i], p[i + 1]]);
      }
    }
  }

  // Boost capitalized named terms slightly
  const properNouns = new Set((clean.match(/\b[A-Z][a-zA-Z0-9]{2,}\b/g) || []).map((x) => x.toLowerCase()));
  const ranked = [...phraseScores.entries()]
    .map(([phrase, meta]) => ({
      keyword: phrase,
      score: Number((meta.score + (properNouns.has(phrase) ? 0.5 : 0) + Math.min(meta.freq - 1, 5) * 0.4).toFixed(3)),
      frequency: meta.freq,
    }))
    .sort((a, b) => b.score - a.score || b.frequency - a.frequency)
    .slice(0, limit);

  const keywords = ranked.map((r) => r.keyword);
  const answer = keywords.join(", ");

  return {
    keywords,
    ranked_keywords: ranked,
    count: keywords.length,
    word_count: words.length,
    verdict: answer || "none",
    answer: answer || "No keywords extracted.",
    reason: `Extracted ${keywords.length} ranked keyphrase(s) using RAKE co-occurrence scoring.`,
    confidence: keywords.length > 0 ? 0.91 : 0.4,
    as_of: new Date().toISOString(),
    source: "skyclaim-rake-extractor-v1",
  };
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw = sp.get("text") || sp.get("content") || sp.get("query") || sp.get("question") || sp.get("prompt") || "";
  if (!raw.trim()) return NextResponse.json({ error: "Missing required query parameter: text" }, { status: 400 });
  const n = Math.min(30, Math.max(1, Number(sp.get("n") || sp.get("limit") || 10) || 10));
  return NextResponse.json(extractKeywords(raw, n));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = String(body?.text || body?.content || body?.query || body?.question || body?.prompt || "");
  if (!raw.trim()) return NextResponse.json({ error: "Missing required field: text" }, { status: 400 });
  const n = Math.min(30, Math.max(1, Number(body?.n || body?.limit || 10) || 10));
  return NextResponse.json(extractKeywords(raw, n));
}
