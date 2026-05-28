import type { UsageEvent } from "@/lib/usage/types";
import { formatCompactNumber, formatDateTime } from "./presenters";

export function EventTable({ events }: { events: UsageEvent[] }) {
  return (
    <section className="w-full min-w-0 rounded-md border border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-950">最近明细</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-[720px] divide-y divide-slate-200 text-sm sm:min-w-full">
          <thead className="bg-slate-50 text-left text-xs tracking-normal text-slate-500">
            <tr>
              <th className="px-4 py-2.5 font-medium">时间</th>
              <th className="px-4 py-2.5 font-medium">成员</th>
              <th className="px-4 py-2.5 font-medium">模型</th>
              <th className="px-4 py-2.5 font-medium">Tokens</th>
              <th className="px-4 py-2.5 font-medium">成本</th>
              <th className="px-4 py-2.5 font-medium">状态</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {events.slice(0, 12).map((event) => (
              <tr key={event.id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap px-4 py-3 text-slate-500">{formatDateTime(event.createdAt)}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  <p className="font-medium text-slate-950">{event.memberName}</p>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-700">{event.model}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-700">{formatCompactNumber(event.tokens)}</td>
                <td className="whitespace-nowrap px-4 py-3 text-slate-700">${event.cost.toFixed(3)}</td>
                <td className="whitespace-nowrap px-4 py-3">
                  <span className={event.status === "success" ? "rounded-md bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700" : "rounded-md bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700"}>
                    {event.status === "success" ? "成功" : "失败"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
