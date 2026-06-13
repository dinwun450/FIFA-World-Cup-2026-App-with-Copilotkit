# FIFA World Cup Dashboard

This app is a FIFA World Cup match dashboard built with [Next.js](https://nextjs.org), [CopilotKit](https://copilotkit.ai), and [LangGraph](https://www.langchain.com/langgraph). It shows upcoming matches, live matches, completed results, team details, player events, venue information, and AI-generated match views powered by ESPN scoreboard data.

The main data source is:

```text
https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard
```

## Prerequisites

- Node.js 18+
- Python 3.12+
- [uv](https://docs.astral.sh/uv/) (Python package manager)
- Any of the following package managers:
  - npm (default)
  - [pnpm](https://pnpm.io/installation)
  - [yarn](https://classic.yarnpkg.com/lang/en/docs/install/)
  - [bun](https://bun.sh/)
- OpenAI API key for the LangGraph agent

## Getting Started

1. Install dependencies using your preferred package manager:

```bash
# Using npm (default)
npm install

# Using pnpm
pnpm install

# Using yarn
yarn install

# Using bun
bun install
```

This also installs the Python agent dependencies with `uv sync`.

2. Set up your environment variables:

```bash
cp .env.example .env
```

Then edit `.env` and add your OpenAI API key:

```bash
OPENAI_API_KEY=your-openai-api-key-here
```

Optional CopilotKit Threads settings can also be configured in `.env`. Threads require a CopilotKit Intelligence license and the local Intelligence services.

3. Start the development server:

```bash
# Using npm (default)
npm run dev

# Using pnpm
pnpm dev

# Using yarn
yarn dev

# Using bun
bun run dev
```

This starts both the Next.js UI and the LangGraph agent. By default:

- UI: `http://localhost:3000`
- LangGraph agent: `http://localhost:8123`

## Using the FIFA App

The app has two main views controlled by the Chat/App toggle:

- **App** - shows the FIFA World Cup dashboard only.
- **Chat** - shows the AI chat only.

In the App view, the dashboard displays:

- A countdown to the next upcoming match
- Upcoming fixtures
- Live matches
- Completed match results
- Match detail cards
- Team logos, scores, colors, and records when ESPN provides them
- Venue, broadcast, player event, and team stat sections

In the Chat view, ask the agent questions such as:

```text
Show upcoming matches today.
Show completed matches.
Are there any live matches right now?
Show the match stats.
Compare the teams in the next match.
Show a dashboard with team logos and colors.
What stadium is the next match in?
```

For rich visual responses, the agent can render A2UI cards, tables, metrics, and TeamCard components directly in the chat.

## Available Scripts

The following scripts can also be run using your preferred package manager:

- `dev` - Starts both UI and agent servers in development mode
- `dev:debug` - Starts development servers with debug logging enabled
- `dev:ui` - Starts only the Next.js UI server
- `dev:agent` - Starts only the LangGraph agent server
- `dev:infra` - Starts local CopilotKit Intelligence services when configured
- `build` - Builds the Next.js application for production
- `start` - Starts the production server
- `install:agent` - Installs Python dependencies for the agent

## Project Structure

```text
fifa-app/
|-- src/                                  # Next.js frontend source
|   |-- app/
|   |   |-- page.tsx                      # Main page with Chat/App layout
|   |   |-- layout.tsx                    # CopilotKit and A2UI registration
|   |   |-- api/copilotkit/               # CopilotKit runtime API route
|   |   `-- api/world-cup/                # ESPN scoreboard proxy route
|   |-- components/
|   |   |-- world-cup-dashboard.tsx       # FIFA dashboard UI
|   |   |-- example-layout/               # Chat/App toggle layout
|   |   `-- threads-drawer/               # Optional Threads drawer
|   |-- app/declarative-generative-ui/    # A2UI catalog definitions/renderers
|   `-- lib/
|       |-- world-cup.ts                  # ESPN data normalizer for frontend
|       `-- bind-fetch.ts                 # Fetch binding helper
|-- agent/                                # LangGraph Python agent
|   |-- main.py                           # Agent entry point and prompt
|   |-- langgraph.json                    # LangGraph graph config
|   `-- src/
|       |-- world_cup.py                  # ESPN World Cup data tool
|       |-- a2ui_dynamic_schema.py        # Dynamic A2UI tool
|       |-- a2ui_fixed_schema.py          # Example fixed-schema A2UI tool
|       |-- query.py                      # Example query tool
|       `-- todos.py                      # Example state tools
|-- scripts/
|   |-- dev.mjs                           # Starts UI and agent on Windows/macOS/Linux
|   |-- run-agent.mjs                     # Starts LangGraph from agent/
|   `-- copilotkit-dev-infra.mjs          # Optional Threads/Intelligence infra
|-- docker-compose.yml                    # Optional local infra
|-- docker-compose.test.yml               # Optional test infra
|-- public/                               # Static assets
|-- next.config.ts
|-- tsconfig.json
`-- package.json
```

## How the FIFA App Works

The dashboard and chat agent both use ESPN as the source of truth, but they fetch data through different paths.

### Frontend dashboard flow

1. `WorldCupDashboard` calls the local route at `src/app/api/world-cup/route.ts`.
2. The route fetches ESPN scoreboard data for the current scoreboard plus nearby date windows.
3. `src/lib/world-cup.ts` normalizes ESPN events into a cleaner match model.
4. The dashboard renders the next kickoff countdown, match lists, live status, team cards, venues, player events, and stats.

### Agent flow

1. The user asks a FIFA-related question in Chat.
2. `agent/main.py` routes match, team, player, venue, score, schedule, live, completed, and stats questions to `get_world_cup_data`.
3. `agent/src/world_cup.py` fetches ESPN data and filters it by intent:
   - upcoming
   - live
   - completed
   - today
   - tomorrow
   - yesterday
   - team, venue, player, or match text
4. The agent answers from ESPN data and explains when ESPN has not published stats, lineups, or player events yet.
5. For dashboard-style answers, the agent calls `generate_a2ui` to render rich UI in the chat.

## A2UI - Agent-to-User Interface

This app includes [A2UI](https://a2ui.org/specification/) support, allowing the agent to generate rich, interactive UI surfaces declaratively. Instead of returning only plain text, the agent can send a JSON description of the UI it wants to render, and the frontend turns it into real React components.

### How it works

A2UI uses three concepts:

1. **Catalog** - a set of component definitions paired with React renderers. Registered once in `layout.tsx` via `<CopilotKit a2ui={{ catalog: demonstrationCatalog }}>`.
2. **Surface** - a rendered UI instance. The agent creates a surface, sets its components, and binds data to it.
3. **Operations** - the agent returns `a2ui.render(operations=[...])` from a tool, which the middleware streams to the frontend.

### Two patterns

| Pattern            | Description                                                                  | Agent tool       | Frontend                      |
| ------------------ | ---------------------------------------------------------------------------- | ---------------- | ----------------------------- |
| **Fixed schema**   | Pre-defined component layout. Only the data changes per invocation.          | `search_flights` | Example fixed-schema renderer |
| **Dynamic schema** | A secondary LLM generates both components and data based on the conversation. | `generate_a2ui`  | Components decided at runtime |

The FIFA chat experience mostly uses the dynamic schema path. For match and team surfaces, the model is instructed to use real ESPN team names, logos, scores, and primary colors in TeamCard components.

### Key files

| Purpose                              | Path                                               |
| ------------------------------------ | -------------------------------------------------- |
| Catalog definitions (Zod schemas)    | `src/app/declarative-generative-ui/definitions.ts` |
| Catalog renderers (React components) | `src/app/declarative-generative-ui/renderers.tsx`  |
| Catalog registration                 | `src/app/layout.tsx`                               |
| Dynamic-schema agent tool            | `agent/src/a2ui_dynamic_schema.py`                 |
| FIFA data agent tool                 | `agent/src/world_cup.py`                           |
| Frontend dashboard                   | `src/components/world-cup-dashboard.tsx`           |
| ESPN proxy route                     | `src/app/api/world-cup/route.ts`                   |

### Adding a custom component

1. **Define** the component schema in `definitions.ts`:

   ```typescript
   MyWidget: {
     description: "A brief description for the agent.",
     props: z.object({ title: z.string(), value: z.number() }),
   },
   ```

2. **Render** it in `renderers.tsx`:

   ```typescript
   MyWidget: ({ props }) => (
     <div>{props.title}: {props.value}</div>
   ),
   ```

   Renderers are type-checked against the definitions, so TypeScript will error if props do not match.

3. **Use it** from the agent. The component is automatically available to dynamic A2UI generation.

### Adding a new fixed-schema tool

1. Create a JSON schema file in `agent/src/a2ui/schemas/` describing the component tree.
2. Create a Python tool that loads the schema with `a2ui.load_schema()` and returns `a2ui.render(operations=[...])` with your data.

## Documentation

- [ESPN FIFA World Cup Scoreboard API](https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard)
- [LangGraph Documentation](https://langchain-ai.github.io/langgraph/) - Learn more about LangGraph and its features
- [CopilotKit Documentation](https://docs.copilotkit.ai) - Explore CopilotKit capabilities
- [A2UI Specification](https://a2ui.org/specification/) - Learn how declarative agent UI surfaces work

## Contributing

Feel free to submit issues and enhancement requests. This app is designed to be easy to extend with new FIFA views, ESPN data fields, A2UI components, and agent tools.

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Troubleshooting

### Agent Connection Issues

If you see "Unable to connect to LangGraph server" or "I'm having trouble connecting to my tools", make sure:

1. The LangGraph agent is running on port `8123`
2. `AGENT_URL=http://localhost:8123` is set in `.env`
3. Your OpenAI API key is set correctly
4. Both the UI and agent servers started successfully

### Windows `cmd.exe ENOENT`

Use the current script:

```bash
npm run dev
```

The app uses `scripts/dev.mjs` and `scripts/run-agent.mjs` to avoid Windows shell spawning issues.

### Python Dependencies

If you encounter Python import errors:

```bash
npm run install:agent
```

You can also start only the agent with:

```bash
npm run dev:agent
```

### No Upcoming, Live, or Completed Matches

The app depends on ESPN publishing data for the FIFA World Cup scoreboard endpoint. If the chat says no matches are available:

1. Check the App dashboard to see whether ESPN returned matches.
2. Ask a more specific query, such as `completed matches`, `upcoming matches today`, or `live matches right now`.
3. Remember that ESPN may not publish team stats, player events, or lineups until close to kickoff or after a match begins.

### A2UI Shows Skeletons or Placeholder Team Cards

If A2UI shows a skeleton, unresolved team data, or generic cards:

1. Restart `npm run dev` so the latest agent prompt and catalog are loaded.
2. Ask the agent to fetch FIFA data first, for example: `Show completed matches with team logos and colors`.
3. Check the terminal running `npm run dev` for the original agent error above any `STEP_FINISHED` message.

### Threads Drawer

Threads are optional. They require CopilotKit Intelligence configuration. Without a valid license and local Intelligence services, the app can still run with normal chat and dashboard behavior.
