import { NextResponse } from "next/server";

import {
  ESPN_WORLD_CUP_SCOREBOARD_URL,
  normalizeScoreboards,
} from "@/lib/world-cup";

function toEspnDate(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

function upcomingDates(days = 10) {
  const today = new Date();

  return Array.from({ length: days }, (_, offset) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() + offset - 1);
    return toEspnDate(date);
  });
}

async function fetchScoreboard(url: string) {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    throw new Error(`ESPN responded with ${response.status}`);
  }

  return response.json();
}

export async function GET() {
  try {
    const datedUrls = upcomingDates().map(
      (date) => `${ESPN_WORLD_CUP_SCOREBOARD_URL}?dates=${date}`,
    );
    const scoreboards = await Promise.all([
      fetchScoreboard(ESPN_WORLD_CUP_SCOREBOARD_URL),
      ...datedUrls.map(fetchScoreboard),
    ]);

    return NextResponse.json(
      normalizeScoreboards(scoreboards, new Date().toISOString()),
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to fetch FIFA World Cup data.",
      },
      { status: 502 },
    );
  }
}
