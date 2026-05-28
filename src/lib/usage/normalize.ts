import { findMemberByApiKey, getMembers, maskApiKey } from "@/lib/members";
import type { DashboardData, RawSub2ApiUsage, RawUsageEvent, UsageEvent, UsageTimeseriesPoint } from "./types";

export function normalizeSub2ApiUsage(raw: RawSub2ApiUsage): DashboardData {
  const members = getMembers();
  const rawEvents = extractEvents(raw);
  const now = new Date();
  const todayKey = toDateKey(now);
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const start30Days = startOfDay(now);
  start30Days.setDate(start30Days.getDate() - 29);

  const timeseriesMap = new Map<string, UsageTimeseriesPoint>();
  const events: UsageEvent[] = [];

  for (let offset = 0; offset < 30; offset += 1) {
    const date = new Date(start30Days);
    date.setDate(start30Days.getDate() + offset);
    const key = toDateKey(date);
    timeseriesMap.set(key, { date: key, total: 0, totalCost: 0, members: {}, memberCosts: {} });
  }

  rawEvents.forEach((rawEvent, index) => {
    const apiKey = rawEvent.apiKey ?? rawEvent.key ?? rawEvent.token;
    const member = findMemberByApiKey(apiKey, members);
    const createdAt = parseDate(rawEvent.createdAt ?? rawEvent.timestamp ?? rawEvent.date) ?? now;
    const dateKey = toDateKey(createdAt);
    const tokens = normalizeNumber(rawEvent.tokens ?? rawEvent.tokenCount ?? rawEvent.usage);
    const cost = normalizeNumber(rawEvent.cost);
    const memberId = member?.id ?? "unknown";
    const memberName = member?.name ?? "未归属";
    const maskedKey = apiKey ? maskApiKey(apiKey) : "unknown";

    if (timeseriesMap.has(dateKey)) {
      const point = timeseriesMap.get(dateKey)!;
      point.total += tokens;
      point.totalCost += cost;
      point.members[memberId] = (point.members[memberId] ?? 0) + tokens;
      point.memberCosts[memberId] = (point.memberCosts[memberId] ?? 0) + cost;
    }

    events.push({
      id: rawEvent.id ?? `${memberId}-${createdAt.toISOString()}-${index}`,
      memberId,
      memberName,
      maskedKey,
      model: rawEvent.model ?? "unknown",
      tokens,
      cost,
      status: rawEvent.status?.toLowerCase() === "failed" || rawEvent.status?.toLowerCase() === "error" ? "failed" : "success",
      createdAt: createdAt.toISOString(),
    });
  });

  const timeseries = Array.from(timeseriesMap.values());
  const usedToday = timeseries.find((point) => point.date === todayKey)?.total ?? 0;
  const usedThisMonth = timeseries.filter((point) => point.date.startsWith(monthKey)).reduce((sum, point) => sum + point.total, 0);
  const usedLast30Days = timeseries.reduce((sum, point) => sum + point.total, 0);
  const costToday = timeseries.find((point) => point.date === todayKey)?.totalCost ?? 0;
  const costThisMonth = timeseries.filter((point) => point.date.startsWith(monthKey)).reduce((sum, point) => sum + point.totalCost, 0);
  const costLast7Days = timeseries.slice(-7).reduce((sum, point) => sum + point.totalCost, 0);
  const costLast30Days = timeseries.reduce((sum, point) => sum + point.totalCost, 0);
  const totalQuota = raw.totalQuota ?? raw.quota ?? null;
  const rawRemaining = raw.remainingQuota ?? raw.remaining ?? null;
  const remainingQuota = rawRemaining ?? (totalQuota === null ? null : Math.max(totalQuota - usedThisMonth, 0));

  const memberUsage = members.map((member) => {
    const memberEvents = events.filter((event) => event.memberId === member.id);
    const usedLast30DaysByMember = timeseries.reduce((sum, point) => sum + (point.members[member.id] ?? 0), 0);
    const usedThisMonthByMember = timeseries
      .filter((point) => point.date.startsWith(monthKey))
      .reduce((sum, point) => sum + (point.members[member.id] ?? 0), 0);
    const costTodayByMember = memberEvents
      .filter((event) => toDateKey(new Date(event.createdAt)) === todayKey)
      .reduce((sum, event) => sum + event.cost, 0);
    const costLast30DaysByMember = memberEvents
      .filter((event) => new Date(event.createdAt) >= start30Days)
      .reduce((sum, event) => sum + event.cost, 0);

    return {
      id: member.id,
      name: member.name,
      apiKey: member.apiKey,
      maskedKey: maskApiKey(member.apiKey),
      note: member.note,
      color: member.color,
      rateLimits: [],
      usedToday: timeseries.find((point) => point.date === todayKey)?.members[member.id] ?? 0,
      usedThisMonth: usedThisMonthByMember,
      usedLast30Days: usedLast30DaysByMember,
      costToday: costTodayByMember,
      costLast30Days: costLast30DaysByMember,
      requestCount: memberEvents.length,
      lastUsedAt: memberEvents[0]?.createdAt ?? null,
      shareOfTotal: usedLast30Days > 0 ? usedLast30DaysByMember / usedLast30Days : 0,
    };
  });

  return {
    summary: {
      totalQuota,
      remainingQuota,
      usedToday,
      usedThisMonth,
      usedLast30Days,
      costToday,
      costThisMonth,
      costLast7Days,
      costLast30Days,
      memberCount: members.length,
      requestCount: events.length,
      updatedAt: now.toISOString(),
      source: "sub2api",
      status: "live",
    },
    members: memberUsage.sort((left, right) => right.usedLast30Days - left.usedLast30Days),
    timeseries,
    events: events.sort((left, right) => right.createdAt.localeCompare(left.createdAt)).slice(0, 100),
  };
}

function extractEvents(raw: RawSub2ApiUsage): RawUsageEvent[] {
  if (Array.isArray(raw.requests)) {
    return raw.requests;
  }

  if (Array.isArray(raw.records)) {
    return raw.records;
  }

  if (Array.isArray(raw.data)) {
    return raw.data;
  }

  if (raw.data && !Array.isArray(raw.data)) {
    return raw.data.records ?? raw.data.requests ?? [];
  }

  return [];
}

function normalizeNumber(value: number | null | undefined): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    return 0;
  }

  return value;
}

function parseDate(value: string | undefined): Date | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
