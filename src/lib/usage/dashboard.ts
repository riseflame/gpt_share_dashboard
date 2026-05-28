import { fetchSub2ApiUsage } from "@/lib/sub2api/client";
import { createMockDashboardData } from "./mock";
import { normalizeSub2ApiUsage } from "./normalize";
import { fetchPostgresDashboardData, fetchPostgresDashboardFingerprint } from "./postgres";
import type { DashboardData } from "./types";

let cache: {
  data: DashboardData;
  expiresAt: number;
  fingerprint: string | null;
} | null = null;

const cacheTtlMs = Number(process.env.DASHBOARD_CACHE_SECONDS ?? 60) * 1000;

export async function getDashboardData(): Promise<DashboardData> {
  const now = Date.now();
  const fingerprint = await fetchDashboardFingerprint();

  if (cache && cache.expiresAt > now && (fingerprint === undefined || cache.fingerprint === fingerprint)) {
    return cache.data;
  }

  const postgresData = await fetchPostgresDashboardData().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "未知数据库错误";
    console.error("Failed to read sub2api PostgreSQL usage data:", message);
    return null;
  });
  let data: DashboardData;

  if (postgresData) {
    data = postgresData;
  } else {
    const result = await fetchSub2ApiUsage();
    data = result.ok ? normalizeSub2ApiUsage(result.data) : createMockDashboardData(result.message);
  }

  cache = {
    data,
    expiresAt: now + cacheTtlMs,
    fingerprint: fingerprint ?? null,
  };

  return data;
}

async function fetchDashboardFingerprint(): Promise<string | null | undefined> {
  try {
    return await fetchPostgresDashboardFingerprint();
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "未知数据库错误";
    console.error("Failed to read dashboard cache fingerprint:", message);
    return undefined;
  }
}
