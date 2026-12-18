"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { formatWeight } from "@/lib/format";
import {
  GOLD_INVENTORY_CATEGORIES,
  categoryLabel,
  type InventoryCategory,
} from "@/lib/inventory";
import type { CategorySummary } from "@/server/inventoryQueries";
import { BoxesIcon, ChevronRight } from "@/components/Icons";

export default function GoldDashboardView({
  summary,
}: {
  summary: Record<string, CategorySummary>;
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-white">
          <BoxesIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("inv.dashboardTitle")}</h1>
          <p className="text-sm text-gray-500">{t("inv.dashboardSubtitle")}</p>
        </div>
      </div>

      <Section title={t("inv.ornaments")} hint={t("inv.ornamentsHint")}>
        {GOLD_INVENTORY_CATEGORIES.map((c) => {
          const s = summary[c.key];
          return (
            <CategoryCard key={c.key} category={c}>
              {s.count === 0 ? (
                <span className="text-gray-400">{t("inv.nothingInStock")}</span>
              ) : (
                <>
                  <span className="text-gray-600">{t("inv.piecesInStock", { count: s.pieces })}</span>
                  {s.weight > 0 && (
                    <span className="font-semibold text-amber-600">{formatWeight(s.weight)}</span>
                  )}
                </>
              )}
            </CategoryCard>
          );
        })}
      </Section>
    </div>
  );
}

export function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-xs text-gray-500">{hint}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

export function CategoryCard({
  category,
  href,
  children,
}: {
  category: InventoryCategory;
  href?: string;
  children: React.ReactNode;
}) {
  const { lang } = useI18n();
  const label = categoryLabel(category, lang);
  return (
    <Link
      href={href ?? `/gold/${category.key}`}
      className="card group flex items-center gap-4 p-4 transition hover:shadow-md"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-sm font-bold text-amber-700">
        {category.en.slice(0, 2).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{label}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs">{children}</div>
      </div>
      <ChevronRight
        width={18}
        height={18}
        className="shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-500"
      />
    </Link>
  );
}
