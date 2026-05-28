import type { UsageTimeseriesPoint } from "@/lib/usage/types";
import { formatCurrency } from "./presenters";

export function TrendChart({ points }: { points: UsageTimeseriesPoint[] }) {
  const maxValue = Math.max(...points.map((point) => point.totalCost), 0);
  const totalCost = points.reduce((sum, point) => sum + point.totalCost, 0);
  const averageCost = points.length > 0 ? totalCost / points.length : 0;

  return (
    <section className="w-full min-w-0 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-950">每日消耗</h2>
        </div>
        <div className="text-right text-xs text-slate-500">
          <p className="font-medium text-slate-950">{formatCurrency(totalCost, 4)}</p>
          <p>日均 {formatCurrency(averageCost, 4)}</p>
        </div>
      </div>
      <div className="mt-4 w-full min-w-0 overflow-x-auto overflow-y-visible rounded-md border border-slate-100 bg-gradient-to-b from-slate-50 to-white px-3 pb-4 pt-10">
        <div className="flex h-48 min-w-[640px] items-end gap-2 overflow-visible sm:h-56 sm:min-w-[900px]">
          {points.map((point, index) => {
            const height = point.totalCost > 0 && maxValue > 0 ? Math.max((point.totalCost / maxValue) * 100, 8) : 0;
            const tooltipPosition = index > points.length - 5 ? "right-0" : index < 4 ? "left-0" : "left-1/2 -translate-x-1/2";

            return (
              <div key={point.date} className="group flex h-full min-w-5 flex-1 flex-col items-center justify-end gap-2 overflow-visible">
                <div className="relative w-full rounded-t bg-teal-400 transition-colors group-hover:bg-teal-500" style={{ height: `${height}%` }}>
                  <div className={`pointer-events-none absolute bottom-full z-20 mb-2 hidden whitespace-nowrap rounded-md bg-slate-950 px-2 py-1 text-xs text-white shadow-lg group-hover:block ${tooltipPosition}`}>
                    {point.date} · {formatCurrency(point.totalCost, 4)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-3 flex justify-between text-xs text-slate-500">
        <span>{points[0]?.date ?? "--"}</span>
        <span>{points[points.length - 1]?.date ?? "--"}</span>
      </div>
    </section>
  );
}
