# Sub2API Usage Dashboard

English | [简体中文](README.zh-CN.md)

A private usage dashboard for shared Sub2API / Pro accounts. It groups usage by API key owner and shows daily cost, recent usage trends, member-level usage, recent requests, account quota windows, and the overall account pool status.

![Sub2API usage dashboard screenshot](public/dashboard-screenshot.png)

## Features

- Account-pool overview with today, last 7 days, and last 30 days cost.
- Member usage table based on Sub2API API keys.
- Recent request log with model, token count, cost, and timestamp.
- 30-day trend chart for total and member usage.
- Account quota panels for 5-hour and 7-day Codex quota windows.
- Server-side data loading through Next.js App Router route handlers.
- Real PostgreSQL data by default, with optional Sub2API backend API fallback and demo-data fallback.

## Tech Stack

- Next.js App Router
- React 18
- TypeScript
- Tailwind CSS
- PostgreSQL through `pg`

## Requirements

- Node.js 18 or newer
- npm
- Access to a Sub2API PostgreSQL database, or Sub2API admin credentials for the API adapter

## Configuration

Copy the example environment file and adjust the values for your server:

```bash
cp .env.example .env.local
```

Common variables:

```bash
SUB2API_BASE_URL=https://sub2api.example.com
SUB2API_ADMIN_EMAIL=admin@sub2api.example
SUB2API_ADMIN_PASSWORD=change-me
SUB2API_USAGE_PATHS=/api/usage,/api/admin/usage,/api/dashboard/usage
DASHBOARD_CACHE_SECONDS=60

SUB2API_DB_NAME=sub2api
SUB2API_DB_HOST=/var/run/postgresql
SUB2API_DB_USER=root
DASHBOARD_DATA_SOURCE=postgres

API_KEY_MEMBERS=[{"id":"member-1","name":"Member One","apiKey":"sk-your-key","note":"shared account member","color":"#2563eb"}]
```

### Data Sources

By default, the dashboard reads real usage from local Sub2API PostgreSQL tables:

- `api_keys`
- `accounts`
- `usage_logs`

The default connection uses peer-auth local access with database name `sub2api`, host `/var/run/postgresql`, and user `root`. Set `DATABASE_URL` if your PostgreSQL connection needs a full connection string.

Set `DASHBOARD_DATA_SOURCE=sub2api-api` to skip PostgreSQL and use the Sub2API backend API adapter instead. In that mode, `SUB2API_BASE_URL`, `SUB2API_ADMIN_EMAIL`, `SUB2API_ADMIN_PASSWORD`, and `SUB2API_USAGE_PATHS` are used to log in and fetch usage data.

If neither PostgreSQL nor the Sub2API API adapter is available, the dashboard falls back to demo data and shows a warning message.

### Member Mapping

When PostgreSQL is used, member names come from `api_keys.name`; API key values are not shown in the member usage table.

When the Sub2API API adapter or demo data is used, configure `API_KEY_MEMBERS` as a JSON array. Each item needs `name` and `apiKey`; `id`, `note`, and `color` are optional.

Do not expose admin credentials to the browser, and do not commit real `.env.local` values.

## Development

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:3000`.

On a small server, especially one with around 2 GB RAM, use the low-memory command:

```bash
npm run dev:low
```

## Verification

```bash
npm run lint
npm run typecheck
npm run build:low
```

The low-memory scripts set `NODE_OPTIONS=--max-old-space-size=512` and disable Next telemetry. A 1 GB swap file is recommended for dependency installation and production builds on memory-constrained servers.

## Data Flow

1. The page and API routes call `getDashboardData` in `src/lib/usage/dashboard.ts`.
2. The PostgreSQL adapter in `src/lib/usage/postgres.ts` reads Sub2API `api_keys`, `accounts`, and `usage_logs` tables.
3. If PostgreSQL is unavailable, the Sub2API API adapter in `src/lib/sub2api/client.ts` can be used as a fallback.
4. Raw usage data is normalized into dashboard summary, member rows, 30-day time series, and recent events.
5. The dashboard page and `/api/dashboard/*` routes consume the normalized payload.

## API Routes

- `GET /api/dashboard` returns the full dashboard payload.
- `GET /api/dashboard/summary` returns account-level totals and quota data.
- `GET /api/dashboard/members` returns member-level totals.
- `GET /api/dashboard/timeseries` returns the last 30 days of usage.
- `GET /api/dashboard/events` returns recent usage events.

## Deployment

For a small private server, run the app behind Nginx with PM2, systemd, or another process manager:

```bash
npm run build:low
npm run start
```

Set production environment variables in the process manager instead of storing real credentials in the repository.

If the server freezes during dependency installation or production builds, check swap first:

```bash
swapon --show
free -h
```
