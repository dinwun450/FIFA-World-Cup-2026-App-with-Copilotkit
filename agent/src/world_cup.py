from datetime import datetime, timedelta, timezone
import json
import os
import re
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

from langchain.tools import tool


ESPN_WORLD_CUP_SCOREBOARD_URL = (
    "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard"
)

APP_TIMEZONE = os.getenv("APP_TIMEZONE", "America/Los_Angeles")


def _local_timezone():
    try:
        return ZoneInfo(APP_TIMEZONE)
    except Exception:
        fallback_offsets = {
            "America/New_York": -4,
            "America/Chicago": -5,
            "America/Denver": -6,
            "America/Los_Angeles": -7,
        }
        return timezone(
            timedelta(hours=fallback_offsets.get(APP_TIMEZONE, -7)),
            name=APP_TIMEZONE,
        )


def _fetch_json(url: str):
    request = Request(url, headers={"Accept": "application/json", "User-Agent": "fifa-app"})
    with urlopen(request, timeout=12) as response:
        return json.loads(response.read().decode("utf-8"))


def _date_param(offset: int):
    target = datetime.now(timezone.utc) + timedelta(days=offset)
    return target.strftime("%Y%m%d")


def _fetch_scoreboards():
    urls = [ESPN_WORLD_CUP_SCOREBOARD_URL]
    urls.extend(
        f"{ESPN_WORLD_CUP_SCOREBOARD_URL}?{urlencode({'dates': _date_param(offset)})}"
        for offset in range(-1, 10)
    )

    scoreboards = []
    for url in urls:
        try:
            scoreboards.append(_fetch_json(url))
        except Exception as exc:
            scoreboards.append({"events": [], "error": str(exc), "source": url})
    return scoreboards


def _stat(competitor, name: str):
    for stat in competitor.get("statistics", []) or []:
        if stat.get("name") == name:
            return stat.get("displayValue")
    return None


def _normalize_event(event):
    competition = (event.get("competitions") or [{}])[0]
    status = ((competition.get("status") or {}).get("type") or {})
    venue = competition.get("venue") or {}
    address = venue.get("address") or {}

    teams = []
    for competitor in competition.get("competitors", []) or []:
        team = competitor.get("team") or {}
        teams.append(
            {
                "id": team.get("id") or competitor.get("id"),
                "name": team.get("displayName") or team.get("shortDisplayName") or "TBD",
                "abbreviation": team.get("abbreviation") or "TBD",
                "logo": team.get("logo"),
                "primaryColor": f"#{team.get('color')}" if team.get("color") else None,
                "alternateColor": f"#{team.get('alternateColor')}"
                if team.get("alternateColor")
                else None,
                "homeAway": competitor.get("homeAway"),
                "score": competitor.get("score", "0"),
                "winner": competitor.get("winner"),
                "stats": {
                    "possessionPct": _stat(competitor, "possessionPct"),
                    "totalShots": _stat(competitor, "totalShots"),
                    "shotsOnTarget": _stat(competitor, "shotsOnTarget"),
                    "corners": _stat(competitor, "wonCorners"),
                    "fouls": _stat(competitor, "foulsCommitted"),
                },
            }
        )

    moments = []
    for detail in competition.get("details", []) or []:
        athlete = (detail.get("athletesInvolved") or [{}])[0]
        moments.append(
            {
                "minute": (detail.get("clock") or {}).get("displayValue"),
                "type": (detail.get("type") or {}).get("text"),
                "teamId": (detail.get("team") or {}).get("id")
                or (athlete.get("team") or {}).get("id"),
                "player": athlete.get("displayName")
                or athlete.get("fullName")
                or athlete.get("shortName"),
                "position": athlete.get("position"),
                "jersey": athlete.get("jersey"),
                "isGoal": bool(detail.get("scoringPlay")),
                "isCard": bool(detail.get("yellowCard") or detail.get("redCard")),
            }
        )

    broadcasts = []
    for broadcast in competition.get("broadcasts", []) or []:
        broadcasts.extend(broadcast.get("names", []) or [])

    date = competition.get("date") or competition.get("startDate") or event.get("date")
    local_start = _to_local_datetime(date)

    return {
        "id": event.get("id") or competition.get("id"),
        "name": event.get("name"),
        "shortName": event.get("shortName"),
        "date": date,
        "localDate": local_start.strftime("%Y-%m-%d") if local_start else None,
        "localTime": _format_local_time(local_start) if local_start else None,
        "timezone": APP_TIMEZONE,
        "status": {
            "state": status.get("state", "pre"),
            "text": status.get("shortDetail")
            or status.get("detail")
            or status.get("description")
            or "Scheduled",
            "displayClock": (competition.get("status") or {}).get("displayClock"),
        },
        "note": competition.get("altGameNote"),
        "venue": {
            "id": venue.get("id"),
            "name": venue.get("fullName") or "Venue TBD",
            "city": address.get("city"),
            "region": address.get("state"),
            "country": address.get("country"),
        },
        "broadcasts": sorted(set(filter(None, broadcasts))),
        "teams": teams,
        "moments": moments,
    }


