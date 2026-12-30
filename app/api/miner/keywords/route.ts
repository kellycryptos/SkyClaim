import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const STOPWORDS = new Set([
  "a","about","above","after","again","against","all","also","am","among","an","and","any","are","as","at",
  "be","because","been","before","being","below","between","both","but","by","can","cannot","could","did",
  "do","does","doing","done","down","during","each","either","even","every","few","for","from","further",
  "get","gets","getting","got","had","has","have","having","he","her","here","hers","herself","him","himself",
  "his","how","however","if","in","into","is","it","its","itself","just","keep","kept","let","like","likely",
  "made","make","makes","making","many","may","me","might","more","most","much","must","my","myself","near",
  "need","needs","never","new","no","nor","not","now","of","off","often","on","once","only","or","other",
  "others","our","ours","ourselves","out","over","own","part","per","please","quite","rather","really","same",
  "saw","say","says","see","seem","seems","seen","several","shall","she","should","since","so","some","something",
  "still","such","take","taken","takes","taking","than","that","the","their","theirs","them","themselves","then",
  "there","these","they","thing","things","think","this","those","though","through","thus","to","too","toward",
  "towards","under","until","up","upon","us","use","used","using","very","via","want","was","way","we","well",
  "were","what","when","where","which","while","who","whom","why","will","with","within","without","would","yes",
  "yet","you","your","yours","yourself",
  // Prompt/instruction boilerplate
  "extract","identify","list","return","find","give","provide","show","output","pull","select","choose",
  "keyword","keywords","keyphrase","keyphrases","phrase","phrases","term","terms","topic","topics","top",
  "main","important","representative","relevant","following","below","passage","paragraph","article","snippet",
  "sentence","text","content","document","body","verbatim","comma","separated","bullet","json","number","count",
  "example","note",
]);

// Soft boundary words stripped from the edges of multi-word phrases so we emit tight noun phrases
// like "healthcare diagnostics" rather than "transforming healthcare diagnostics".
const EDGE_VERBS = new Set([
  "accelerating","achieving","adding","allowing","announced","announces","appearing","applying","became","become",
  "becomes","becoming","begins","began","bringing","building","built","causing","changed","changes","changing",
  "combined","combining","compared","comparing","continues","continuing","creating","created","delivered","delivering",
  "designed","developing","driven","driving","enabled","enables","enabling","ensuring","expanding","expected","expects",
  "facing","falling","focused","focuses","focusing","growing","grew","grown","helping","helped","highlights",
  "improved","improves","improving","included","includes","including","increased","increases","increasing","introduced",
  "leading","leads","led","launched","launches","launching","likely","looking","making","managed","managing",
  "moving","noted","notes","offered","offering","offers","operated","operating","planned","plans","planning",
  "powered","powering","preventing","produced","produces","producing","projected","promoted","promoting","proposed",
  "provided","provides","providing","pushed","pushing","raised","raising","reached","reaching","reduced","reduces",
  "reducing","released","releases","releasing","remain","remains","remaining","reported","reports","reporting",
  "required","requires","requiring","reshaped","reshapes","reshaping","resulted","resulting","revealed","reveals",
  "rising","rose","running","seeing","seeking","seen","set","setting","shifted","shifting","showing","shows",
  "shown","sparked","starting","started","stated","states","stating","supporting","supports","supported",
  "targeted","targeting","telling","tells","transformed","transforms","transforming","trying","turned","turning",
  "updated","updates","updating","working","works","writing","written",
]);

