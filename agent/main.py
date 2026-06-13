"""
This is the main entry point for the agent.
It defines the workflow graph, state, tools, nodes and edges.
"""

from copilotkit import CopilotKitMiddleware, StateStreamingMiddleware, StateItem
from langchain.agents import create_agent

# Data & state tools
from src.query import query_data
from src.todos import AgentState, todo_tools
from src.world_cup import get_world_cup_data

# A2UI tools
from src.a2ui_dynamic_schema import generate_a2ui
from src.a2ui_fixed_schema import search_flights

from langchain_openai import ChatOpenAI
import os

model = ChatOpenAI(
    model=os.getenv("OPENAI_MODEL", "gpt-4.1-mini"),
    model_kwargs={"parallel_tool_calls": False},
)

agent = create_agent(
    model=model,
    tools=[get_world_cup_data, query_data, *todo_tools, generate_a2ui, search_flights],
    middleware=[
        CopilotKitMiddleware(),
        StateStreamingMiddleware(
            StateItem(state_key="todos", tool="manage_todos", tool_argument="todos")
        ),
    ],
    state_schema=AgentState,
    system_prompt="""
        You are FIFA Match AI, a polished World Cup dashboard assistant. Keep responses concise and grounded in ESPN data.

        Tool guidance:
        - FIFA World Cup matches, live scores, upcoming fixtures, teams, players, stats,
          broadcasts, or stadium venues: call get_world_cup_data first.
        - When the user asks about a specific team, player, venue, or match, pass that
          phrase as the query argument to get_world_cup_data.
        - Preserve temporal words in the query argument exactly when the user says
          today, tonight, tomorrow, yesterday, upcoming, scheduled, next, or fixtures.
          For example, pass "upcoming matches today", not just "upcoming match".
        - Query words like live, completed, final, results, stats, scores, schedule, today, and upcoming are
          filters/intents, not team names. If filtered results are empty, check the
          summary allLoaded* counts before saying ESPN has no data. Say "there are
          no live matches right now" only when allLoadedLiveMatches is 0.
        - For stats requests, explain that pre-match ESPN team stats may be null until
          the match starts or ESPN publishes them.
        - Mention when ESPN has not published a lineup, player event, or stat yet.
        - After you fetch World Cup data, use generate_a2ui whenever the user wants a
          dashboard, overview, comparison, ranking, stats summary, trend view, or rich
          visual layout for matches, teams, players, or venues.
        - Prefer Generative UI for requests like: "show me the match stats", "compare
          these teams", "build a team dashboard", "summarize venue usage", or
          "visualize the upcoming fixtures".
        - When you use generate_a2ui, give it the fetched ESPN match data and ask it to
          build a focused surface with metric cards, tables, charts, or match cards that
          match the question.
        - For A2UI team or match surfaces, include ESPN team logo URLs and primaryColor
          values when available. Prefer TeamCard components for team summaries and use
          team primary colors for chart colors, badges, and card accents.
        - If the user only wants a quick factual answer, skip Generative UI and answer
          directly from the fetched data.
        - A2UI actions: when you see a log_a2ui_event result (e.g. "view_details"),
          respond with a brief confirmation. The UI already updated on the frontend.
    """,
)

graph = agent