def _all_matches():
    matches_by_id = {}
    league_name = "FIFA World Cup"
    season_name = "FIFA World Cup"

    for scoreboard in _fetch_scoreboards():
        if scoreboard.get("leagues"):
            league = scoreboard["leagues"][0]
            league_name = league.get("name", league_name)
            season_name = (league.get("season") or {}).get("displayName", season_name)

        for event in scoreboard.get("events", []) or []:
            match = _normalize_event(event)
            if match.get("id"):
                matches_by_id[match["id"]] = match

    return {
        "leagueName": league_name,
        "seasonName": season_name,
        "fetchedAt": datetime.now(timezone.utc).isoformat(),
        "matches": sorted(matches_by_id.values(), key=lambda match: match.get("date") or ""),
    }


def _to_local_datetime(value):
    if not value:
        return None
    try:
        normalized = value.replace("Z", "+00:00")
        return datetime.fromisoformat(normalized).astimezone(_local_timezone())
    except Exception:
        return None


def _format_local_time(value):
    hour = value.hour % 12 or 12
    return f"{hour}:{value.minute:02d} {value.strftime('%p')}"


def _query_date_filter(query: str):
    normalized = query.lower()
    now = datetime.now(_local_timezone())

    if re.search(r"\b(today|tonight)\b", normalized):
        return now.date()
    if re.search(r"\btomorrow\b", normalized):
        return (now + timedelta(days=1)).date()
    if re.search(r"\byesterday\b", normalized):
        return (now - timedelta(days=1)).date()
    return None


def _query_wants_upcoming(query: str):
    return bool(
        re.search(r"\b(upcoming|scheduled|schedule|fixture|fixtures|next|later|tonight)\b", query.lower())
    )


def _query_wants_live(query: str):
    return bool(re.search(r"\b(live|current|right now|in[- ]?progress|now)\b", query.lower()))


def _query_wants_completed(query: str):
    return bool(
        re.search(r"\b(completed|complete|final|finished|ended|past|previous|results?)\b", query.lower())
    )


def _strip_temporal_words(query: str):
    return re.sub(
        r"\b(today|tonight|tomorrow|yesterday|upcoming|scheduled|schedule|fixtures?|next|later|live|current|right now|in[- ]?progress|now|completed|complete|final|finished|ended|past|previous|stats?|statistics|score(?:s)?|result(?:s)?|match(?:es)?|games?|fifa|world|cup|soccer|a2ui|dashboard|comparison|compare|summary|overview|teams?|players?|venues?|stadiums?|logos?|colou?rs?|with|and|show|display|give|get|list|tell|me|an?|of|the|please)\b",
        " ",
        query,
        flags=re.IGNORECASE,
    ).strip()


@tool
def get_world_cup_data(query: str = ""):
    """
    Fetch FIFA World Cup scoreboard data from ESPN and return matches, live scores,
    upcoming fixtures, teams, player events, and stadium venue details.
    """
    data = _all_matches()
    all_loaded_matches = data["matches"]
    query_date = _query_date_filter(query)
    wants_upcoming = _query_wants_upcoming(query)
    wants_live = _query_wants_live(query)
    wants_completed = _query_wants_completed(query)
    normalized_query = _strip_temporal_words(query).lower()

    if query_date:
        filtered_by_date = []
        for match in data["matches"]:
            local_start = _to_local_datetime(match.get("date"))
            if not local_start or local_start.date() != query_date:
                continue
            if wants_upcoming and match.get("status", {}).get("state") == "post":
                continue
            if wants_live and match.get("status", {}).get("state") != "in":
                continue
            if wants_completed and match.get("status", {}).get("state") != "post":
                continue
            filtered_by_date.append(match)
        data["matches"] = filtered_by_date
    elif wants_live:
        data["matches"] = [
            match
            for match in data["matches"]
            if match.get("status", {}).get("state") == "in"
        ]
    elif wants_completed:
        data["matches"] = [
            match
            for match in data["matches"]
            if match.get("status", {}).get("state") == "post"
        ]
    elif wants_upcoming:
        data["matches"] = [
            match
            for match in data["matches"]
            if match.get("status", {}).get("state") == "pre"
        ]

    if normalized_query:
        filtered = []
        for match in data["matches"]:
            searchable_values = [
                match.get("name", ""),
                match.get("shortName", ""),
                (match.get("venue") or {}).get("name", ""),
                (match.get("venue") or {}).get("city", ""),
                (match.get("venue") or {}).get("country", ""),
            ]
            searchable_values.extend(team.get("name", "") for team in match.get("teams", []))
            searchable_values.extend(team.get("abbreviation", "") for team in match.get("teams", []))
            searchable_values.extend(moment.get("player", "") or "" for moment in match.get("moments", []))

            if any(normalized_query in value.lower() for value in searchable_values if value):
                filtered.append(match)
        data["matches"] = filtered

    data["summary"] = {
        "totalMatches": len(data["matches"]),
        "liveMatches": len(
            [match for match in data["matches"] if match.get("status", {}).get("state") == "in"]
        ),
        "upcomingMatches": len(
            [match for match in data["matches"] if match.get("status", {}).get("state") == "pre"]
        ),
        "completedMatches": len(
            [match for match in data["matches"] if match.get("status", {}).get("state") == "post"]
        ),
        "allLoadedMatches": len(all_loaded_matches),
        "allLoadedLiveMatches": len(
            [match for match in all_loaded_matches if match.get("status", {}).get("state") == "in"]
        ),
        "allLoadedUpcomingMatches": len(
            [match for match in all_loaded_matches if match.get("status", {}).get("state") == "pre"]
        ),
    }
    return data
