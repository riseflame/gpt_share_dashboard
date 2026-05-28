import type { MemberUsage } from "@/lib/usage/types";
import { formatCurrency, formatFullDateTime } from "./presenters";

export function MemberTable({ members }: { members: MemberUsage[] }) {
  return (
    <section className="w-full min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70 px-3 py-3 sm:px-5 sm:py-4">
        <h2 className="text-base font-semibold text-slate-950">成员用量</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[820px] table-fixed divide-y divide-slate-100 text-sm sm:min-w-full">
          <thead className="bg-slate-50/80 text-left text-sm tracking-normal text-slate-600">
            <tr>
              <th className="w-[28%] px-5 py-3 font-medium">名称</th>
              <th className="w-[24%] px-5 py-3 font-medium">用量</th>
              <th className="w-[28%] px-5 py-3 font-medium">速率限制</th>
              <th className="w-[20%] px-5 py-3 font-medium">上次使用时间</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
            {members.map((member) => (
              <tr key={member.id} className="transition-colors hover:bg-slate-50/80">
                <td className="px-5 py-4 align-middle">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: member.color }} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-950">{member.name}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 align-middle">
                  <UsageValue member={member} />
                </td>
                <td className="px-5 py-4 align-middle">
                  <RateLimitValue member={member} />
                </td>
                <td className="whitespace-nowrap px-5 py-4 align-middle text-slate-600">{formatFullDateTime(member.lastUsedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function UsageValue({ member }: { member: MemberUsage }) {
  return (
    <div className="space-y-1 leading-5">
      <p>
        <span className="text-slate-500">今日：</span>
        <span className="font-medium text-slate-950">{formatCurrency(member.costToday, 4)}</span>
      </p>
      <p>
        <span className="text-slate-500">近30天：</span>
        <span className="font-medium text-slate-950">{formatCurrency(member.costLast30Days, 4)}</span>
      </p>
    </div>
  );
}

function RateLimitValue({ member }: { member: MemberUsage }) {
  const limits = member.rateLimits.filter((limit) => limit.limit !== null && limit.limit > 0);

  if (limits.length === 0) {
    return <span className="text-slate-400">-</span>;
  }

  return (
    <div className="flex max-w-sm flex-col gap-1.5">
      {limits.map((limit) => (
        <div key={limit.id} className="grid grid-cols-[2.25rem_minmax(7rem,1fr)_auto] items-start gap-2 text-xs text-slate-600">
          <span className="font-medium text-slate-500">{limit.label}</span>
          <div className="pt-1.5">
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${limit.limit && limit.limit > 0 ? Math.min(((limit.used ?? 0) / limit.limit) * 100, 100) : 0}%` }}
              />
            </div>
            <p className="mt-1 flex items-center gap-1 whitespace-nowrap text-[11px] text-slate-400" aria-label={`刷新 ${formatResetCountdown(limit.resetAt)}`}>
              <RefreshIcon />
              <span>{formatResetCountdown(limit.resetAt)}</span>
            </p>
          </div>
          <span className="whitespace-nowrap tabular-nums text-slate-700">
            {formatCurrency(limit.used ?? 0)}/{formatCurrency(limit.limit)}
          </span>
        </div>
      ))}
    </div>
  );
}

function formatResetCountdown(resetAt: string | null): string {
  if (!resetAt) {
    return "--";
  }

  const resetTime = new Date(resetAt).getTime();

  if (!Number.isFinite(resetTime)) {
    return "--";
  }

  const diffMs = Math.max(resetTime - Date.now(), 0);
  const totalMinutes = Math.ceil(diffMs / (60 * 1000));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days}d ${hours}h`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  return `${minutes}m`;
}

function RefreshIcon() {
  return (
    <svg className="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 1-15 6.7" />
      <path d="M3 12A9 9 0 0 1 18 5.3" />
      <path d="M18 2v4h-4" />
      <path d="M6 22v-4h4" />
    </svg>
  );
}
