import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const LEAGUES: Array<{ key: string; path: string }> = [
  { key: "nba", path: "basketball/nba" },
  { key: "nfl", path: "football/nfl" },
  { key: "mlb", path: "baseball/mlb" },
  { key: "nhl", path: "hockey/nhl" },
  { key: "epl", path: "soccer/eng.1" },
  { key: "ucl", path: "soccer/uefa.champions" },
];

const STOPWORDS = new Set([
  "vs", "v", "the", "and", "or", "in", "at", "on", "of", "for", "to", "a",
  "game", "match", "score", "scores", "won", "win", "winner", "who", "did",
  "what", "is", "was", "current", "latest", "recent", "last", "night", "today",
  "yesterday", "final", "result", "results", "right", "now",
]);

async function fetchLeagueEvents(leaguePath: string, dateParam?: string) {
  const qs = dateParam ? `?dates=${dateParam}` : "";
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${leaguePath}/scoreboard${qs}`, {
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const d = await res.json().catch(() => ({}));
    return Array.isArray(d?.events) ? d.events : [];
  } catch {
    return [];
  }
}

async function fetchTeamLatestEvent(query: string) {
  try {
    const searchUrl = `https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(query)}&limit=3&type=team`;
    const res = await fetch(searchUrl, { signal: AbortSignal.timeout(5500), cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json().catch(() => ({}));
    const item = data?.items?.[0];
    if (!item?.id || !item?.sport || !item?.league) return null;
    const schedUrl = `https://site.api.espn.com/apis/site/v2/sports/${item.sport}/${item.league}/teams/${item.id}/schedule`;
    const sRes = await fetch(schedUrl, { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!sRes.ok) return null;
    const sData = await sRes.json().catch(() => ({}));
    const events: any[] = Array.isArray(sData?.events) ? sData.events : [];
    // Prefer the most recent completed or in-progress event, else next scheduled
    const completedOrLive = events.filter((ev) => {
      const state = String(ev?.competitions?.[0]?.status?.type?.state || "").toLowerCase();
      return state === "post" || state === "in";
    });
    const picked = completedOrLive[completedOrLive.length - 1] || events[0];
    return picked ? { event: picked, leagueKey: String(item.league).toUpperCase() } : null;
  } catch {
    return null;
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
  const homeScore = rawHomeScore !== undefined && rawHomeScore !== null && rawHomeScore !== "" ? Number(rawHomeScore) : null;
  const awayScore = rawAwayScore !== undefined && rawAwayScore !== null && rawAwayScore !== "" ? Number(rawAwayScore) : null;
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
    name: ev.name || ev.shortName,
    date: ev.date,
    status: statusNorm,
    completed,
    home_team: home?.team?.displayName || null,
    home_score: homeScore,
    away_team: away?.team?.displayName || null,
    away_score: awayScore,
    winner,
    score:
      homeScore !== null && awayScore !== null
        ? `${away?.team?.abbreviation || away?.team?.shortDisplayName || "AWAY"} ${awayScore} - ${home?.team?.abbreviation || home?.team?.shortDisplayName || "HOME"} ${homeScore}`
        : null,
  };
}

function scoreMatch(evSummary: ReturnType<typeof summarizeEvent>, tokens: string[]): number {
  const hay = `${evSummary.name} ${evSummary.home_team} ${evSummary.away_team} ${evSummary.league}`.toLowerCase();
  let hits = 0;
  for (const t of tokens) {
    if (hay.includes(t)) hits++;
  }
  return hits;
}

async function querySports(queryRaw: string, leagueRaw: string) {
  const q = queryRaw.trim().toLowerCase();
  const dateMatch = queryRaw.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const explicitDate = dateMatch ? `${dateMatch[1]}${dateMatch[2]}${dateMatch[3]}` : undefined;
  const yesterdayStr = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");

  const leagueFilter = leagueRaw.trim().toLowerCase();
  const targets = leagueFilter
    ? LEAGUES.filter((l) => l.key === leagueFilter || l.path.includes(leagueFilter))
    : LEAGUES;
  const activeTargets = targets.length ? targets : LEAGUES;

  const boards = await Promise.all(
    activeTargets.map(async (l) => ({
      key: l.key,
      events: await fetchLeagueEvents(l.path, explicitDate),
    }))
  );

  const tokens = q
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t) && !/^20\d{2}$/.test(t));

  let allSummaries = boards.flatMap((b) => b.events.map((ev: any) => summarizeEvent(ev, b.key)));
  let matches = tokens.length
    ? allSummaries
        .map((m) => ({ m, score: scoreMatch(m, tokens) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.m)
    : allSummaries.slice(0, 5);

  // If not found on today's board and no explicit date was supplied, check yesterday's scoreboard + ESPN team search
  if (matches.length === 0 && !explicitDate) {
    const [yestBoards, teamHit] = await Promise.all([
      Promise.all(activeTargets.map(async (l) => ({ key: l.key, events: await fetchLeagueEvents(l.path, yesterdayStr) }))),
      tokens.length ? fetchTeamLatestEvent(tokens.slice(0, 2).join(" ")) : Promise.resolve(null),
    ]);
    const yestSummaries = yestBoards.flatMap((b) => b.events.map((ev: any) => summarizeEvent(ev, b.key)));
    matches = yestSummaries
      .map((m) => ({ m, score: scoreMatch(m, tokens) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.m);

    if (matches.length === 0 && teamHit) {
      matches = [summarizeEvent(teamHit.event, teamHit.leagueKey)];
    }
  }

  const top = matches[0] || null;
  if (!top) {
    return NextResponse.json(
      {
        error: `No matching ESPN scoreboard fixture found for "${queryRaw}".`,
        query: queryRaw,
        match_count: 0,
        matches: [],
        source: "espn-scoreboard",
      },
      { status: 404 }
    );
  }

  const answer = `${top.league}: ${top.away_team ?? "Away"} (${top.away_score ?? "n/a"}) vs ${top.home_team ?? "Home"} (${top.home_score ?? "n/a"}) — status: ${top.status}${top.winner ? `, winner: ${top.winner}` : ""}, date: ${top.date}. Source: ESPN.`;

  return NextResponse.json({
    query: queryRaw,
    home_team: top.home_team,
    away_team: top.away_team,
    home_score: top.home_score,
    away_score: top.away_score,
    winner: top.winner,
    status: top.status,
    date: top.date,
    match_count: matches.length,
    top_match: top,
    matches: matches.slice(0, 5),
    answer,
    source: "espn-scoreboard",
    checked_at: new Date().toISOString(),
  });
}

export async function GET(req: NextRequest) {
  const query =
    req.nextUrl.searchParams.get("game") ||
    req.nextUrl.searchParams.get("query") ||
    req.nextUrl.searchParams.get("team") ||
    req.nextUrl.searchParams.get("match") ||
    "";
  const league = req.nextUrl.searchParams.get("league") || "";
  if (!query.trim() && !league.trim()) {
    return NextResponse.json({ error: "Missing required query parameter: game" }, { status: 400 });
  }
  try {
    return await querySports(query || league, league);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Sports scoreboard lookup failed" }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const query = String(body?.game || body?.query || body?.team || body?.match || "");
  const league = String(body?.league || "");
  if (!query.trim() && !league.trim()) {
    return NextResponse.json({ error: "Missing required field: game" }, { status: 400 });
  }
  try {
    return await querySports(query || league, league);
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Sports scoreboard lookup failed" }, { status: 502 });
  }
}
