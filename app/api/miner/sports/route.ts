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

async function fetchLeagueEvents(leaguePath: string, dateParam?: string) {
  const qs = dateParam ? `?dates=${dateParam}` : "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${leaguePath}/scoreboard${qs}`, {
        signal: AbortSignal.timeout(12000),
        cache: "no-store",
      });
      if (!res.ok) continue;
      const d = await res.json().catch(() => ({}));
      if (Array.isArray(d?.events) && d.events.length > 0) return d.events;
    } catch {}
  }
  return [];
}

function summarizeEvent(ev: any, leagueKey: string) {
  const comp = ev?.competitions?.[0];
  const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
  const home = competitors.find((c: any) => c.homeAway === "home") || competitors[0];
  const away = competitors.find((c: any) => c.homeAway === "away") || competitors[1];
  const completed = Boolean(ev?.status?.type?.completed);
  const stateRaw = String(ev?.status?.type?.state || "").toLowerCase();
  const statusNorm = completed ? "final" : stateRaw === "in" ? "in progress" : "scheduled";
  const homeScore = home?.score !== undefined ? Number(home.score) : null;
  const awayScore = away?.score !== undefined ? Number(away.score) : null;
  let winner: string | null = null;
  if (completed && home && away) {
    if (home.winner) winner = home.team?.displayName || home.team?.name;
    else if (away.winner) winner = away.team?.displayName || away.team?.name;
    else if (homeScore !== null && awayScore !== null && homeScore === awayScore) winner = "Draw";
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
    score: homeScore !== null && awayScore !== null ? `${away?.team?.abbreviation || "AWAY"} ${awayScore} - ${home?.team?.abbreviation || "HOME"} ${homeScore}` : null,
  };
}

async function querySports(queryRaw: string, leagueRaw: string) {
  const q = queryRaw.trim().toLowerCase();
  const dateMatch = queryRaw.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const dateParam = dateMatch ? `${dateMatch[1]}${dateMatch[2]}${dateMatch[3]}` : undefined;

  const leagueFilter = leagueRaw.trim().toLowerCase();
  const targets = leagueFilter
    ? LEAGUES.filter((l) => l.key === leagueFilter || l.path.includes(leagueFilter))
    : LEAGUES;
  const activeTargets = targets.length ? targets : LEAGUES;

  const boards = await Promise.all(
    activeTargets.map(async (l) => ({
      key: l.key,
      events: await fetchLeagueEvents(l.path, dateParam),
    }))
  );

  const tokens = q.split(/\s+/).filter((t) => t.length >= 2 && !["vs", "the", "and", "game", "score", "won", "who", "did"].includes(t));
  const allSummaries = boards.flatMap((b) => b.events.map((ev: any) => summarizeEvent(ev, b.key)));

  let matches = tokens.length
    ? allSummaries.filter((m) => {
        const hay = `${m.name} ${m.home_team} ${m.away_team} ${m.league}`.toLowerCase();
        return tokens.some((t) => hay.includes(t));
      })
    : allSummaries.slice(0, 5);

  if (matches.length === 0) matches = allSummaries.slice(0, 3);
  const top = matches[0] || null;

  return NextResponse.json({
    query: queryRaw,
    home_team: top?.home_team ?? null,
    away_team: top?.away_team ?? null,
    home_score: top?.home_score ?? null,
    away_score: top?.away_score ?? null,
    winner: top?.winner ?? null,
    status: top?.status ?? "scheduled",
    date: top?.date ?? null,
    match_count: matches.length,
    top_match: top,
    matches: matches.slice(0, 5),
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
