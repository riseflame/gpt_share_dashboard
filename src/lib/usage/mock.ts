import { getMembers, maskApiKey } from "@/lib/members";
import type { DashboardData, UsageEvent, UsageTimeseriesPoint } from "./types";

const models = ["gpt-4o", "gpt-4.1", "o3-mini", "gpt-4o-mini"];

export function createMockDashboardData(message = "正在使用示例数据。配置 sub2api 环境变量后会切换为真实数据。"): DashboardData {
  const members = getMembers();
  const today = startOfDay(new Date());
  const timeseries: UsageTimeseriesPoint[] = [];
  const events: UsageEvent[] = [];

  for (let dayOffset = 29; dayOffset >= 0; dayOffset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - dayOffset);
    const isoDate = toDateKey(date);
    const memberTotals: Record<string, number> = {};
    const memberCosts: Record<string, number> = {};
    let total = 0;
    let totalCost = 0;

    members.forEach((member, memberIndex) => {
      const value = Math.max(18, Math.round((memberIndex + 1) * 42 + (30 - dayOffset) * 5 + Math.sin(dayOffset + memberIndex) * 22));
      const cost = Number((value / 1000).toFixed(4));
      memberTotals[member.id] = value;
      memberCosts[member.id] = cost;
      total += value;
      totalCost += cost;

      if (dayOffset < 8) {
        events.push({
          id: `${member.id}-${isoDate}`,
          memberId: member.id,
          memberName: member.name,
          maskedKey: maskApiKey(member.apiKey),
          model: models[(dayOffset + memberIndex) % models.length],
          tokens: value * 31,
          cost: Number((value / 1000).toFixed(3)),
          status: (dayOffset + memberIndex) % 9 === 0 ? "failed" : "success",
          createdAt: new Date(date.getTime() + (memberIndex + 8) * 60 * 60 * 1000).toISOString(),
        });
      }
    });

    timeseries.push({ date: isoDate, total, totalCost, members: memberTotals, memberCosts });
  }

  const todayPoint = timeseries[timeseries.length - 1];
  const monthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const usedThisMonth = timeseries.filter((point) => point.date.startsWith(monthKey)).reduce((sum, point) => sum + point.total, 0);
  const usedLast30Days = timeseries.reduce((sum, point) => sum + point.total, 0);
  const costThisMonth = timeseries.filter((point) => point.date.startsWith(monthKey)).reduce((sum, point) => sum + point.totalCost, 0);
  const costLast7Days = timeseries.slice(-7).reduce((sum, point) => sum + point.totalCost, 0);
  const costLast30Days = timeseries.reduce((sum, point) => sum + point.totalCost, 0);
  const totalQuota = 200000;
  const remainingQuota = totalQuota - usedThisMonth;

  const memberUsage = members.map((member) => {
    const usedLast30DaysByMember = timeseries.reduce((sum, point) => sum + (point.members[member.id] ?? 0), 0);
    const usedThisMonthByMember = timeseries
      .filter((point) => point.date.startsWith(monthKey))
      .reduce((sum, point) => sum + (point.members[member.id] ?? 0), 0);
    const memberEvents = events.filter((event) => event.memberId === member.id);

    return {
      id: member.id,
      name: member.name,
      apiKey: member.apiKey,
      maskedKey: maskApiKey(member.apiKey),
      note: member.note,
      color: member.color,
      rateLimits: [
        { id: "5h" as const, label: "5h", limit: 100, used: 0, resetAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString() },
        { id: "7d" as const, label: "7d", limit: 400, used: 0, resetAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString() },
      ],
      usedToday: todayPoint.members[member.id] ?? 0,
      usedThisMonth: usedThisMonthByMember,
      usedLast30Days: usedLast30DaysByMember,
      costToday: Number(((todayPoint.members[member.id] ?? 0) / 1000).toFixed(4)),
      costLast30Days: Number((usedLast30DaysByMember / 1000).toFixed(4)),
      requestCount: memberEvents.length * 14,
      lastUsedAt: memberEvents[0]?.createdAt ?? null,
      shareOfTotal: usedLast30Days > 0 ? usedLast30DaysByMember / usedLast30Days : 0,
    };
  });

  return {
    summary: {
      totalQuota,
      remainingQuota,
      usedToday: todayPoint.total,
      usedThisMonth,
      usedLast30Days,
      costToday: todayPoint.totalCost,
      costThisMonth,
      costLast7Days,
      costLast30Days,
      memberCount: members.length,
      requestCount: events.length * 14,
      updatedAt: new Date().toISOString(),
      source: "mock",
      status: "fallback",
      message,
    },
    members: memberUsage,
    timeseries,
    events: events.sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
  };
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
