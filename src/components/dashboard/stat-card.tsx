type StatCardProps = {
  label: string;
  value: string;
  detail?: string;
  tone?: "blue" | "green" | "amber" | "rose";
};

const toneClasses = {
  blue: "bg-blue-500",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  rose: "bg-rose-500",
};

export function StatCard({ label, value, detail, tone = "blue" }: StatCardProps) {
  return (
    <section className="w-full min-w-0 rounded-md border border-slate-200 bg-white p-3 sm:p-4">
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${toneClasses[tone]}`} />
        <p className="text-xs font-medium text-slate-500">{label}</p>
      </div>
      <p className="mt-2 truncate text-lg font-semibold tracking-normal text-slate-950 sm:text-2xl">{value}</p>
      {detail ? <p className="mt-1 truncate text-xs text-slate-500">{detail}</p> : null}
    </section>
  );
}