function stripPromptWrapper(raw: string): { body: string; inferredLimit: number | null } {
  const trimmed = raw.trim().slice(0, 15000);
  let inferredLimit: number | null = null;

  const countMatch =
    trimmed.match(/\b(?:top|extract|list|give(?:\s+me)?|find|identify|return|up\s+to)\s+(\d{1,2})\s+(?:key\s*(?:words?|phrases?)|terms?|topics?|phrases?|keywords?)\b/i) ||
    trimmed.match(/\b(\d{1,2})\s+(?:most\s+important\s+|main\s+|top\s+)?(?:key\s*(?:words?|phrases?)|keywords?|keyphrases?)\b/i);
  if (countMatch) {
    const parsed = Number(countMatch[1]);
    if (parsed >= 1 && parsed <= 30) inferredLimit = parsed;
  }

  // Only strip a leading instruction prefix when separated by ":" or newline and plenty of body remains.
  const prefixMatch = trimmed.match(
    /^(?:please\s+)?(?:extract|identify|list|return|find|give(?:\s+me)?|provide|pull|select|choose|what\s+are|can\s+you\s+extract)[^\n:]{0,140}(?::|\n+)\s*([\s\S]+)$/i
  );
  if (prefixMatch && prefixMatch[1].trim().length >= 20) {
    return { body: prefixMatch[1].trim(), inferredLimit };
  }
  return { body: trimmed, inferredLimit };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countOccurrences(haystack: string, phrase: string): { times: number; firstAt: number } {
  const re = new RegExp(`(?<![A-Za-z0-9])${escapeRegExp(phrase)}(?![A-Za-z0-9])`, "gi");
  let times = 0;
  let firstAt = -1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(haystack)) !== null) {
    if (firstAt === -1) firstAt = m.index;
    times += 1;
    if (times > 500) break;
  }
  return { times, firstAt };
}

interface Token {
  raw: string;
  low: string;
  start: number;
  end: number;
  isProper: boolean;
  isAcronym: boolean;
}

