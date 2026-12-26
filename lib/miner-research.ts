// Shared query keyword extraction & filtering for scholarly/clinical research miners

const RESEARCH_STOPWORDS = new Set([
  "what", "does", "do", "did", "is", "are", "was", "were", "the", "a", "an", "and", "or", "for",
  "of", "in", "on", "at", "to", "from", "by", "with", "about", "as", "into", "over", "after",
  "before", "between", "under", "through", "during", "this", "that", "these", "those", "there",
  "evidence", "say", "says", "said", "study", "studies", "research", "paper", "papers", "literature",
  "summarize", "summary", "summarise", "synthesis", "synthesize", "find", "list", "cite", "citation",
  "citations", "sources", "source", "multiple", "latest", "recent", "current", "effect", "effects",
  "impact", "impacts", "relationship", "role", "across", "major", "published", "last", "two", "years",
  "everything", "known", "explain", "describe", "tell", "me", "please", "how", "why", "when", "which",
  "who", "where", "can", "could", "would", "should", "may", "might", "look", "looked", "one",
]);

const JUNK_TITLE_RE = /\b(abstract book|table of contents|author index|erratum|corrigendum|retraction notice|conference abstracts|supplemental issue)\b/i;

export function extractResearchKeywords(rawQuery: string): string {
  const cleaned = rawQuery
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[?"'()[\]{}.,;:!]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Keep NCT IDs or CVEs intact if present
  const nctMatch = cleaned.match(/\bNCT\d{6,10}\b/i);
  if (nctMatch) return nctMatch[0].toUpperCase();

  const words = cleaned.split(/\s+/);
  const kept: string[] = [];
  for (const w of words) {
    const low = w.toLowerCase();
    if (RESEARCH_STOPWORDS.has(low)) continue;
    if (w.length < 2 && !/^\d+$/.test(w)) continue;
    kept.push(w);
  }
  const result = kept.slice(0, 7).join(" ").trim();
  return result.length >= 3 ? result : cleaned;
}

export function isLowValueHit(title: string): boolean {
  return !title || JUNK_TITLE_RE.test(title);
}

export function cleanSnippet(text: string, maxLen = 220): string {
  const plain = String(text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= maxLen) return plain;
  return plain.slice(0, maxLen).replace(/\s+\S*$/, "") + "...";
}
