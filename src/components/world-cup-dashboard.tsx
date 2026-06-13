"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CircleDot,
  MapPin,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";

import type { WorldCupMatch, WorldCupScoreboard, WorldCupTeam } from "@/lib/world-cup";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MatchBucket = "all" | "live" | "upcoming" | "final";

const bucketLabels: Record<MatchBucket, string> = {
  all: "All",
  live: "Live",
  upcoming: "Upcoming",
  final: "Final",
};

function formatKickoff(value: string) {
  if (!value) return "Time TBD";

  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatShortTime(value: string) {
  if (!value) return "TBD";

  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function statusTone(match: WorldCupMatch) {
  if (match.statusState === "in") return "border-emerald-500 bg-emerald-50 text-emerald-800";
  if (match.statusState === "post") return "border-stone-300 bg-stone-100 text-stone-700";
  return "border-red-200 bg-red-50 text-red-700";
}

function TeamRow({ team }: { team: WorldCupTeam }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-md border border-stone-200 bg-white px-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        {team.logo ? (
          <img src={team.logo} alt="" className="h-8 w-8 shrink-0 rounded-full object-contain" />
        ) : (
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-stone-100 text-xs font-bold">
            {team.abbreviation}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold leading-tight text-stone-950">{team.name}</div>
          <div className="truncate text-xs uppercase tracking-wide text-stone-500">{team.homeAway}</div>
        </div>
      </div>
      <div className="shrink-0 text-xl font-black tabular-nums leading-none text-stone-950 sm:text-2xl">
        {team.score}
      </div>
    </div>
  );
}

function MatchCard({
  match,
  selected,
  onSelect,
}: {
  match: WorldCupMatch;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full min-w-0 rounded-lg border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
        selected ? "border-emerald-500 ring-2 ring-emerald-100" : "border-stone-200",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className={cn("rounded-full border px-2.5 py-1 text-xs font-bold", statusTone(match))}>
          {match.statusState === "in" ? `${match.displayClock || "Live"} live` : match.statusText}
        </span>
        <span className="text-xs font-medium text-stone-500">{formatShortTime(match.date)}</span>
      </div>

      <div className="mt-4 space-y-2">
        {match.teams.map((team) => (
          <TeamRow key={`${match.id}-${team.id}-${team.homeAway}`} team={team} />
        ))}
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs text-stone-600">
        <MapPin className="h-3.5 w-3.5" />
        <span className="truncate">{match.venue.name}</span>
      </div>
    </button>
  );
}

function StatPill({ label, value }: { label: string; value?: string }) {
  return (
    <div className="min-w-0 rounded-md border border-stone-200 bg-white px-3 py-2">
      <div className="text-xs text-stone-500">{label}</div>
      <div className="truncate text-lg font-black leading-tight text-stone-950">{value ?? "-"}</div>
    </div>
  );
}

function formatCountdown(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds };
}

function CountdownBlock({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-md border border-stone-200 bg-white px-3 py-3 text-center">
      <div className="text-2xl font-black tabular-nums leading-none text-stone-950">
        {String(value).padStart(2, "0")}
      </div>
      <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-stone-500">
        {label}
      </div>
    </div>
  );
}

export function WorldCupDashboard() {
  const [scoreboard, setScoreboard] = useState<WorldCupScoreboard | null>(null);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [bucket, setBucket] = useState<MatchBucket>("all");
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadScoreboard() {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/world-cup", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load the ESPN scoreboard.");
      const data = (await response.json()) as WorldCupScoreboard;
      setScoreboard(data);
      setSelectedMatchId((current) => current ?? data.matches[0]?.id ?? null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load matches.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadScoreboard();
    const interval = window.setInterval(loadScoreboard, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, []);

  const matches = scoreboard?.matches ?? [];
  const filteredMatches = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return matches.filter((match) => {
      const bucketMatch =
        bucket === "all" ||
        (bucket === "live" && match.statusState === "in") ||
        (bucket === "upcoming" && match.statusState === "pre") ||
        (bucket === "final" && match.statusState === "post");

      const queryMatch =
        !normalizedQuery ||
        [
          match.name,
          match.shortName,
          match.venue.name,
          match.venue.city,
          match.venue.country,
          ...match.teams.flatMap((team) => [team.name, team.abbreviation]),
          ...match.moments.map((moment) => moment.player ?? ""),
        ].filter((value): value is string => Boolean(value))
          .some((value) => value.toLowerCase().includes(normalizedQuery));

      return bucketMatch && queryMatch;
    });
  }, [bucket, matches, query]);

  const selectedMatch =
    filteredMatches.find((match) => match.id === selectedMatchId) ??
    matches.find((match) => match.id === selectedMatchId) ??
    filteredMatches[0] ??
    matches[0];

  const liveCount = matches.filter((match) => match.statusState === "in").length;
  const upcomingCount = matches.filter((match) => match.statusState === "pre").length;
  const nextUpcomingMatch = matches.find(
    (match) => match.statusState === "pre" && new Date(match.date).getTime() > now,
  );
  const countdown = nextUpcomingMatch
    ? formatCountdown(new Date(nextUpcomingMatch.date).getTime() - now)
    : null;
  const teams = Array.from(new Set(matches.flatMap((match) => match.teams.map((team) => team.name))));
  const venues = Array.from(new Set(matches.map((match) => match.venue.name)));

  return (
    <div className="h-full overflow-y-auto bg-[#f7f6f1] text-stone-950">
      <div className="mx-auto flex min-h-full w-full max-w-7xl flex-col gap-6 px-5 py-6 lg:px-8">
        <header className="rounded-lg border border-stone-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-red-700">
                <Trophy className="h-4 w-4" />
                {scoreboard?.seasonName ?? "FIFA World Cup"}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight lg:text-4xl">
                World Cup Match Center
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
                Upcoming fixtures, live scores, player events, team stats, and stadium details powered by ESPN.
              </p>
            </div>
            <Button onClick={loadScoreboard} disabled={loading} className="w-full gap-2 lg:w-auto">
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              Refresh
            </Button>
          </div>
        </header>

        <section className="grid gap-3 md:grid-cols-4">
          <div className="rounded-lg border border-stone-200 bg-white p-4">
            <CircleDot className="h-5 w-5 text-emerald-600" />
            <div className="mt-3 text-2xl font-black">{liveCount}</div>
            <div className="text-sm text-stone-600">Live matches</div>
          </div>
          <div className="rounded-lg border border-stone-200 bg-white p-4">
            <CalendarDays className="h-5 w-5 text-red-700" />
            <div className="mt-3 text-2xl font-black">{upcomingCount}</div>
            <div className="text-sm text-stone-600">Upcoming matches</div>
          </div>
          <div className="rounded-lg border border-stone-200 bg-white p-4">
            <Shield className="h-5 w-5 text-stone-700" />
            <div className="mt-3 text-2xl font-black">{teams.length}</div>
            <div className="text-sm text-stone-600">Teams loaded</div>
          </div>
          <div className="rounded-lg border border-stone-200 bg-white p-4">
            <MapPin className="h-5 w-5 text-stone-700" />
            <div className="mt-3 text-2xl font-black">{venues.length}</div>
            <div className="text-sm text-stone-600">Venues loaded</div>
          </div>
        </section>

        <section className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wide text-emerald-800">
                <CalendarDays className="h-4 w-4" />
                Next Upcoming Match
              </div>
              {nextUpcomingMatch ? (
                <>
                  <h2 className="mt-2 truncate text-2xl font-black text-stone-950">
                    {nextUpcomingMatch.shortName}
                  </h2>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm text-stone-700">
                    <span>{formatKickoff(nextUpcomingMatch.date)}</span>
                    <span>{nextUpcomingMatch.venue.name}</span>
                    {nextUpcomingMatch.note ? <span>{nextUpcomingMatch.note}</span> : null}
                  </div>
                </>
              ) : (
                <p className="mt-2 text-sm text-stone-700">
                  No upcoming kickoff is currently available from ESPN.
                </p>
              )}
            </div>

            {countdown ? (
              <div className="grid grid-cols-4 gap-2 sm:min-w-[360px]">
                <CountdownBlock label="Days" value={countdown.days} />
                <CountdownBlock label="Hours" value={countdown.hours} />
                <CountdownBlock label="Min" value={countdown.minutes} />
                <CountdownBlock label="Sec" value={countdown.seconds} />
              </div>
            ) : null}
          </div>
        </section>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800">
            {error}
          </div>
        ) : null}

        <main className="grid items-start gap-5 lg:grid-cols-[400px_1fr]">
          <aside className="flex max-h-[560px] min-h-0 flex-col overflow-hidden rounded-lg border border-stone-200 bg-white p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search teams, players, venues"
                className="h-11 w-full rounded-md border border-stone-300 bg-white pl-10 pr-3 text-sm outline-none ring-emerald-600 transition focus:ring-2"
              />
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2">
              {(Object.keys(bucketLabels) as MatchBucket[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBucket(key)}
                  className={cn(
                    "rounded-md border px-2 py-2 text-xs font-bold transition",
                    bucket === key
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100",
                  )}
                >
                  {bucketLabels[key]}
                </button>
              ))}
            </div>

            <div className="mt-4 max-h-[360px] space-y-3 overflow-y-auto overscroll-contain pr-1 pb-1">
              {loading && !matches.length ? (
                <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600">
                  Loading ESPN match data...
                </div>
              ) : filteredMatches.length ? (
                filteredMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    selected={selectedMatch?.id === match.id}
                    onSelect={() => setSelectedMatchId(match.id)}
                  />
                ))
              ) : (
                <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600">
                  No matches match this filter.
                </div>
              )}
            </div>
          </aside>

          <section className="max-h-[560px] overflow-y-auto rounded-lg border border-stone-200 bg-white p-5">
            {selectedMatch ? (
              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-4 border-b border-stone-200 pb-5 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="text-sm font-bold text-red-700">{selectedMatch.note ?? "FIFA World Cup"}</div>
                    <h2 className="mt-1 text-2xl font-black">{selectedMatch.shortName}</h2>
                    <div className="mt-2 flex flex-wrap gap-3 text-sm text-stone-600">
                      <span>{formatKickoff(selectedMatch.date)}</span>
                      <span>{selectedMatch.statusText}</span>
                      {selectedMatch.broadcasts.length ? <span>{selectedMatch.broadcasts.join(", ")}</span> : null}
                    </div>
                  </div>
                  <span className={cn("w-fit rounded-full border px-3 py-1.5 text-sm font-black", statusTone(selectedMatch))}>
                    {selectedMatch.statusState === "in" ? "Live now" : selectedMatch.statusText}
                  </span>
                </div>

                <div className="grid gap-4 xl:grid-cols-2">
                  {selectedMatch.teams.map((team) => (
                    <div key={`${team.id}-${team.homeAway}`} className="rounded-lg border border-stone-200 bg-stone-50 p-4">
                      <TeamRow team={team} />
                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                        <StatPill label="Poss." value={team.stats.possession ? `${team.stats.possession}%` : undefined} />
                        <StatPill label="Shots" value={team.stats.shots} />
                        <StatPill label="On target" value={team.stats.shotsOnTarget} />
                        <StatPill label="Corners" value={team.stats.corners} />
                        <StatPill label="Fouls" value={team.stats.fouls} />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
                  <div className="rounded-lg border border-stone-200 bg-stone-50 p-4">
                    <div className="flex items-center gap-2 text-sm font-black">
                      <Users className="h-4 w-4" />
                      Player and Match Events
                    </div>
                    <div className="mt-4 space-y-2">
                      {selectedMatch.moments.length ? (
                        selectedMatch.moments.slice(-8).reverse().map((moment, index) => (
                          <div key={`${moment.minute}-${moment.player}-${index}`} className="flex items-center gap-3 rounded-md border border-stone-200 bg-white p-3">
                            {moment.playerHeadshot ? (
                              <img src={moment.playerHeadshot} alt="" className="h-10 w-10 rounded-full object-cover" />
                            ) : (
                              <div className="grid h-10 w-10 place-items-center rounded-full bg-stone-100 text-xs font-black">
                                {moment.minute || "FT"}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-bold">{moment.player ?? "Match event"}</div>
                              <div className="text-xs text-stone-600">
                                {moment.minute} {moment.type}
                                {moment.playerPosition ? ` - ${moment.playerPosition}` : ""}
                              </div>
                            </div>
                            <span className={cn("rounded-full px-2 py-1 text-xs font-bold", moment.isGoal ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-700")}>
                              {moment.isGoal ? "Goal" : moment.isCard ? "Card" : "Event"}
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-md border border-stone-200 bg-white p-4 text-sm text-stone-600">
                          Player events will appear here once ESPN publishes lineups, goals, cards, or substitutions.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-stone-200 bg-stone-50 p-4">
                    <div className="flex items-center gap-2 text-sm font-black">
                      <MapPin className="h-4 w-4" />
                      Stadium Venue
                    </div>
                    <div className="mt-4 rounded-md border border-stone-200 bg-white p-4">
                      <div className="text-xl font-black">{selectedMatch.venue.name}</div>
                      <div className="mt-2 text-sm text-stone-600">
                        {[selectedMatch.venue.city, selectedMatch.venue.region, selectedMatch.venue.country]
                          .filter(Boolean)
                          .join(", ") || "Location TBD"}
                      </div>
                    </div>
                    <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                      <div className="flex items-center gap-2 font-black">
                        <Sparkles className="h-4 w-4" />
                        Ask the AI agent
                      </div>
                      <p className="mt-2 leading-6">
                        Try: "Who scored in this match?", "Show Canada stats", or "Which venues are upcoming?"
                      </p>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-stone-500">
                  Last refreshed {scoreboard ? formatKickoff(scoreboard.fetchedAt) : "just now"} from ESPN.
                </div>
              </div>
            ) : (
              <div className="grid min-h-[300px] place-items-center rounded-lg border border-dashed border-stone-300 bg-stone-50 text-sm text-stone-600">
                Select a match to inspect teams, players, and venue data.
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
