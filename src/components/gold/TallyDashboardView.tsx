"use client";

import { useI18n } from "@/i18n/provider";
import { formatWeight } from "@/lib/format";
import { GOLD_INVENTORY_CATEGORIES } from "@/lib/inventory";
import type { TallySummary } from "@/server/inventoryQueries";
import { ScaleIcon } from "@/components/Icons";
import { CategoryCard, Section } from "./GoldDashboardView";

/** Stock Tally landing page: every ornament with its current weight / pieces. */
export default function TallyDashboardView({
  tally,
}: {
  tally: Record<string, TallySummary>;
}) {
  const { t } = useI18n();

  const cards = () =>
    GOLD_INVENTORY_CATEGORIES.map((c) => {
      const s = tally[c.key];
      return (
        <CategoryCard key={c.key} category={c} href={`/gold/tally/${c.key}`}>
          {s.days === 0 ? (
            <span className="text-gray-400">{t("tally.noMovements")}</span>
          ) : (
            <>
              <span className="font-semibold text-amber-600">{formatWeight(s.weight)}</span>
              <span className="text-gray-600">{t("tally.pcs", { count: s.qty })}</span>
              <span className="text-gray-400">
                {t(s.days === 1 ? "tally.oneDay" : "tally.days", { count: s.days })}
              </span>
            </>
          )}
        </CategoryCard>
      );
    });

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-600 text-white">
          <ScaleIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("tally.title")}</h1>
          <p className="text-sm text-gray-500">{t("tally.hint")}</p>
        </div>
      </div>

      <Section title={t("inv.ornaments")} hint={t("tally.pickHint")}>
        {cards()}
      </Section>
    </div>
  );
}
