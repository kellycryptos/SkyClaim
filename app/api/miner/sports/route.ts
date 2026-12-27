import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PRIMARY_LEAGUES: Array<{ key: string; path: string }> = [
  { key: "nba", path: "basketball/nba" },
  { key: "nfl", path: "football/nfl" },
  { key: "mlb", path: "baseball/mlb" },
  { key: "nhl", path: "hockey/nhl" },
  { key: "epl", path: "soccer/eng.1" },
  { key: "ucl", path: "soccer/uefa.champions" },
];

const SECONDARY_LEAGUES: Array<{ key: string; path: string }> = [
  { key: "laliga", path: "soccer/esp.1" },
  { key: "bundesliga", path: "soccer/ger.1" },
  { key: "seriea", path: "soccer/ita.1" },
  { key: "ligue1", path: "soccer/fra.1" },
  { key: "mls", path: "soccer/usa.1" },
  { key: "ncaaf", path: "football/college-football" },
  { key: "ncaab", path: "basketball/mens-college-basketball" },
  { key: "wnba", path: "basketball/wnba" },
];

const ALL_LEAGUES = [...PRIMARY_LEAGUES, ...SECONDARY_LEAGUES];

const STOPWORDS = new Set([
  "vs", "v", "the", "and", "or", "in", "at", "on", "of", "for", "to", "a", "an",
  "game", "match", "fixture", "score", "scores", "won", "win", "winner", "who", "did",
  "what", "is", "was", "are", "were", "current", "latest", "recent", "last", "night",
  "today", "tonight", "yesterday", "final", "result", "results", "outcome", "right",
  "now", "between", "against", "completed", "finished", "live", "beat", "defeated",
  "nba", "nfl", "mlb", "nhl", "epl", "ucl", "mls", "wnba", "ncaaf", "ncaab",
  "laliga", "bundesliga", "seriea", "ligue1", "soccer", "football", "basketball",
  "baseball", "hockey", "premier", "league", "champions", "la", "liga", "serie",
  "jan", "january", "feb", "february", "mar", "march", "apr", "april", "may",
  "jun", "june", "jul", "july", "aug", "august", "sep", "sept", "september",
  "oct", "october", "nov", "november", "dec", "december",
]);

const LEAGUE_ALIASES: Record<string, string> = {
  nba: "nba",
  basketball: "nba",
  nfl: "nfl",
  mlb: "mlb",
  baseball: "mlb",
  nhl: "nhl",
  hockey: "nhl",
  epl: "epl",
  premier: "epl",
  ucl: "ucl",
  champions: "ucl",
  laliga: "laliga",
  bundesliga: "bundesliga",
  seriea: "seriea",
  ligue1: "ligue1",
  mls: "mls",
  ncaaf: "ncaaf",
  ncaab: "ncaab",
  wnba: "wnba",
};

const TEAM_ALIASES: Record<string, string[]> = {
  manutd: ["manchester united"],
  mancity: ["manchester city"],
  spurs: ["tottenham", "san antonio"],
  sixers: ["76ers", "philadelphia"],
  okc: ["oklahoma city", "thunder"],
  barca: ["barcelona"],
  psg: ["paris saint-germain", "paris"],
  wolves: ["wolverhampton", "timberwolves"],
  blazers: ["trail blazers", "portland"],
};

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
  dec: 12, december: 12,
};

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function formatYyyymmdd(d: Date): string {
  return d.toISOString().slice(0, 10).replace(/-/g, "");
}

function extractExplicitIsoDate(raw: string): string | null {
  const iso = raw.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const compact = raw.match(/\b(20\d{2})(\d{2})(\d{2})\b/);
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`;

  const mdy = raw.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:,?\s*(20\d{2}))?\b/i);
  if (mdy) {
    const m = MONTH_MAP[mdy[1].toLowerCase()];
    const day = Number(mdy[2]);
    const year = mdy[3] ? Number(mdy[3]) : new Date().getUTCFullYear();
    if (m && day >= 1 && day <= 31) {
      return `${year}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }
  return null;
}

function normalizeTeamString(raw: string): string {
  return raw
    .replace(/\bman\s+utd\b/gi, "manchester united")
    .replace(/\bman\s+city\b/gi, "manchester city")
    .replace(/\bspurs\b/gi, "tottenham")
    .replace(/\bbarca\b/gi, "barcelona")
    .replace(/\bpsg\b/gi, "paris saint germain");
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, " ")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t) && !/^\d{1,4}$/.test(t));
}

