import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const STOPWORDS = new Set([
  "a","about","above","across","after","again","against","all","almost","along","already","also","although","always",
  "am","among","an","and","another","any","are","around","as","at","be","because","been","before","being","below",
  "between","both","but","by","can","cannot","could","did","do","does","doing","done","down","during","each","either",
  "else","enough","even","ever","every","few","for","from","further","get","gets","getting","got","had","has","have",
  "having","he","her","here","hers","herself","him","himself","his","how","however","if","in","into","is","it","its",
  "itself","just","keep","kept","kind","last","least","less","let","like","likely","made","make","makes","making",
  "many","may","me","might","more","most","much","must","my","myself","near","need","needs","never","new","next","no",
  "nor","not","now","of","off","often","on","once","one","only","or","other","others","our","ours","ourselves","out",
  "over","own","part","per","please","quite","rather","really","same","saw","say","says","see","seem","seems","seen",
  "several","shall","she","should","since","so","some","something","still","such","take","taken","takes","taking",
  "than","that","the","their","theirs","them","themselves","then","there","these","they","thing","things","think",
  "this","those","though","through","thus","to","too","toward","towards","two","three","under","until","up","upon",
  "us","use","used","uses","using","very","via","want","wants","was","way","we","well","were","what","when","where",
  "whether","which","while","who","whom","why","will","with","within","without","would","yes","yet","you","your","yours",
  "yourself",
  // Common prompt/instruction boilerplate
  "extract","identify","list","return","find","give","provide","show","output","pull","select","choose",
  "keyword","keywords","keyphrase","keyphrases","phrase","phrases","term","terms","topic","topics","top",
  "main","important","representative","relevant","following","below","passage","paragraph","article","snippet",
  "sentence","text","content","document","body","verbatim","comma","separated","bullet","json","number","count",
  "example","note","summarize","summary","highlight",
  // Days and months (rarely topical keywords)
  "monday","tuesday","wednesday","thursday","friday","saturday","sunday",
  "january","february","march","april","june","july","august","september","october","november","december",
]);

