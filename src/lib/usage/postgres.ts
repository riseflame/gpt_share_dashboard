import { Pool } from "pg";
import type { AccountQuota, DashboardData, MemberRateLimit, MemberUsage, UsageEvent, UsageTimeseriesPoint } from "./types";

const palette = ["#2563eb", "#059669", "#dc2626", "#7c3aed", "#ca8a04", "#0891b2", "#be123c", "#4f46e5"];

let pool: Pool | null = null;

type ApiKeyRow = {
  id: string;
  name: string | null;
  status: string | null;
  last_used_at: Date | string | null;
  rate_limit_5h: string | number | null;
  rate_limit_1d: string | number | null;
  rate_limit_7d: string | number | null;
  usage_5h: string | number | null;
  usage_1d: string | number | null;
  usage_7d: string | number | null;
  window_5h_start: Date | string | null;
  window_1d_start: Date | string | null;
  window_7d_start: Date | string | null;
};

type AccountQuotaRow = {
  id: string;
  name: string | null;
  status: string | null;
  plan: string | null;
  codex_5h_used_percent: string | number | null;
  codex_7d_used_percent: string | number | null;
  codex_5h_reset_at: string | null;
  codex_7d_reset_at: string | null;
  codex_usage_updated_at: string | null;
};

type DailyUsageRow = {
  day: Date | string;
  api_key_id: string | null;
  requests: string | number;
  tokens: string | number | null;
  cost: string | number | null;
};

type EventRow = {
  id: string;
  api_key_id: string | null;
  model: string | null;
  tokens: string | number | null;
  total_cost: string | number | null;
  created_at: Date | string;
};