function parseMatchupSides(raw: string): { allTokens: string[]; sideA: string[]; sideB: string[] } {
  const cleaned = raw
    .toLowerCase()
    .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, " ")
    .replace(/^(what('s| is| was)|who won|check|get|find|latest|current)\s+/i, "")
    .trim();

  const betweenMatch = cleaned.match(/\bbetween\s+(.+?)\s+\band\b\s+(.+?)(?:\s+\bon\b|\?|$)/i);
  if (betweenMatch) {
    const sideA = tokenize(betweenMatch[1]);
    const sideB = tokenize(betweenMatch[2]);
    if (sideA.length > 0 && sideB.length > 0) {
      return { allTokens: Array.from(new Set([...sideA, ...sideB])), sideA, sideB };
    }
  }

  const vsParts = cleaned.split(/\s+(?:vs\.?|v\.?|against|@)\s+/i);
  if (vsParts.length === 2) {
    const sideA = tokenize(vsParts[0]);
    const sideB = tokenize(vsParts[1]);
    if (sideA.length > 0 && sideB.length > 0) {
      return { allTokens: Array.from(new Set([...sideA, ...sideB])), sideA, sideB };
    }
  }

  return { allTokens: tokenize(cleaned), sideA: [], sideB: [] };
}

function tokenMatchesHaystack(token: string, hay: string): boolean {
  const re = new RegExp(`\\b${escapeRegex(token)}\\b`, "i");
  if (re.test(hay)) return true;
  const aliases = TEAM_ALIASES[token];
  if (aliases) {
    return aliases.some((a) => new RegExp(`\\b${escapeRegex(a)}\\b`, "i").test(hay));
  }
  return false;
}

function buildTeamHaystack(evSummary: ReturnType<typeof summarizeEvent>) {
  return [
    evSummary.name,
    evSummary.home_team,
    evSummary.away_team,
    evSummary.home_short,
    evSummary.away_short,
    evSummary.home_abbr,
    evSummary.away_abbr,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function scoreEvent(
  evSummary: ReturnType<typeof summarizeEvent>,
  allTokens: string[],
  sideA: string[],
  sideB: string[]
): { hits: number; matchedSides: number; homeHits: number; awayHits: number } {
  const homeHay = [evSummary.home_team, evSummary.home_short, evSummary.home_abbr].filter(Boolean).join(" ").toLowerCase();
  const awayHay = [evSummary.away_team, evSummary.away_short, evSummary.away_abbr].filter(Boolean).join(" ").toLowerCase();
  const fullHay = buildTeamHaystack(evSummary);

  let hits = 0;
  let homeHits = 0;
  let awayHits = 0;
  for (const t of allTokens) {
    if (tokenMatchesHaystack(t, fullHay)) hits++;
    if (tokenMatchesHaystack(t, homeHay)) homeHits++;
    if (tokenMatchesHaystack(t, awayHay)) awayHits++;
  }

  let matchedSides = 0;
  if (sideA.length > 0 && sideB.length > 0) {
    const aOnHome = sideA.some((t) => tokenMatchesHaystack(t, homeHay));
    const aOnAway = sideA.some((t) => tokenMatchesHaystack(t, awayHay));
    const bOnHome = sideB.some((t) => tokenMatchesHaystack(t, homeHay));
    const bOnAway = sideB.some((t) => tokenMatchesHaystack(t, awayHay));
    if ((aOnHome && bOnAway) || (aOnAway && bOnHome)) {
      matchedSides = 2;
    } else if (aOnHome || aOnAway || bOnHome || bOnAway) {
      matchedSides = 1;
    }
  } else if (hits > 0) {
    matchedSides = 1;
  }

  return { hits, matchedSides, homeHits, awayHits };
}

async function fetchLeagueEvents(leaguePath: string, dateParam?: string) {
  const qs = dateParam ? `?dates=${dateParam}` : "";
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${leaguePath}/scoreboard${qs}`, {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const d = await res.json().catch(() => ({}));
    return Array.isArray(d?.events) ? d.events : [];
  } catch {
    return [];
  }
}

async function fetchTeamEvents(query: string, allowWomens = false): Promise<Array<{ event: any; leagueKey: string }>> {
  try {
    const searchUrl = `https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(query)}&limit=5&type=team`;
    const res = await fetch(searchUrl, { signal: AbortSignal.timeout(4000), cache: "no-store" });
    if (!res.ok) return [];
    const data = await res.json().catch(() => ({}));
    const rawItems: any[] = Array.isArray(data?.items) ? data.items : [];
    const filtered = allowWomens
      ? rawItems
      : rawItems.filter((it) => !/\.w\.|womens/i.test(String(it?.league || "")));
    const items = (filtered.length > 0 ? filtered : rawItems).slice(0, 2);
    const schedules = await Promise.all(
      items.map(async (item: any) => {
        if (!item?.id || !item?.sport || !item?.league) return [];
        const schedUrl = `https://site.api.espn.com/apis/site/v2/sports/${item.sport}/${item.league}/teams/${item.id}/schedule`;
        const sRes = await fetch(schedUrl, { signal: AbortSignal.timeout(4500), cache: "no-store" }).catch(() => null);
        if (!sRes || !sRes.ok) return [];
        const sData = await sRes.json().catch(() => ({}));
        const events: any[] = Array.isArray(sData?.events) ? sData.events : [];
        const leagueKey = String(item.league).toUpperCase();
        return events.map((event) => ({ event, leagueKey }));
      })
    );
    return schedules.flat();
  } catch {
    return [];
  }
}