// Verbs and generic discourse modifiers stripped from phrase edges (and excluded as standalone 1-word keywords)
// so we emit crisp noun phrases ("Quantum computing", "drug discovery", "cryptography") rather than verb fragments ("uses quantum", "solve complex").
const EDGE_WORDS = new Set([
  "able","accelerating","accelerate","accelerates","achieve","achieves","achieving","add","adds","adding",
  "affect","affects","affecting","allow","allows","allowing","analyze","analyzes","analyzing","announce","announces",
  "announced","appear","appears","appearing","apply","applies","applying","avoid","avoids","avoiding","based",
  "became","become","becomes","becoming","begin","begins","began","better","best","big","boost","boosts","boosted","boosting","bring","brings","bringing",
  "build","builds","building","built","call","calls","called","cause","causes","causing","change","changes","changed",
  "changing","clear","climb","climbed","climbing","combine","combines","combined","combining","come","comes","compare","compares","compared",
  "comparing","complex","connect","connects","connected","connecting","consider","considers","considered","contain",
  "contains","containing","continue","continues","continuing","convert","converts","converting","create","creates",
  "created","creating","curb","curbs","curbed","cooled","cool","deliver","delivers","delivered","delivering","depend","depends","depending","describe",
  "describes","described","design","designed","designing","detect","detects","detecting","develop","develops",
  "developing","developed","different","dip","dipped","dipping","drag","dragging","drive","drives","driven","driving","drop","dropped","dropping","ease","eased","easing","easy","edge","edged","edging","enable","enables","enabled",
  "enabling","ensure","ensures","ensuring","evaluate","evaluates","evaluating","exist","exists","expand","expands",
  "expanding","expect","expects","expected","explain","explains","face","faces","facing","fall","falls","falling",
  "fast","faster","first","focus","focuses","focused","focusing","follow","follows","followed","following","form","forms",
  "full","gain","gained","gaining","generate","generates","generated","generating","good","great","grow","grows","growing","grew","grown",
  "handle","handles","handling","help","helps","helped","helping","high","higher","highlight","highlights","hit","hits","hitting","hold",
  "holds","improve","improves","improved","improving","include","includes","included","including","increase",
  "increases","increased","increasing","indicate","indicates","introduce","introduces","introduced","involve",
  "involves","involved","jump","jumped","jumping","keep","keeping","key","known","large","larger","lead","leads","leading","led","launch","launches","launched",
  "launching","lift","lifts","lifted","lifting","long","look","looks","looking","lose","losing","lost","low","lower","maintain","maintains","major","manage","manages",
  "managing","mean","means","measure","measures","measuring","meet","meets","minor","move","moves","moving","note",
  "notes","noted","occur","occurs","offer","offers","offered","offering","open","opens","operate","operates",
  "operating","operated","perform","performs","performing","plan","plans","planned","planning","play","plays",
  "point","points","possible","post","posted","posting","power","powered","powering","predict","predicts","predicting","prevent","prevents",
  "preventing","produce","produces","produced","producing","project","projected","promote","promotes","promoting",
  "propose","proposes","proposed","protect","protects","protecting","prove","proves","provide","provides","provided",
  "providing","push","pushes","pushed","pushing","raise","raises","raised","raising","reach","reaches","reached",
  "reaching","real","reduce","reduces","reduced","reducing","release","releases","released","releasing","remain",
  "remains","remaining","replace","replaces","report","reports","reported","reporting","represent","represents",
  "require","requires","required","requiring","reshape","reshapes","reshaped","reshaping","result","results",
  "resulted","resulting","reveal","reveals","revealed","revealing","rise","rises","rising","rose","run","runs","running",
  "second","seek","seeking","seen","send","sends","sending","sensitive","serve","serves","set","setting","share","shares","shift","shifts",
  "shifted","shifting","short","show","shows","showing","shown","simple","slide","sliding","slip","slipped","slipping","small","soar","soared","soaring","solve","solves","solved","solving",
  "spark","sparked","start","starts","started","starting","state","states","stated","stating","stay","stays","steady","stop",
  "stops","store","stores","strong","suggest","suggests","support","supports","supported","supporting","surge","surged","surging","target",
  "targets","targeted","targeting","tell","tells","total","track","tracks","tracking","train","trained","training","transform","transforms",
  "transformed","transforming","trim","trimmed","trimming","true","try","trying","turn","turns","turned","turning","update","updates","updated",
  "updating","various","verify","verifies","verified","verifying","weak","weigh","weighs","weighing","wide","work","works","working","write","writes","writing","written",
]);

