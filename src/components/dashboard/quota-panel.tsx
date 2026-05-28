import type { AccountUsageSummary } from "@/lib/usage/types";
import { formatDateTime, formatPercent } from "./presenters";

export function QuotaPanel({ summary }: { summary: AccountUsageSummary }) {
  const accountQuotas = summary.accountQuotas ?? [];

  return (
    <section className="w-full min-w-0 rounded-md border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-3 py-3 sm:px-4">
        <h2 className="text-sm font-semibold text-slate-950">号池用量窗口</h2>
      </div>
      {accountQuotas.length > 0 ? (
        <div className="px-3 py-3 sm:px-4 sm:py-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
          {accountQuotas.map((account) => (
            <div key={account.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="flex min-w-0 items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-950" title={account.name}>{account.name}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className={account.status === "active" ? "rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700" : "rounded-md bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700"}>
                    {account.status === "active" ? "正常" : "错误"}
                  </span>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                <RefreshIcon />
                <span>{account.refreshedAt ? formatDateTime(account.refreshedAt) : "--"}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {account.windows.map((window) => {
                  const usedPercent = window.usedPercent ?? 0;
                  const progressWidth = Math.min(Math.max(usedPercent * 100, 0), 100);

                  return (
                    <div key={window.id} className="rounded bg-white p-2">
                      <div className="flex items-center justify-between gap-2">
                      <span className={window.id === "5h" ? "rounded bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700" : "rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700"}>{window.id}</span>
                        <span className="text-xs text-slate-500">{window.usedPercent === null ? "--" : formatPercent(window.usedPercent)}</span>
                      </div>
                      <p className="mt-2 text-xs text-slate-500">重置</p>
                      <p className="mt-0.5 whitespace-nowrap text-xs font-medium text-slate-700">{formatDateTime(window.resetAt)}</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-blue-500" style={{ width: `${progressWidth}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          </div>
        </div>
      ) : null}
      {summary.message ? <p className="mx-4 mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{summary.message}</p> : null}
    </section>
  );
}

function RefreshIcon() {
  return (
    <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="刷新">
      <path d="M21 12a9 9 0 0 1-15 6.7" />
      <path d="M3 12A9 9 0 0 1 18 5.3" />
      <path d="M18 2v4h-4" />
      <path d="M6 22v-4h4" />
    </svg>
  );
}
