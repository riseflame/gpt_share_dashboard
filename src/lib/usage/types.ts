export type UsageDataSource = "postgres" | "sub2api" | "mock";

export type DashboardStatus = "live" | "fallback" | "error";

export type AccountUsageSummary = {
  totalQuota: number | null;
  remainingQuota: number | null;
  accountQuotaWindows?: AccountQuotaWindow[];
  accountQuotas?: AccountQuota[];
  usedToday: number;
  usedThisMonth: number;
  usedLast30Days: number;
  costToday: number;
  costThisMonth: number;
  costLast7Days: number;
  costLast30Days: number;
  memberCount: number;
  accountCount?: number;
  requestCount: number;
  updatedAt: string;
  source: UsageDataSource;
  status: DashboardStatus;
  message?: string;
};

export type AccountQuota = {
  id: string;
  name: string;
  status: string | null;
  plan: AccountPlan;
  refreshedAt: string | null;
  windows: AccountQuotaWindow[];
};

export type AccountPlan = "plus" | "pro" | "free" | "unknown";

export type AccountQuotaWindow = {
  id: "5h" | "7d";
  label: string;
  total: number | null;
  remaining: number | null;
  usedPercent: number | null;
  resetAt: string | null;
};

export type MemberUsage = {
  id: string;
  name: string;
  apiKey: string;
  maskedKey: string;
  note?: string;
  color: string;
  rateLimits: MemberRateLimit[];
  usedToday: number;
  usedThisMonth: number;
  usedLast30Days: number;
  costToday: number;
  costLast30Days: number;
  requestCount: number;
  lastUsedAt: string | null;
  shareOfTotal: number;
};

export type MemberRateLimit = {
  id: "5h" | "1d" | "7d";
  label: string;
  limit: number | null;
  used: number | null;
  resetAt: string | null;
};

export type UsageTimeseriesPoint = {
  date: string;
  total: number;
  totalCost: number;
  members: Record<string, number>;
  memberCosts: Record<string, number>;
};

export type UsageEvent = {
  id: string;
  memberId: string;
  memberName: string;
  maskedKey: string;
  model: string;
  tokens: number;
  cost: number;
  status: "success" | "failed";
  createdAt: string;
};

export type DashboardData = {
  summary: AccountUsageSummary;
  members: MemberUsage[];
  timeseries: UsageTimeseriesPoint[];
  events: UsageEvent[];
};

export type RawUsageEvent = {
  id?: string;
  apiKey?: string;
  key?: string;
  token?: string;
  model?: string;
  tokens?: number;
  tokenCount?: number;
  usage?: number;
  cost?: number;
  status?: string;
  createdAt?: string;
  timestamp?: string;
  date?: string;
};

export type RawSub2ApiUsage = {
  totalQuota?: number | null;
  quota?: number | null;
  remainingQuota?: number | null;
  remaining?: number | null;
  used?: number | null;
  requests?: RawUsageEvent[];
  records?: RawUsageEvent[];
  data?: RawUsageEvent[] | { records?: RawUsageEvent[]; requests?: RawUsageEvent[] };
};