export async function fetchPostgresDashboardData(): Promise<DashboardData | null> {
  if (process.env.DASHBOARD_DATA_SOURCE === "sub2api-api") {
    return null;
  }

  const client = getPool();
  const [apiKeysResult, accountsResult, dailyResult, eventsResult] = await Promise.all([
    client.query<ApiKeyRow>(`
      select
        id::text,
        name,
        status,
        last_used_at,
        rate_limit_5h,
        rate_limit_1d,
        rate_limit_7d,
        usage_5h,
        usage_1d,
        usage_7d,
        window_5h_start,
        window_1d_start,
        window_7d_start
      from api_keys
      where deleted_at is null
      order by id
    `),
    client.query<AccountQuotaRow>(`
      select
        id::text,
        name,
        status,
        coalesce(
          nullif(extra->>'account_plan', ''),
          nullif(extra->>'plan', ''),
          nullif(extra->>'tier', ''),
          nullif(extra->>'account_type', ''),
          nullif(extra->>'subscription_type', '')
        ) as plan,
        nullif(extra->>'codex_5h_used_percent', '') as codex_5h_used_percent,
        nullif(extra->>'codex_7d_used_percent', '') as codex_7d_used_percent,
        nullif(extra->>'codex_5h_reset_at', '') as codex_5h_reset_at,
        nullif(extra->>'codex_7d_reset_at', '') as codex_7d_reset_at,
        nullif(extra->>'codex_usage_updated_at', '') as codex_usage_updated_at
      from accounts
      where deleted_at is null
      order by id
    `),
    client.query<DailyUsageRow>(`
      select
        date(created_at) as day,
        api_key_id::text,
        count(*) as requests,
        sum(
          coalesce(input_tokens, 0) +
          coalesce(output_tokens, 0) +
          coalesce(cache_creation_tokens, 0) +
          coalesce(cache_read_tokens, 0) +
          coalesce(image_output_tokens, 0)
        ) as tokens,
        sum(coalesce(total_cost, 0)) as cost
      from usage_logs
      where created_at >= current_date - interval '29 days'
      group by 1, 2
      order by 1 asc, 2 asc
    `),
    client.query<EventRow>(`
      select
        id::text,
        api_key_id::text,
        model,
        coalesce(input_tokens, 0) +
          coalesce(output_tokens, 0) +
          coalesce(cache_creation_tokens, 0) +
          coalesce(cache_read_tokens, 0) +
          coalesce(image_output_tokens, 0) as tokens,
        total_cost,
        created_at
      from usage_logs
      order by created_at desc
      limit 100
    `),
  ]);

  const now = new Date();
  const todayKey = toDateKey(now);
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const start30Days = startOfDay(now);
  start30Days.setDate(start30Days.getDate() - 29);
  const timeseriesMap = new Map<string, UsageTimeseriesPoint>();

  for (let offset = 0; offset < 30; offset += 1) {
    const date = new Date(start30Days);
    date.setDate(start30Days.getDate() + offset);
    const key = toDateKey(date);
    timeseriesMap.set(key, { date: key, total: 0, totalCost: 0, members: {}, memberCosts: {} });
  }

  const requestCountByMember = new Map<string, number>();
  const costTodayByMember = new Map<string, number>();
  const costLast30DaysByMember = new Map<string, number>();

  for (const row of dailyResult.rows) {
    const dateKey = toDateKey(row.day);
    const point = timeseriesMap.get(dateKey);

    if (!point) {
      continue;
    }

    const memberId = row.api_key_id ?? "unknown";
    const tokens = toNumber(row.tokens);
    const cost = toNumber(row.cost);
    point.total += tokens;
    point.totalCost += cost;
    point.members[memberId] = (point.members[memberId] ?? 0) + tokens;
    point.memberCosts[memberId] = (point.memberCosts[memberId] ?? 0) + cost;
    requestCountByMember.set(memberId, (requestCountByMember.get(memberId) ?? 0) + toNumber(row.requests));
    costLast30DaysByMember.set(memberId, (costLast30DaysByMember.get(memberId) ?? 0) + cost);

    if (dateKey === todayKey) {
      costTodayByMember.set(memberId, (costTodayByMember.get(memberId) ?? 0) + cost);
    }
  }

  const timeseries = Array.from(timeseriesMap.values());
  const usedToday = timeseries.find((point) => point.date === todayKey)?.total ?? 0;
  const usedThisMonth = timeseries.filter((point) => point.date.startsWith(monthKey)).reduce((sum, point) => sum + point.total, 0);
  const usedLast30Days = timeseries.reduce((sum, point) => sum + point.total, 0);
  const costToday = timeseries.find((point) => point.date === todayKey)?.totalCost ?? 0;
  const costThisMonth = timeseries.filter((point) => point.date.startsWith(monthKey)).reduce((sum, point) => sum + point.totalCost, 0);
  const costLast7Days = timeseries.slice(-7).reduce((sum, point) => sum + point.totalCost, 0);
  const costLast30Days = timeseries.reduce((sum, point) => sum + point.totalCost, 0);
  const requestCount = Array.from(requestCountByMember.values()).reduce((sum, count) => sum + count, 0);
  const activeAccountRows = accountsResult.rows.filter((row) => row.status === "active");
  const accountQuotaWindows = buildAccountQuotaWindows(activeAccountRows);
  const accountQuotas = buildAccountQuotas(accountsResult.rows);
  const limitingWindow = accountQuotaWindows
    .filter((window) => window.total !== null && window.remaining !== null)
    .sort((left, right) => left.remaining! / left.total! - right.remaining! / right.total!)[0];
  const totalQuota = limitingWindow?.total ?? null;
  const remainingQuota = limitingWindow?.remaining ?? null;

  const members: MemberUsage[] = apiKeysResult.rows.map((row, index) => {
    const memberId = row.id;
    const usedLast30DaysByMember = timeseries.reduce((sum, point) => sum + (point.members[memberId] ?? 0), 0);
    const usedThisMonthByMember = timeseries
      .filter((point) => point.date.startsWith(monthKey))
      .reduce((sum, point) => sum + (point.members[memberId] ?? 0), 0);

    return {
      id: memberId,
      name: row.name || `API Key ${memberId}`,
      apiKey: "",
      maskedKey: "",
      note: undefined,
      color: palette[index % palette.length],
      rateLimits: [
        buildMemberRateLimit("5h", "5h", row.rate_limit_5h, row.usage_5h, row.window_5h_start),
        buildMemberRateLimit("1d", "1d", row.rate_limit_1d, row.usage_1d, row.window_1d_start),
        buildMemberRateLimit("7d", "7d", row.rate_limit_7d, row.usage_7d, row.window_7d_start),
      ],
      usedToday: timeseries.find((point) => point.date === todayKey)?.members[memberId] ?? 0,
      usedThisMonth: usedThisMonthByMember,
      usedLast30Days: usedLast30DaysByMember,
      costToday: costTodayByMember.get(memberId) ?? 0,
      costLast30Days: costLast30DaysByMember.get(memberId) ?? 0,
      requestCount: requestCountByMember.get(memberId) ?? 0,
      lastUsedAt: row.last_used_at ? new Date(row.last_used_at).toISOString() : null,
      shareOfTotal: usedLast30Days > 0 ? usedLast30DaysByMember / usedLast30Days : 0,
    };
  });

  const memberNameById = new Map(members.map((member) => [member.id, member.name]));
  const events: UsageEvent[] = eventsResult.rows.map((row) => {
    const memberId = row.api_key_id ?? "unknown";

    return {
      id: row.id,
      memberId,
      memberName: memberNameById.get(memberId) ?? "未归属",
      maskedKey: "",
      model: row.model ?? "unknown",
      tokens: toNumber(row.tokens),
      cost: toNumber(row.total_cost),
      status: "success",
      createdAt: new Date(row.created_at).toISOString(),
    };
  });

  return {
    summary: {
      totalQuota,
      remainingQuota,
      accountQuotaWindows,
      accountQuotas,
      usedToday,
      usedThisMonth,
      usedLast30Days,
      costToday,
      costThisMonth,
      costLast7Days,
      costLast30Days,
      memberCount: members.length,
      accountCount: accountsResult.rows.length,
      requestCount,
      updatedAt: now.toISOString(),
      source: "postgres",
      status: "live",
    },
    members: members.sort((left, right) => right.usedLast30Days - left.usedLast30Days),
    timeseries,
    events,
  };
}

