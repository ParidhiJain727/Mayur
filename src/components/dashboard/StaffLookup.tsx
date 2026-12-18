"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/provider";

interface Found {
  id: string;
  name: string;
  phone: string | null;
}

/**
 * Employee home: find a customer by name and open their read-only hisaab.
 * Shows only name and phone in the results. There is no customer list to browse.
 */
export default function StaffLookup() {
  const { t } = useI18n();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setSearched(false);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/customers/search?q=${encodeURIComponent(term)}`);
        const data = await res.json();
        setResults(data.results ?? []);
      } catch {
        setResults([]);
      }
      setSearched(true);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t("staff.homeTitle")}</h1>
        <p className="mt-1 text-sm text-gray-500">{t("staff.lookupHint")}</p>
      </div>
      <div className="card p-5">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("staff.lookupPlaceholder")}
          className="field"
          autoComplete="off"
          autoFocus
        />
        {searched && results.length === 0 && (
          <p className="mt-3 text-sm text-gray-400">{t("staff.noMatch")}</p>
        )}
        <ul className="mt-3 divide-y divide-[var(--border)]">
          {results.map((c) => (
            <li key={c.id}>
              <Link
                href={`/hisaab/${c.id}`}
                className="flex items-center justify-between py-3 hover:opacity-80"
              >
                <span className="text-sm font-semibold">{c.name}</span>
                <span className="text-xs text-gray-400">{c.phone ?? ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
