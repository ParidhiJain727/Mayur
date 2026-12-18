import type { ComponentType, SVGProps } from "react";

export type Accent = "blue" | "green" | "amber" | "purple" | "red" | "teal" | "pink";

const ACCENTS: Record<Accent, { bar: string; icon: string }> = {
  blue: { bar: "from-blue-400 to-blue-600", icon: "bg-blue-50 text-blue-600" },
  green: { bar: "from-emerald-400 to-emerald-600", icon: "bg-emerald-50 text-emerald-600" },
  amber: { bar: "from-amber-400 to-amber-500", icon: "bg-amber-50 text-amber-600" },
  purple: { bar: "from-violet-400 to-violet-600", icon: "bg-violet-50 text-violet-600" },
  red: { bar: "from-rose-400 to-rose-600", icon: "bg-rose-50 text-rose-600" },
  teal: { bar: "from-teal-400 to-teal-600", icon: "bg-teal-50 text-teal-600" },
  pink: { bar: "from-pink-400 to-pink-600", icon: "bg-pink-50 text-pink-600" },
};

export default function StatCard({
  title,
  value,
  sub,
  accent = "blue",
  Icon,
}: {
  title: string;
  value: string;
  sub?: string;
  accent?: Accent;
  Icon?: ComponentType<SVGProps<SVGSVGElement>>;
}) {
  const a = ACCENTS[accent];
  return (
    <div className="card relative overflow-hidden p-5">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${a.bar}`} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            {title}
          </p>
          <p className="mt-2 truncate text-2xl font-bold text-gray-900">{value}</p>
          {sub && <p className="mt-1 text-xs text-gray-500">{sub}</p>}
        </div>
        {Icon && (
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${a.icon}`}>
            <Icon width={20} height={20} />
          </span>
        )}
      </div>
    </div>
  );
}