function summarizeEvent(ev: any, leagueKey: string) {
  const comp = ev?.competitions?.[0];
  const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
  const home = competitors.find((c: any) => c.homeAway === "home") || competitors[0];
  const away = competitors.find((c: any) => c.homeAway === "away") || competitors[1];
  const statusType = comp?.status?.type || ev?.status?.type || {};
  const completed = Boolean(statusType?.completed);
  const stateRaw = String(statusType?.state || "").toLowerCase();
  const statusNorm = completed ? "final" : stateRaw === "in" ? "in progress" : "scheduled";
  const rawHomeScore = home?.score?.value ?? home?.score;
  const rawAwayScore = away?.score?.value ?? away?.score;
  const homeScore =
    statusNorm !== "scheduled" && rawHomeScore !== undefined && rawHomeScore !== null && rawHomeScore !== ""
      ? Number(rawHomeScore)
      : null;
  const awayScore =
    statusNorm !== "scheduled" && rawAwayScore !== undefined && rawAwayScore !== null && rawAwayScore !== ""
      ? Number(rawAwayScore)
      : null;
  let winner: string | null = null;
  if (completed && home && away) {
    if (home.winner) winner = home.team?.displayName || home.team?.name;
    else if (away.winner) winner = away.team?.displayName || away.team?.name;
    else if (homeScore !== null && awayScore !== null) {
      if (homeScore > awayScore) winner = home.team?.displayName || home.team?.name;
      else if (awayScore > homeScore) winner = away.team?.displayName || away.team?.name;
      else winner = "Draw";
    }
  }

  return {
    league: leagueKey.toUpperCase(),
    event_id: ev.id,
    name: ev.name || ev.shortName || "",
    date: ev.date,
    status: statusNorm,
    completed,
    home_team: home?.team?.displayName || null,
    home_short: home?.team?.shortDisplayName || null,
    home_abbr: home?.team?.abbreviation || null,
    home_score: homeScore,
    away_team: away?.team?.displayName || null,
    away_short: away?.team?.shortDisplayName || null,
    away_abbr: away?.team?.abbreviation || null,
    away_score: awayScore,
    winner,
    score:
      homeScore !== null && awayScore !== null
        ? `${away?.team?.abbreviation || away?.team?.shortDisplayName || "AWAY"} ${awayScore} - ${home?.team?.abbreviation || home?.team?.shortDisplayName || "HOME"} ${homeScore}`
        : null,
  };
}

