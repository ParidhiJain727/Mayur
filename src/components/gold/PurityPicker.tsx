"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/provider";
import { PURITY_PRESETS } from "@/lib/jewellery";

/**
 * Purity (%) field: the presets 75 / 84 / 91.6 / 99.5, or "Other" to type a
 * value — the same choices as Money Out. `value` is the purity as a string
 * ("" when not given).
 */
export default function PurityPicker({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const { t } = useI18n();
  const [custom, setCustom] = useState(value !== "" && !PURITY_PRESETS.includes(value));

  if (custom) {
    return (
      <div className="relative">
        <input
          id={id}
          className="field pr-8"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("mo.purityCustom")}
          aria-label={t("mo.purity")}
          autoFocus
        />
        <button
          type="button"
          className="absolute inset-y-0 right-2 flex items-center text-gray-400 hover:text-gray-700"
          onClick={() => {
            setCustom(false);
            onChange("");
          }}
          aria-label={t("mo.purityBack")}
          title={t("mo.purityBack")}
        >
          ×
        </button>
      </div>
    );
  }

  return (
    <select
      id={id}
      className="field"
      value={PURITY_PRESETS.includes(value) ? value : ""}
      onChange={(e) => {
        if (e.target.value === "other") {
          setCustom(true);
          onChange("");
        } else onChange(e.target.value);
      }}
      aria-label={t("mo.purity")}
    >
      <option value="">{t("mo.purity")}</option>
      {PURITY_PRESETS.map((p) => (
        <option key={p} value={p}>
          {p}%
        </option>
      ))}
      <option value="other">{t("mo.purityOther")}</option>
    </select>
  );
}