export async function fetchPostgresDashboardFingerprint(): Promise<string | null> {
  if (process.env.DASHBOARD_DATA_SOURCE === "sub2api-api") {
    return null;
  }

  const client = getPool();
  const result = await client.query<{ account_count: string | number; api_key_count: string | number }>(`
    select
      (select count(*) from accounts where deleted_at is null) as account_count,
      (select count(*) from api_keys where deleted_at is null) as api_key_count
  `);
  const row = result.rows[0];

  if (!row) {
    return null;
  }

  return `${row.account_count}:${row.api_key_count}`;
}

function buildMemberRateLimit(
  id: "5h" | "1d" | "7d",
  label: string,
  limit: string | number | null,
  used: string | number | null,
  windowStart: Date | string | null,
): MemberRateLimit {
  return {
    id,
    label,
    limit: toNumberOrNull(limit),
    used: toNumberOrNull(used),
    resetAt: getMemberRateLimitResetAt(id, windowStart),
  };
}

function getMemberRateLimitResetAt(id: "5h" | "1d" | "7d", windowStart: Date | string | null): string | null {
  if (!windowStart) {
    return null;
  }

  const startTime = new Date(windowStart).getTime();

  if (!Number.isFinite(startTime)) {
    return null;
  }

  const durationMs = id === "5h" ? 5 * 60 * 60 * 1000 : id === "1d" ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  const resetTime = startTime + durationMs;
  const now = Date.now();

  if (resetTime > now) {
    return new Date(resetTime).toISOString();
  }

  const elapsedWindows = Math.floor((now - resetTime) / durationMs) + 1;
  return new Date(resetTime + elapsedWindows * durationMs).toISOString();
}

function buildAccountQuotas(rows: AccountQuotaRow[]): AccountQuota[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name || `账号 ${row.id}`,
    status: row.status,
    plan: normalizeAccountPlan(row.plan, row.name),
    refreshedAt: row.codex_usage_updated_at,
    windows: [
      buildSingleAccountQuotaWindow("5h", "5 小时", row.codex_5h_used_percent, row.codex_5h_reset_at),
      buildSingleAccountQuotaWindow("7d", "7 天", row.codex_7d_used_percent, row.codex_7d_reset_at),
    ],
  }));
}

function normalizeAccountPlan(...values: Array<string | null>) {
  const normalized = values.map((value) => value?.trim().toLowerCase() ?? "").find((value) => value.includes("plus") || value.includes("pro") || value.includes("team") || value.includes("enterprise") || value.includes("free") || value.includes("normal") || value.includes("basic") || value.includes("普通")) ?? "";

  if (normalized.includes("plus")) {
    return "plus" as const;
  }

  if (normalized.includes("pro") || normalized.includes("team") || normalized.includes("enterprise")) {
    return "pro" as const;
  }

  if (normalized.includes("free") || normalized.includes("normal") || normalized.includes("basic") || normalized.includes("普通")) {
    return "free" as const;
  }

  return "free" as const;
}

