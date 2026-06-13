export const ESPN_WORLD_CUP_SCOREBOARD_URL =
  "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard";

type ESPNStatistic = {
  name?: string;
  abbreviation?: string;
  displayValue?: string;
};

type ESPNAthlete = {
  id?: string;
  displayName?: string;
  fullName?: string;
  shortName?: string;
  jersey?: string;
  position?: string;
  headshot?: string;
  team?: { id?: string };
};

type ESPNCompetitor = {
  id?: string;
  homeAway?: "home" | "away";
  winner?: boolean;
  score?: string;
  team?: {
    id?: string;
    abbreviation?: string;
    displayName?: string;
    shortDisplayName?: string;
    logo?: string;
    color?: string;
  };
  statistics?: ESPNStatistic[];
};

type ESPNDetail = {
  type?: { text?: string };
  clock?: { displayValue?: string };
  team?: { id?: string };
  scoringPlay?: boolean;
  yellowCard?: boolean;
  redCard?: boolean;
  athletesInvolved?: ESPNAthlete[];
};

type ESPNCompetition = {
  id?: string;
  date?: string;
  startDate?: string;
  status?: {
    displayClock?: string;
    type?: {
      state?: "pre" | "in" | "post";
      completed?: boolean;
      description?: string;
      detail?: string;
      shortDetail?: string;
    };
  };
  venue?: {
    id?: string;
    fullName?: string;
    address?: {
      city?: string;
      state?: string;
      country?: string;
    };
  };
  broadcasts?: { names?: string[] }[];
  competitors?: ESPNCompetitor[];
  details?: ESPNDetail[];
  altGameNote?: string;
};

type ESPNEvent = {
  id?: string;
  name?: string;
  shortName?: string;
  date?: string;
  competitions?: ESPNCompetition[];
};

export type WorldCupTeam = {
  id: string;
  name: string;
  abbreviation: string;
  logo?: string;
  color?: string;
  homeAway: "home" | "away";
  score: string;
  winner?: boolean;
  stats: {
    possession?: string;
    shots?: string;
    shotsOnTarget?: string;
    corners?: string;
    fouls?: string;
  };
};

export type WorldCupMoment = {
  minute: string;
  type: string;
  teamId?: string;
  player?: string;
  playerPosition?: string;
  playerHeadshot?: string;
  isGoal: boolean;
  isCard: boolean;
};

export type WorldCupMatch = {
  id: string;
  name: string;
  shortName: string;
  date: string;
  statusState: "pre" | "in" | "post";
  statusText: string;
  displayClock?: string;
  note?: string;
  venue: {
    id?: string;
    name: string;
    city?: string;
    region?: string;
    country?: string;
  };
  broadcasts: string[];
  teams: WorldCupTeam[];
  moments: WorldCupMoment[];
};

export type WorldCupScoreboard = {
  fetchedAt: string;
  leagueName: string;
  seasonName: string;
  sourceUrl: string;
  matches: WorldCupMatch[];
};

type ScoreboardResponse = {
  leagues?: { name?: string; season?: { displayName?: string } }[];
  events?: ESPNEvent[];
};

function findStat(stats: ESPNStatistic[] | undefined, name: string) {
  return stats?.find((stat) => stat.name === name)?.displayValue;
}

function normalizeTeam(competitor: ESPNCompetitor): WorldCupTeam {
  const stats = competitor.statistics;

  return {
    id: competitor.team?.id ?? competitor.id ?? "unknown-team",
    name: competitor.team?.displayName ?? competitor.team?.shortDisplayName ?? "TBD",
    abbreviation: competitor.team?.abbreviation ?? "TBD",
    logo: competitor.team?.logo,
    color: competitor.team?.color,
    homeAway: competitor.homeAway ?? "away",
    score: competitor.score ?? "0",
    winner: competitor.winner,
    stats: {
      possession: findStat(stats, "possessionPct"),
      shots: findStat(stats, "totalShots"),
      shotsOnTarget: findStat(stats, "shotsOnTarget"),
      corners: findStat(stats, "wonCorners"),
      fouls: findStat(stats, "foulsCommitted"),
    },
  };
}

function normalizeMoment(detail: ESPNDetail): WorldCupMoment {
  const athlete = detail.athletesInvolved?.[0];

  return {
    minute: detail.clock?.displayValue ?? "",
    type: detail.type?.text ?? "Match event",
    teamId: detail.team?.id ?? athlete?.team?.id,
    player: athlete?.displayName ?? athlete?.fullName ?? athlete?.shortName,
    playerPosition: athlete?.position,
    playerHeadshot: athlete?.headshot,
    isGoal: Boolean(detail.scoringPlay),
    isCard: Boolean(detail.yellowCard || detail.redCard),
  };
}

function normalizeMatch(event: ESPNEvent): WorldCupMatch | null {
  const competition = event.competitions?.[0];
  if (!competition) return null;

  const status = competition.status?.type;
  const venueAddress = competition.venue?.address;
  const broadcasts = competition.broadcasts?.flatMap((broadcast) => broadcast.names ?? []) ?? [];

  return {
    id: event.id ?? competition.id ?? event.name ?? crypto.randomUUID(),
    name: event.name ?? "World Cup Match",
    shortName: event.shortName ?? event.name ?? "Match",
    date: competition.date ?? competition.startDate ?? event.date ?? "",
    statusState: status?.state ?? "pre",
    statusText: status?.shortDetail ?? status?.detail ?? status?.description ?? "Scheduled",
    displayClock: competition.status?.displayClock,
    note: competition.altGameNote,
    venue: {
      id: competition.venue?.id,
      name: competition.venue?.fullName ?? "Venue TBD",
      city: venueAddress?.city,
      region: venueAddress?.state,
      country: venueAddress?.country,
    },
    broadcasts: Array.from(new Set(broadcasts)).filter(Boolean),
    teams: (competition.competitors ?? []).map(normalizeTeam),
    moments: (competition.details ?? []).map(normalizeMoment),
  };
}

export function normalizeScoreboards(
  scoreboards: ScoreboardResponse[],
  fetchedAt: string,
  sourceUrl = ESPN_WORLD_CUP_SCOREBOARD_URL,
): WorldCupScoreboard {
  const matches = scoreboards
    .flatMap((scoreboard) => scoreboard.events ?? [])
    .map(normalizeMatch)
    .filter((match): match is WorldCupMatch => Boolean(match));

  const uniqueMatches = Array.from(
    new Map(matches.map((match) => [match.id, match])).values(),
  ).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const firstLeague = scoreboards.find((scoreboard) => scoreboard.leagues?.[0])?.leagues?.[0];

  return {
    fetchedAt,
    leagueName: firstLeague?.name ?? "FIFA World Cup",
    seasonName: firstLeague?.season?.displayName ?? "FIFA World Cup",
    sourceUrl,
    matches: uniqueMatches,
  };
}
