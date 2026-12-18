"use client";

import { useI18n } from "@/i18n/provider";
import { LANGS } from "@/i18n/dictionaries";

export default function LangToggle() {
  const { lang, setLang } = useI18n();
  return (
    <div className="inline-flex rounded-lg border border-[var(--border)] bg-gray-50 p-0.5 text-xs font-semibold">
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLang(l.code)}
          className={`rounded-md px-2.5 py-1 transition ${
            lang === l.code
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500 hover:text-gray-700"
          }`}
          aria-pressed={lang === l.code}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}