function buildSingleAccountQuotaWindow(id: "5h" | "7d", label: string, usedPercentValue: string | number | null, resetAt: string | null) {
  const usedPercent = toNumberOrNull(usedPercentValue);
  const displayResetAt = getDisplayResetAt(id, resetAt);

  if (usedPercent === null) {
    return { id, label, total: null, remaining: null, usedPercent: null, resetAt: displayResetAt };
  }

  const normalizedUsedPercent = isExpiredResetAt(resetAt) ? 0 : Math.min(Math.max(usedPercent, 0), 100);

  return {
    id,
    label,
    total: 100,
    remaining: Math.max(100 - normalizedUsedPercent, 0),
    usedPercent: normalizedUsedPercent / 100,
    resetAt: displayResetAt,
  };
}

function buildAccountQuotaWindows(rows: AccountQuotaRow[]) {
  const fiveHourValues = rows.map((row) => ({ usedPercent: toNumberOrNull(row.codex_5h_used_percent), resetAt: row.codex_5h_reset_at }));
  const sevenDayValues = rows.map((row) => ({ usedPercent: toNumberOrNull(row.codex_7d_used_percent), resetAt: row.codex_7d_reset_at }));

  return [
    buildQuotaWindow("5h" as const, "5 小时", fiveHourValues),
    buildQuotaWindow("7d" as const, "7 天", sevenDayValues),
  ];
}

function buildQuotaWindow(
  id: "5h" | "7d",
  label: string,
  values: Array<{ usedPercent: number | null; resetAt: string | null }>,
) {
  const validValues = values
    .filter((value): value is { usedPercent: number; resetAt: string | null } => value.usedPercent !== null)
    .map((value) => ({
      usedPercent: isExpiredResetAt(value.resetAt) ? 0 : value.usedPercent,
      resetAt: getDisplayResetAt(id, value.resetAt),
    }));

  if (validValues.length === 0) {
    return { id, label, total: null, remaining: null, usedPercent: null, resetAt: null };
  }

  const total = validValues.length * 100;
  const used = validValues.reduce((sum, value) => sum + Math.min(Math.max(value.usedPercent, 0), 100), 0);
  const resetAt = validValues
    .map((value) => value.resetAt)
    .filter((value): value is string => Boolean(value))
    .sort((left, right) => new Date(left).getTime() - new Date(right).getTime())[0] ?? null;

  return {
    id,
    label,
    total,
    remaining: Math.max(total - used, 0),
    usedPercent: total > 0 ? used / total : null,
    resetAt,
  };
}

function isExpiredResetAt(resetAt: string | null): boolean {
  if (!resetAt) {
    return false;
  }

  const resetTime = new Date(resetAt).getTime();
  return Number.isFinite(resetTime) && resetTime <= Date.now();
}

function getDisplayResetAt(id: "5h" | "7d", resetAt: string | null): string | null {
  if (!resetAt) {
    return null;
  }

  const resetTime = new Date(resetAt).getTime();

  if (!Number.isFinite(resetTime)) {
    return null;
  }

  const durationMs = id === "5h" ? 5 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  const now = Date.now();

  if (resetTime > now) {
    return new Date(resetTime).toISOString();
  }

  const elapsedWindows = Math.floor((now - resetTime) / durationMs) + 1;
  return new Date(resetTime + elapsedWindows * durationMs).toISOString();
}

function getPool(): Pool {
  if (pool) {
    return pool;
  }

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    database: process.env.SUB2API_DB_NAME ?? "sub2api",
    host: process.env.SUB2API_DB_HOST ?? "/var/run/postgresql",
    user: process.env.SUB2API_DB_USER ?? "root",
    max: 2,
    idleTimeoutMillis: 30_000,
  });

  return pool;
}

function toNumber(value: string | number | null): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (!value) {
    return 0;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toNumberOrNull(value: string | number | null): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (!value) {
    return null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toDateKey(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