async function querySports(queryRaw: string, leagueRaw: string, dateRaw = "") {
  const normalizedQuery = normalizeTeamString(queryRaw);
  const q = normalizedQuery.trim().toLowerCase();
  const explicitIso = extractExplicitIsoDate(dateRaw) || extractExplicitIsoDate(normalizedQuery);
  const asksYesterday = /\byesterday\b|\blast night\b/i.test(normalizedQuery);
  const isTwoSidedQuery = /\b(?:vs\.?|v\.?|against)\b|\b@\b|\bbetween\s+.+\s+\band\b/i.test(normalizedQuery);

  let dateParams: string[];
  if (explicitIso) {
    const base = new Date(`${explicitIso}T12:00:00Z`);
    dateParams = [-1, 0, 1].map((offset) => formatYyyymmdd(new Date(base.getTime() + offset * 86_400_000)));
  } else {
    dateParams = [0, 1, 2, 3, 4, 5, 6, 7].map((d) => formatYyyymmdd(new Date(Date.now() - d * 86_400_000)));
  }

  let leagueFilter = leagueRaw.trim().toLowerCase();
  if (!leagueFilter) {
    for (const w of q.split(/[^a-z0-9]+/)) {
      if (LEAGUE_ALIASES[w]) {
        leagueFilter = LEAGUE_ALIASES[w];
        break;
      }
    }
  }
  const explicitTargets = leagueFilter
    ? ALL_LEAGUES.filter((l) => l.key === leagueFilter || l.path.includes(leagueFilter))
    : [];
  const tier1Targets = explicitTargets.length ? explicitTargets : PRIMARY_LEAGUES;

  const { allTokens, sideA, sideB } = parseMatchupSides(normalizedQuery);
  const targetTs = explicitIso ? new Date(`${explicitIso}T12:00:00Z`).getTime() : Date.now();

  const fetchTier = async (targets: Array<{ key: string; path: string }>) => {
    const nested = await Promise.all(
      dateParams.map((dParam, idx) =>
        Promise.all(
          targets.map(async (l) => ({
            key: l.key,
            dayOffset: idx,
            events: await fetchLeagueEvents(l.path, dParam),
          }))
        )
      )
    );
    return nested.flat().flatMap((b) =>
      b.events.map((ev: any) => ({
        summary: summarizeEvent(ev, b.key),
        dayOffset: b.dayOffset,
      }))
    );
  };

  let allSummaries = await fetchTier(tier1Targets);
  if (!explicitTargets.length) {
    const tier1HasFull = allTokens.length > 0 && allSummaries.some((x) => {
      const sc = scoreEvent(x.summary, allTokens, sideA, sideB);
      return isTwoSidedQuery ? sc.matchedSides === 2 : sc.hits >= Math.min(allTokens.length, 2);
    });
    if (!tier1HasFull) {
      const extra = await fetchTier(SECONDARY_LEAGUES);
      allSummaries = allSummaries.concat(extra);
    }
  }

  const dedupeEvents = (
    items: Array<{ summary: ReturnType<typeof summarizeEvent>; dayOffset: number; sc: ReturnType<typeof scoreEvent> }>
  ) => {
    const seen = new Set<string>();
    const out: typeof items = [];
    for (const item of items) {
      const key = String(item.summary.event_id || `${item.summary.name}:${item.summary.date}`);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  };

  const rankSort = (
    a: { summary: ReturnType<typeof summarizeEvent>; dayOffset: number; sc: ReturnType<typeof scoreEvent> },
    b: { summary: ReturnType<typeof summarizeEvent>; dayOffset: number; sc: ReturnType<typeof scoreEvent> }
  ) => {
    if (b.sc.matchedSides !== a.sc.matchedSides) return b.sc.matchedSides - a.sc.matchedSides;
    if (b.sc.hits !== a.sc.hits) return b.sc.hits - a.sc.hits;
    const activeA = a.summary.status !== "scheduled" ? 1 : 0;
    const activeB = b.summary.status !== "scheduled" ? 1 : 0;
    if (activeB !== activeA) return activeB - activeA;
    if (explicitIso) {
      const diffA = Math.abs(new Date(a.summary.date || 0).getTime() - targetTs);
      const diffB = Math.abs(new Date(b.summary.date || 0).getTime() - targetTs);
      return diffA - diffB;
    }
    if (asksYesterday) {
      const yA = a.summary.completed ? 1 : 0;
      const yB = b.summary.completed ? 1 : 0;
      if (yB !== yA) return yB - yA;
    }
    if (a.summary.status === "scheduled" && b.summary.status === "scheduled") {
      return new Date(a.summary.date || 0).getTime() - new Date(b.summary.date || 0).getTime();
    }
    return new Date(b.summary.date || 0).getTime() - new Date(a.summary.date || 0).getTime();
  };

  let scored = allTokens.length
    ? allSummaries
        .map((x) => ({ ...x, sc: scoreEvent(x.summary, allTokens, sideA, sideB) }))
        .filter((x) => (isTwoSidedQuery && sideA.length > 0 && sideB.length > 0 ? x.sc.matchedSides === 2 : x.sc.hits > 0))
        .sort(rankSort)
    : allSummaries
        .map((x) => ({ ...x, sc: { hits: 0, matchedSides: 0, homeHits: 0, awayHits: 0 } }))
        .sort(rankSort);

  // Fallback to team schedules when scoreboards don't have the requested matchup/recent game
  if ((scored.length === 0 || (allTokens.length > 0 && scored[0].summary.status === "scheduled")) && allTokens.length > 0) {
    const searchCandidates = isTwoSidedQuery && sideA.length > 0 && sideB.length > 0
      ? Array.from(new Set([sideA.join(" "), sideB.join(" ")]))
      : Array.from(new Set([allTokens.slice(0, 2).join(" "), ...allTokens.filter((t) => t.length >= 3).slice(0, 3)]));

    const allowWomens = /\bwomen|\bwnba|\bwsl\b/i.test(queryRaw);
    const scheduleRows = (await Promise.all(searchCandidates.map((cand) => fetchTeamEvents(cand, allowWomens)))).flat();
    const schedScored = scheduleRows
      .map((r) => {
        const summary = summarizeEvent(r.event, r.leagueKey);
        return { summary, dayOffset: 0, sc: scoreEvent(summary, allTokens, sideA, sideB) };
      })
      .filter((x) => {
        const teamOk = isTwoSidedQuery && sideA.length > 0 && sideB.length > 0 ? x.sc.matchedSides === 2 : x.sc.hits > 0;
        if (!teamOk) return false;
        if (explicitIso) {
          const diffDays = Math.abs(new Date(x.summary.date || 0).getTime() - targetTs) / 86_400_000;
          return Number.isFinite(diffDays) && diffDays <= 4;
        }
        return true;
      })
      .sort(rankSort);

    if (schedScored.length > 0) {
      const topSched = schedScored[0];
      if (scored.length === 0 || topSched.summary.status !== "scheduled") {
        scored = schedScored;
      }
    }
  }

  const matches = dedupeEvents(scored).map((x) => {
    const { home_short, away_short, home_abbr, away_abbr, ...clean } = x.summary;
    return clean;
  });

  const top = matches[0] || null;
  if (!top) {
    const msg = `No live, scheduled, or recent finished ESPN fixture found for "${queryRaw}".`;
    return NextResponse.json({
      verdict: "team_not_playing",
      available: false,
      query: queryRaw,
      home_team: null,
      away_team: null,
      home_score: null,
      away_score: null,
      winner: null,
      status: "not_playing",
      date: explicitIso,
      match_count: 0,
      matches: [],
      reason: msg,
      answer: msg,
      source: "espn-scoreboard",
    });
  }

  const answer = `${top.league}: ${top.away_team ?? "Away"} (${top.away_score ?? "n/a"}) vs ${top.home_team ?? "Home"} (${top.home_score ?? "n/a"}) — status: ${top.status}${top.winner ? `, winner: ${top.winner}` : ""}, date: ${top.date}. Source: ESPN.`;

  return NextResponse.json({
    verdict: "ok",
    available: true,
    query: queryRaw,
    league: top.league,
    home_team: top.home_team,
    away_team: top.away_team,
    home_score: top.home_score,
    away_score: top.away_score,
    score: top.score,
    winner: top.winner,
    status: top.status,
    date: top.date,
    match_count: matches.length,
    top_match: top,
    matches: matches.slice(0, 5),
    reason: answer,
    answer,
    source: "espn-scoreboard",
    checked_at: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const query =
    req.nextUrl.searchParams.get("game") ||
    req.nextUrl.searchParams.get("query") ||
    req.nextUrl.searchParams.get("question") ||
    req.nextUrl.searchParams.get("team") ||
    req.nextUrl.searchParams.get("match") ||
    "";
  const league = req.nextUrl.searchParams.get("league") || "";
  const date = req.nextUrl.searchParams.get("date") || "";
  if (!query.trim() && !league.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: game" }, { status: 400 });
  }
  try {
    return await querySports(query || league, league, date);
  } catch (err: any) {
    console.error("[app/api/miner/sports/route.ts] Sports scoreboard lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Sports scoreboard lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const query = String(body?.game || body?.query || body?.question || body?.team || body?.match || "");
  const league = String(body?.league || "");
  const date = String(body?.date || "");
  if (!query.trim() && !league.trim()) {
    return NextResponse.json({ error: "Missing required field: game" }, { status: 400 });
  }
  try {
    return await querySports(query || league, league, date);
  } catch (err: any) {
    console.error("[app/api/miner/sports/route.ts] Sports scoreboard lookup failed:", err?.message || err);
    return NextResponse.json({ error: "Sports scoreboard lookup failed" }, { status: 502 });
  }
}
