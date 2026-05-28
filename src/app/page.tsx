import { DashboardRefresh } from "@/components/dashboard/dashboard-refresh";
import { EventTable } from "@/components/dashboard/event-table";
import { MemberTable } from "@/components/dashboard/member-table";
import { QuotaPanel } from "@/components/dashboard/quota-panel";
import { formatCompactNumber, formatCurrency, formatDateTime } from "@/components/dashboard/presenters";
import { StatCard } from "@/components/dashboard/stat-card";
import { TrendChart } from "@/components/dashboard/trend-chart";
import { getDashboardData } from "@/lib/usage/dashboard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const data = await getDashboardData();

  return (
    <main className="min-h-screen bg-[#f6f8fb] text-slate-900">
      <DashboardRefresh />
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-3 py-3 sm:px-6 sm:py-4 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center" aria-hidden="true">
              <svg viewBox="0 0 28 18" className="h-4 w-5" role="img">
                <g fill="none" strokeLinecap="round">
                  <line x1="2" y1="16" x2="7" y2="2" stroke="#80ecff" strokeWidth="2.6" />
                  <line x1="8" y1="16" x2="13" y2="2" stroke="#41e672" strokeWidth="2.6" />
                  <line x1="14" y1="16" x2="19" y2="2" stroke="#ffd93a" strokeWidth="2.6" />
                  <line x1="20" y1="16" x2="25" y2="2" stroke="#ff8c2a" strokeWidth="2.6" />
                </g>
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-normal text-slate-950">GPT拼车仪表盘</h1>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1">数据更新时间 {formatDateTime(data.summary.updatedAt)}</span>
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1">累计请求数量 {formatCompactNumber(data.summary.requestCount)}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-3 sm:gap-4 sm:px-6 sm:py-4 lg:px-8">

        <section className="grid w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="今日用量" value={formatCurrency(data.summary.costToday, 4)} tone="blue" />
          <StatCard label="近7天用量" value={formatCurrency(data.summary.costLast7Days, 4)} tone="green" />
          <StatCard label="近30天用量" value={formatCurrency(data.summary.costLast30Days, 4)} tone="amber" />
          <StatCard label="号池账号数量" value={String(data.summary.accountCount ?? data.summary.memberCount)} tone="rose" />
        </section>

        <div className="grid w-full min-w-0 gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(420px,0.9fr)]">
          <TrendChart points={data.timeseries} />
          <QuotaPanel summary={data.summary} />
        </div>

        <MemberTable members={data.members} />
        <EventTable events={data.events} />
      </div>
    </main>
  );
}
