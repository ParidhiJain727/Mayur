"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import LangToggle from "@/components/LangToggle";
import { LockIcon, ChevronRight } from "@/components/Icons";

interface ActiveSessions {
  admin: string | null;
  stock: string | null;
  vyapari: string | null;
  gold: string | null;
}

function LoginForm() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(false);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sessions, setSessions] = useState<ActiveSessions | null>(null);

  // Show any areas already signed in on this browser, so a new tab can jump
  // straight in or add another manager alongside them.
  useEffect(() => {
    fetch("/api/auth/sessions")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setSessions(d))
      .catch(() => setSessions(null));
  }, []);

  const active = sessions
    ? ([
        { key: "admin", href: "/", label: t("login.areaAdmin"), name: sessions.admin },
        { key: "stock", href: "/stock", label: t("login.areaStock"), name: sessions.stock },
        {
          key: "vyapari",
          href: "/vyapari",
          label: t("login.areaVyapari"),
          name: sessions.vyapari,
        },
        { key: "gold", href: "/gold", label: t("login.areaGold"), name: sessions.gold },
      ].filter((a) => a.name) as { key: string; href: string; label: string; name: string }[])
    : [];

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(false);
    setLocked(false);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        // Each role lands on its own area; admins on the CRM dashboard.
        const dest =
          next !== "/"
            ? next
            : data.role === "stock"
              ? "/stock"
              : data.role === "vyapari"
                ? "/vyapari"
                : data.role === "gold"
                  ? "/gold"
                  : "/";
        router.replace(dest);
        router.refresh();
      } else {
        if (res.status === 429) setLocked(true);
        setError(true);
        setLoading(false);
      }
    } catch {
      setError(true);
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-3 flex justify-end">
          <LangToggle />
        </div>
        <Image
          src="/logo-full.webp"
          alt={t("app.name")}
          width={1536}
          height={1024}
          className="mb-6 h-auto w-full rounded-2xl shadow-sm"
          priority
        />

        {active.length > 0 && (
          <div className="card mb-4 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
              {t("login.alreadySignedIn")}
            </p>
            <div className="space-y-1.5">
              {active.map((a) => (
                <Link
                  key={a.key}
                  href={a.href}
                  className="group flex items-center justify-between rounded-lg border border-[var(--border)] px-3 py-2 hover:bg-gray-50"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{a.label}</span>
                    <span className="block truncate text-xs text-gray-500">{a.name}</span>
                  </span>
                  <ChevronRight
                    width={16}
                    height={16}
                    className="text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-gray-500"
                  />
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="card p-7">
          <div className="mb-6">
            <h1 className="text-xl font-bold">{t("login.title")}</h1>
            <p className="mt-1 text-sm text-gray-500">
              {active.length > 0 ? t("login.subtitleAnother") : t("login.subtitle")}
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="username">
                {t("login.username")}
              </label>
              <input
                id="username"
                className="field"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                {t("login.password")}
              </label>
              <input
                id="password"
                type="password"
                className="field"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
                {locked ? t("login.locked") : t("login.error")}
              </div>
            )}

            <button type="submit" className="btn-primary w-full" disabled={loading}>
              <LockIcon width={16} height={16} />
              {loading ? t("login.signingIn") : t("login.button")}
            </button>
          </form>
        </div>

        <p className="mt-4 text-center text-xs text-gray-400">
          © {new Date().getFullYear()} {t("app.name")}
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