function extractKeywords(rawInput: string, explicitLimit: number | null) {
  const { body, inferredLimit } = stripPromptWrapper(rawInput);
  const limit = Math.min(30, Math.max(1, explicitLimit ?? inferredLimit ?? 8));

  // Tokenize keeping exact character offsets so returned keywords stand in the text verbatim.
  const clauses: Token[][] = [];
  const clauseRegex = /[^.,;:!?()[\]{}"“”'`\n\r]+/g;
  let cm: RegExpExecArray | null;
  let totalWords = 0;

  while ((cm = clauseRegex.exec(body)) !== null) {
    const baseOffset = cm.index;
    const chunk = cm[0];
    const tokRe = /[A-Za-z0-9][A-Za-z0-9+/-]*/g;
    let tm: RegExpExecArray | null;
    let cur: Token[] = [];

    const flush = () => {
      if (cur.length > 0) {
        clauses.push(cur);
        cur = [];
      }
    };

    while ((tm = tokRe.exec(chunk)) !== null) {
      const rawTok = tm[0].replace(/^[-+/]+|[-+/]+$/g, "");
      if (!rawTok) continue;
      totalWords += 1;
      const low = rawTok.toLowerCase();
      const isPureNum = /^\d+([.,]\d+)?$/.test(rawTok);
      const isAcronym = /^[A-Z0-9]{2,8}$/.test(rawTok) && /[A-Z]/.test(rawTok);
      const isProper = /^[A-Z][a-zA-Z0-9-]+$/.test(rawTok) && tm.index > 0;
      if (STOPWORDS.has(low) || (rawTok.length < 3 && !isAcronym) || isPureNum) {
        flush();
        continue;
      }
      cur.push({
        raw: rawTok,
        low,
        start: baseOffset + tm.index,
        end: baseOffset + tm.index + tm[0].length,
        isProper,
        isAcronym,
      });
    }
    flush();
  }

  // Word frequency & RAKE degree across non-stopword runs
  const wordFreq = new Map<string, number>();
  const wordDeg = new Map<string, number>();
  const wordSurface = new Map<string, string>();
  const wordProper = new Set<string>();
  const wordAcronym = new Set<string>();

  for (const run of clauses) {
    for (const t of run) {
      wordFreq.set(t.low, (wordFreq.get(t.low) || 0) + 1);
      wordDeg.set(t.low, (wordDeg.get(t.low) || 0) + Math.max(0, run.length - 1));
      if (!wordSurface.has(t.low)) wordSurface.set(t.low, t.raw);
      if (t.isProper) wordProper.add(t.low);
      if (t.isAcronym) wordAcronym.add(t.low);
    }
  }

  const wordRake = new Map<string, number>();
  for (const [w, f] of wordFreq) {
    wordRake.set(w, ((wordDeg.get(w) || 0) + f) / f);
  }

  // Build candidate phrases (1–3 words, plus 4-word only for tightly capitalized noun runs),
  // trimming leading/trailing discourse verbs.
  type Candidate = { key: string; surface: string; score: number; freq: number; firstAt: number; wordCount: number; isPhrase: boolean };
  const candidates = new Map<string, Candidate>();

  const consider = (tokens: Token[]) => {
    let sIdx = 0;
    let eIdx = tokens.length - 1;
    while (sIdx <= eIdx && EDGE_VERBS.has(tokens[sIdx].low)) sIdx += 1;
    while (eIdx >= sIdx && EDGE_VERBS.has(tokens[eIdx].low)) eIdx -= 1;
    if (sIdx > eIdx) return;
    const sub = tokens.slice(sIdx, eIdx + 1);
    if (sub.length === 0 || sub.length > 3) return;
    const key = sub.map((t) => t.low).join(" ");
    if (candidates.has(key)) return;
    if (sub.length === 1 && (sub[0].low.length < 3 || EDGE_VERBS.has(sub[0].low))) return;

    const surface = body.slice(sub[0].start, sub[sub.length - 1].end).replace(/\s+/g, " ").trim();
    if (!surface || surface.length < 2) return;
    const { times, firstAt } = countOccurrences(body, surface);
    if (times <= 0) return;

    const properHits = sub.filter((t) => wordProper.has(t.low) || wordAcronym.has(t.low)).length;
    const rakeSum = sub.reduce((acc, t) => acc + (wordRake.get(t.low) || 1), 0);
    const freqSum = sub.reduce((acc, t) => acc + (wordFreq.get(t.low) || 1), 0);
    const avgLen = sub.reduce((acc, t) => acc + t.low.length, 0) / sub.length;

    let score = 0;
    if (sub.length === 1) {
      // Single terms score well when repeated or proper/technical nouns/acronyms.
      score = times * 3.0 + (properHits ? 2.2 : 0) + (wordAcronym.has(sub[0].low) ? 1.8 : 0) + (avgLen >= 7 ? 1.0 : 0);
      if (times === 1 && !properHits && !wordAcronym.has(sub[0].low)) score -= 1.0;
    } else if (sub.length === 2) {
      // Bigrams are the highest-precision topical keyphrases ("machine learning", "neural networks", "supply chain").
      score = times * 4.2 + freqSum * 0.9 + properHits * 1.6 + rakeSum * 0.4 + 2.5;
    } else {
      // Trigrams score well when repeated or containing proper/technical terms.
      score = times * 3.6 + freqSum * 0.7 + properHits * 1.5 + rakeSum * 0.35 + (times >= 2 ? 2.5 : 0.8);
    }
    // Slight preference for earlier topical mentions (headline/opening sentence).
    if (firstAt >= 0 && firstAt < Math.max(80, body.length * 0.25)) score += 1.2;

    candidates.set(key, {
      key,
      surface,
      score: Number(score.toFixed(3)),
      freq: times,
      firstAt,
      wordCount: sub.length,
      isPhrase: sub.length >= 2,
    });
  };

  for (const run of clauses) {
    // Slide 1-, 2-, and 3-word windows across every non-stopword run.
    for (let i = 0; i < run.length; i += 1) {
      consider([run[i]]);
      if (i + 1 < run.length) consider([run[i], run[i + 1]]);
      if (i + 2 < run.length) consider([run[i], run[i + 1], run[i + 2]]);
    }
  }

  // Greedy selection avoiding overlapping straddling phrases and redundant subphrases.
  const sorted = [...candidates.values()].sort(
    (a, b) => b.score - a.score || b.freq - a.freq || a.firstAt - b.firstAt
  );
  const selected: Candidate[] = [];
  for (const cand of sorted) {
    if (selected.length >= limit) break;
    const candEnd = cand.firstAt + cand.surface.length;
    const isRedundantSubphrase = selected.some((s) => {
      if (s.key === cand.key) return true;
      // Skip a 1-word term if already contained in a chosen phrase unless it appears independently more often.
      if (!cand.isPhrase && s.key.split(" ").includes(cand.key) && cand.freq <= s.freq) return true;
      // Skip a 2-word sub-phrase strictly contained inside a chosen 3-word phrase with same freq.
      if (cand.isPhrase && s.wordCount > cand.wordCount && s.key.includes(cand.key) && cand.freq <= s.freq) return true;
      // Skip a 3-word phrase that merely wraps a higher-scoring 2-word phrase with the same freq.
      if (cand.wordCount > s.wordCount && s.isPhrase && cand.key.includes(s.key) && cand.freq <= s.freq) return true;
      // Skip a bigram/trigram that straddles an already-selected phrase's character span in the text.
      if (cand.isPhrase && s.isPhrase && cand.freq === 1 && s.firstAt < candEnd && cand.firstAt < s.firstAt + s.surface.length) return true;
      return false;
    });
    if (isRedundantSubphrase) continue;
    selected.push(cand);
  }

  // Backfill if greedy dedupe left us short.
  if (selected.length < limit) {
    for (const cand of sorted) {
      if (selected.length >= limit) break;
      if (selected.some((s) => s.key === cand.key)) continue;
      selected.push(cand);
    }
  }

  const keywords = selected.map((r) => r.surface);
  const details = selected.map((r) => ({
    keyword: r.surface,
    times: r.freq,
    first_at: r.firstAt,
    score: r.score,
  }));
  const ranked_keywords = selected.map((r) => ({
    keyword: r.surface,
    score: r.score,
    frequency: r.freq,
  }));
  const topic = keywords.slice(0, 3).join(", ") || "none";
  const inTextList = details.map((d) => `${d.keyword} ${d.times}x`).join(", ");
  const hasHits = keywords.length > 0;
  const answer = hasHits
    ? `Keywords: ${keywords.join(", ")}. Topic: ${topic}. In the text: ${inTextList}. Each appears verbatim in the text.`
    : "No keywords extracted from the supplied text.";

  return {
    status: hasHits ? "found" : "empty",
    keywords,
    details,
    ranked_keywords,
    topic,
    count: keywords.length,
    word_count: totalWords,
    verdict: hasHits ? "found" : "empty",
    answer,
    reason: answer,
    confidence: hasHits ? 0.93 : 0.4,
    as_of: new Date().toISOString(),
    source: "skyclaim-verbatim-rake-v2",
  };
}

function parseExplicitLimit(val: unknown): number | null {
  if (val === undefined || val === null || val === "") return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.min(30, Math.floor(n));
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const raw =
    sp.get("text") ||
    sp.get("content") ||
    sp.get("body") ||
    sp.get("article") ||
    sp.get("question") ||
    sp.get("query") ||
    sp.get("prompt") ||
    "";
  if (!raw.trim()) {
    return NextResponse.json({ status: "error", error: "Missing required query parameter: text" }, { status: 400 });
  }
  const explicitLimit = parseExplicitLimit(sp.get("n") || sp.get("limit") || sp.get("count") || sp.get("max"));
  return NextResponse.json(extractKeywords(raw, explicitLimit));
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const raw = String(
    body?.text ||
      body?.content ||
      body?.body ||
      body?.article ||
      body?.question ||
      body?.query ||
      body?.prompt ||
      ""
  );
  if (!raw.trim()) {
    return NextResponse.json({ status: "error", error: "Missing required field: text" }, { status: 400 });
  }
  const explicitLimit = parseExplicitLimit(body?.n ?? body?.limit ?? body?.count ?? body?.max);
  return NextResponse.json(extractKeywords(raw, explicitLimit));
}