function stripPromptWrapper(raw: string): { body: string; inferredLimit: number | null } {
  let trimmed = raw.trim().slice(0, 15000);
  // Unwrap JSON-encoded payloads if a router forwards {"text":"..."} as query text.
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      const inner = parsed?.text || parsed?.content || parsed?.passage || parsed?.document || parsed?.body || parsed?.question || parsed?.query;
      if (typeof inner === "string" && inner.trim().length >= 8) {
        trimmed = inner.trim();
      }
    } catch {}
  }

  let inferredLimit: number | null = null;

  const countMatch =
    trimmed.match(/\b(?:top|extract|list|give(?:\s+me)?|find|identify|return|up\s+to)\s+(\d{1,2})\s+(?:most\s+important\s+|main\s+|top\s+)?(?:key\s*(?:words?|phrases?)|terms?|topics?|phrases?|keywords?)\b/i) ||
    trimmed.match(/\b(\d{1,2})\s+(?:most\s+important\s+|main\s+|top\s+)?(?:key\s*(?:words?|phrases?)|keywords?|keyphrases?)\b/i);
  if (countMatch) {
    const parsed = Number(countMatch[1]);
    if (parsed >= 1 && parsed <= 30) inferredLimit = parsed;
  }

  // Strip common leading labels like "Text:", "Passage:", "Article:", or instruction headers.
  const prefixMatch = trimmed.match(
    /^(?:(?:text|passage|article|content|document|input|body)\s*:\s*|(?:please\s+)?(?:extract|identify|list|return|find|give(?:\s+me)?|provide|pull|select|choose|what\s+are|given|from|analyze|read|can\s+you\s+(?:extract|list|find|identify))[^\n:]{0,180}(?::|\n+)\s*)([\s\S]+)$/i
  );
  if (prefixMatch && prefixMatch[1].trim().length >= 8) {
    return { body: prefixMatch[1].trim(), inferredLimit };
  }

  // Also unwrap quoted text if the whole prompt wraps the target passage in quotes.
  const quoted = trimmed.match(/^(?:please\s+)?(?:extract|identify|list|return|find|give|what\s+are)[^"“]{0,140}["“]([\s\S]{8,})["”]/i);
  if (quoted && quoted[1].trim().length >= 8) {
    return { body: quoted[1].trim(), inferredLimit };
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
      if (STOPWORDS.has(low) || EDGE_WORDS.has(low) || (rawTok.length < 3 && !isAcronym) || isPureNum) {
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

  // Word frequency & RAKE degree across clean noun/technical runs
  const wordFreq = new Map<string, number>();
  const wordDeg = new Map<string, number>();
  const wordProper = new Set<string>();
  const wordAcronym = new Set<string>();

  for (const run of clauses) {
    for (const t of run) {
      wordFreq.set(t.low, (wordFreq.get(t.low) || 0) + 1);
      wordDeg.set(t.low, (wordDeg.get(t.low) || 0) + Math.max(0, run.length - 1));
      if (t.isProper) wordProper.add(t.low);
      if (t.isAcronym) wordAcronym.add(t.low);
    }
  }

  const wordRake = new Map<string, number>();
  for (const [w, f] of wordFreq) {
    wordRake.set(w, ((wordDeg.get(w) || 0) + f) / f);
  }

  type Candidate = {
    key: string;
    surface: string;
    score: number;
    freq: number;
    firstAt: number;
    wordCount: number;
    isPhrase: boolean;
  };
  const candidates = new Map<string, Candidate>();

  const consider = (tokens: Token[]) => {
    if (tokens.length === 0 || tokens.length > 3) return;
    const key = tokens.map((t) => t.low).join(" ");
    if (candidates.has(key)) return;
    if (tokens.length === 1 && tokens[0].low.length < 2) return;

    const surface = body.slice(tokens[0].start, tokens[tokens.length - 1].end).replace(/\s+/g, " ").trim();
    if (!surface || surface.length < 2) return;
    const { times, firstAt } = countOccurrences(body, surface);
    if (times <= 0) return;

    const properHits = tokens.filter((t) => wordProper.has(t.low) || wordAcronym.has(t.low)).length;
    const acronymHits = tokens.filter((t) => wordAcronym.has(t.low)).length;
    const rakeSum = tokens.reduce((acc, t) => acc + (wordRake.get(t.low) || 1), 0);
    const freqSum = tokens.reduce((acc, t) => acc + (wordFreq.get(t.low) || 1), 0);
    const avgLen = tokens.reduce((acc, t) => acc + t.low.length, 0) / tokens.length;

    let score = 0;
    if (tokens.length === 1) {
      // Strong technical/repeated/domain single nouns (e.g. "cryptography", "qubits", "Kubernetes")
      // should compete cleanly against single-occurrence bigrams.
      score =
        times * 3.4 +
        (properHits ? 2.4 : 0) +
        (acronymHits ? 2.2 : 0) +
        (avgLen >= 8 ? 2.0 : avgLen >= 6 ? 1.2 : 0.3) +
        (wordFreq.get(tokens[0].low)! >= 2 ? 1.6 : 0);
    } else if (tokens.length === 2) {
      // Only award a strong phrase boost when the bigram repeats OR pairs closely related terms.
      score =
        times * 4.2 +
        (freqSum - 2) * 1.1 +
        properHits * 1.8 +
        acronymHits * 1.5 +
        (times >= 2 ? 2.4 : 1.0) +
        Math.min(1.5, rakeSum * 0.25);
    } else {
      // Trigrams score well when repeated or containing proper/technical runs.
      score =
        times * 3.5 +
        (freqSum - 3) * 0.8 +
        properHits * 1.6 +
        (times >= 2 ? 2.6 : 0.4);
    }

    if (firstAt >= 0 && firstAt < Math.max(60, body.length * 0.22)) score += 0.9;

    candidates.set(key, {
      key,
      surface,
      score: Number(score.toFixed(3)),
      freq: times,
      firstAt,
      wordCount: tokens.length,
      isPhrase: tokens.length >= 2,
    });
  };

  for (const run of clauses) {
    for (let i = 0; i < run.length; i += 1) {
      consider([run[i]]);
      if (i + 1 < run.length) consider([run[i], run[i + 1]]);
      if (i + 2 < run.length) consider([run[i], run[i + 1], run[i + 2]]);
    }
  }

  const sorted = [...candidates.values()].sort(
    (a, b) => b.score - a.score || b.freq - a.freq || a.firstAt - b.firstAt
  );

  // Greedy selection avoiding overlapping phrases and redundant single-word subsets of chosen phrases.
  const pickNonRedundant = (pool: Candidate[], initial: Candidate[]) => {
    const out = [...initial];
    for (const cand of pool) {
      if (out.length >= limit) break;
      const candEnd = cand.firstAt + cand.surface.length;
      const coveredCount = !cand.isPhrase
        ? out.reduce((sum, s) => sum + (s.key.split(" ").includes(cand.key) ? s.freq : 0), 0)
        : 0;
      const isRedundant = out.some((s) => {
        if (s.key === cand.key) return true;
        if (!cand.isPhrase && coveredCount >= cand.freq) return true;
        if (cand.isPhrase && s.wordCount > cand.wordCount && s.key.includes(cand.key) && cand.freq <= s.freq) return true;
        if (cand.wordCount > s.wordCount && s.isPhrase && cand.key.includes(s.key) && cand.freq <= s.freq) return true;
        if (cand.isPhrase && s.isPhrase && cand.freq === 1 && s.firstAt < candEnd && cand.firstAt < s.firstAt + s.surface.length) return true;
        return false;
      });
      if (isRedundant) continue;
      out.push(cand);
    }
    return out;
  };

  let selected = pickNonRedundant(sorted, []);

  // Second pass: drop any unigram picked BEFORE phrases that now fully cover its occurrences, then backfill.
  const pruned = selected.filter((cand) => {
    if (cand.isPhrase) return true;
    const coveredByPhrases = selected.reduce(
      (sum, s) => sum + (s.isPhrase && s.key.split(" ").includes(cand.key) ? s.freq : 0),
      0
    );
    return coveredByPhrases < cand.freq;
  });
  if (pruned.length < selected.length) {
    selected = pickNonRedundant(sorted, pruned);
  }

  if (selected.length < limit) {
    for (const cand of sorted) {
      if (selected.length >= limit) break;
      if (selected.some((s) => s.key === cand.key)) continue;
      const candEnd = cand.firstAt + cand.surface.length;
      const overlaps = selected.some((s) => {
        if (!cand.isPhrase && s.isPhrase && s.key.split(" ").includes(cand.key)) return true;
        if (cand.isPhrase && s.isPhrase) {
          if (s.key.includes(cand.key) || cand.key.includes(s.key)) return true;
          if (s.firstAt < candEnd && cand.firstAt < s.firstAt + s.surface.length) return true;
        }
        return false;
      });
      if (overlaps) continue;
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
  const inTextList = details.map((d) => `${d.keyword} (${d.times})`).join(", ");
  const hasHits = keywords.length > 0;
  const answer = hasHits
    ? `${keywords.join(", ")}. Topic: ${topic}. Occurrences: ${inTextList}.`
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
    confidence: hasHits ? 0.94 : 0.4,
    as_of: new Date().toISOString(),
    source: "skyclaim-verbatim-rake-v4",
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
    sp.get("passage") ||
    sp.get("document") ||
    sp.get("paragraph") ||
    sp.get("sentence") ||
    sp.get("source_text") ||
    sp.get("body") ||
    sp.get("article") ||
    sp.get("input") ||
    sp.get("data") ||
    sp.get("message") ||
    sp.get("msg") ||
    sp.get("question") ||
    sp.get("query") ||
    sp.get("prompt") ||
    sp.get("q") ||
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
      body?.passage ||
      body?.document ||
      body?.paragraph ||
      body?.sentence ||
      body?.source_text ||
      body?.body ||
      body?.article ||
      body?.input ||
      body?.data ||
      body?.message ||
      body?.msg ||
      body?.question ||
      body?.query ||
      body?.prompt ||
      body?.q ||
      ""
  );
  if (!raw.trim()) {
    return NextResponse.json({ status: "error", error: "Missing required field: text" }, { status: 400 });
  }
  const explicitLimit = parseExplicitLimit(body?.n ?? body?.limit ?? body?.count ?? body?.max);
  return NextResponse.json(extractKeywords(raw, explicitLimit));
}
