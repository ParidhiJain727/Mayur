"use client";

import { useI18n } from "@/i18n/provider";
import { PlusIcon } from "@/components/Icons";

/**
 * User-menu item that opens the login page in a new tab, to sign in to a
 * different section (CRM, Stock, Vyapari, Gold) alongside this one. Each
 * section keeps its own login cookie, so both tabs stay signed in.
 */
export default function AnotherSectionLink({ onClick }: { onClick?: () => void }) {
  const { t } = useI18n();
  return (
    <a
      href="/login"
      target="_blank"
      rel="noopener"
      onClick={onClick}
      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50"
    >
      <PlusIcon width={16} height={16} />
      {t("nav.anotherSection")}
    </a>
  );
}
