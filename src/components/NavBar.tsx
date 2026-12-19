"use client";

import Link from "next/link";
import AnotherSectionLink from "@/components/AnotherSectionLink";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import LangToggle from "@/components/LangToggle";
import {
  DashboardIcon,
  MoneyOutIcon,
  MoneyInIcon,
  UsersIcon,
  LogoutIcon,
  PencilIcon,
  ChevronDown,
  HandshakeIcon,
  BoxesIcon,
  LockIcon,
} from "@/components/Icons";

export default function NavBar({
  userName,
  isStaff = false,
}: {
  userName: string;
  /** Employee login: only the hisaab search and purchase proof. */
  isStaff?: boolean;
}) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const allLinks = [
    { href: "/", label: t("nav.dashboard"), Icon: DashboardIcon, exact: true },
    { href: "/money-out", label: t("nav.moneyOut"), Icon: MoneyOutIcon },
    { href: "/money-in", label: t("nav.moneyIn"), Icon: MoneyInIcon },
    { href: "/ushina", label: t("nav.ushina"), Icon: HandshakeIcon },
    { href: "/customers", label: t("nav.customers"), Icon: UsersIcon },
    { href: "/financier", label: t("nav.financier"), Icon: BoxesIcon },
    { href: "/proofs", label: t("nav.proofs"), Icon: LockIcon },
  ];
  // Employees get just two screens: find a customer's hisaab, and capture a
  // purchase proof (signature + photo).
  const staffLinks = [
    { href: "/", label: t("nav.hisaab"), Icon: UsersIcon, exact: true },
    { href: "/proof", label: t("nav.proof"), Icon: MoneyInIcon },
  ];
  const links = isStaff ? staffLinks : allLinks;

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(href + "/");
  }

  async function logout() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: isStaff ? "staff" : "admin" }),
    });
    router.replace("/login");
    router.refresh();
  }

  const initials = userName.slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image
            src="/logo.png"
            alt={t("app.name")}
            width={36}
            height={36}
            className="h-9 w-9 shrink-0"
            priority
          />
          <div className="leading-tight">
            <div className="text-sm font-bold">{t("app.name")}</div>
            <div className="hidden text-[11px] text-gray-500 sm:block">
              {t("app.tagline")}
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map(({ href, label, Icon, exact }) => {
            const active = isActive(href, exact);
            return (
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
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <LangToggle />
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-white py-1 pl-1 pr-2.5 hover:bg-gray-50"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-blue-500 text-xs font-bold text-white">
                {initials}
              </span>
              <span className="hidden text-sm font-medium sm:block">{userName}</span>
              <ChevronDown width={15} height={15} className="text-gray-400" />
            </button>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-2 w-60 overflow-hidden rounded-xl border border-[var(--border)] bg-white shadow-lg">
                  {!isStaff && (
                    <Link
                      href="/edits"
                      onClick={() => setMenuOpen(false)}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <PencilIcon width={16} height={16} />
                      {t("nav.edits")}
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
        {links.map(({ href, label, Icon, exact }) => {
          const active = isActive(href, exact);
          return (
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
          );
        })}
      </nav>
    </header>
  );
}
