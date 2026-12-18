"use client";

import Link from "next/link";
import AnotherSectionLink from "@/components/AnotherSectionLink";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import LangToggle from "@/components/LangToggle";
import {
  LogoutIcon,
  ChevronDown,
  GemIcon,
  ArrowLeft,
  BoxesIcon,
  ScaleIcon,
  CoinsIcon,
  CalendarIcon,
} from "@/components/Icons";

export default function GoldNav({
  userName,
  isAdmin,
}: {
  userName: string;
  isAdmin: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // Everything under /gold is the inventory, except the pages linked below it.
  const under = (base: string) => pathname === base || pathname.startsWith(base + "/");
  const onTally = under("/gold/tally");
  const onOldGold = under("/gold/old-gold");
  const onBhangar = under("/gold/bhangar");
  const links = [
    {
      href: "/gold",
      label: t("inv.navInventory"),
      Icon: BoxesIcon,
      active: !onTally && !onOldGold && !onBhangar,
    },
    { href: "/gold/old-gold", label: t("og.navOldGold"), Icon: CoinsIcon, active: onOldGold },
    { href: "/gold/tally", label: t("tally.title"), Icon: ScaleIcon, active: onTally },
    { href: "/gold/bhangar", label: t("og.navBhangar"), Icon: CalendarIcon, active: onBhangar },
  ];

  async function logout() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "gold" }),
    });
    router.replace("/login");
    router.refresh();
  }

  const initials = userName.slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/gold" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-yellow-600 text-white">
            <GemIcon width={20} height={20} />
          </span>
          <div className="leading-tight">
            <div className="text-sm font-bold">{t("inv.appName")}</div>
            <div className="hidden text-[11px] text-gray-500 sm:block">
              {t("inv.appTagline")}
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map(({ href, label, Icon, active }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                active
                  ? "bg-gray-900 text-white"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              <Icon width={17} height={17} />
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <Link
              href="/"
              className="hidden items-center gap-1.5 rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 sm:flex"
            >
              <ArrowLeft width={15} height={15} />
              {t("nav.backToCrm")}
            </Link>
          )}
          <LangToggle />
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-white py-1 pl-1 pr-2.5 hover:bg-gray-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-yellow-600 text-xs font-bold text-white">
                {initials}
              </span>
              <span className="hidden text-sm font-medium sm:block">{userName}</span>
              <ChevronDown width={15} height={15} className="text-gray-400" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg">
                  {isAdmin && (
                    <Link
                      href="/"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50 sm:hidden"
                    >
                      <ArrowLeft width={16} height={16} />
                      {t("nav.backToCrm")}
                    </Link>
                  )}
                  <AnotherSectionLink onClick={() => setMenuOpen(false)} />
                  <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogoutIcon width={16} height={16} />
                    {t("nav.logout")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* mobile nav */}
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-[var(--border)] px-3 py-2 md:hidden">
        {links.map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              active ? "bg-gray-900 text-white" : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            <Icon width={15} height={15} />
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
