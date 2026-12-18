"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { GOLD_TYPES } from "@/lib/jewellery";
import { formatWeight } from "@/lib/format";
import { stockUpGold, stockUpSilver } from "@/server/stockActions";
import { CoinsIcon, ScaleIcon, PlusIcon, CheckCircle } from "@/components/Icons";

const BOX_NUMBERS = Array.from({ length: 100 }, (_, i) => i + 1);

export default function StockUpView({
  boxWeights,
}: {
  boxWeights: Record<number, number>;
}) {
  const { t, lang } = useI18n();
  const router = useRouter();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-sm">
          <PlusIcon />
        </div>
        <div>
          <h1 className="text-2xl font-bold">{t("stock.upTitle")}</h1>
          <p className="text-sm text-gray-500">{t("stock.upSubtitle")}</p>
        </div>
      </div>

      <GoldForm t={t} lang={lang} onSaved={() => router.refresh()} />
      <SilverForm t={t} boxWeights={boxWeights} onSaved={() => router.refresh()} />
    </div>
  );
}

type T = (k: string, v?: Record<string, string | number>) => string;

function Feedback({ ok, message }: { ok: boolean; message: string }) {
  if (ok) {
    return (
      <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
        <CheckCircle width={16} height={16} />
        {message}
      </div>
    );
  }
  return (
    <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
      {message}
    </div>
  );
}

function GoldForm({
  t,
  lang,
  onSaved,
}: {
  t: T;
  lang: "en" | "hi";
  onSaved: () => void;
}) {
  const [type, setType] = useState("");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const qty = Math.trunc(Number(quantity));
    if (!type) return setFeedback({ ok: false, message: t("stock.errType") });
    if (!Number.isFinite(qty) || qty <= 0) {
      return setFeedback({ ok: false, message: t("stock.errQty") });
    }

    setSaving(true);
    const res = await stockUpGold({ type, quantity: qty, note: note.trim() || undefined });
    setSaving(false);

    if (res.ok) {
      setFeedback({ ok: true, message: t("stock.goldSuccess") });
      setType("");
      setQuantity("");
      setNote("");
      onSaved();
    } else {
      setFeedback({
        ok: false,
        message: res.error.startsWith("stock.") ? t(res.error) : t("stock.errGeneric"),
      });
    }
  }

  return (
    <form onSubmit={onSubmit} className="card p-5">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
          <CoinsIcon width={18} height={18} />
        </span>
        <div>
          <h2 className="text-base font-bold">{t("stock.goldFormTitle")}</h2>
          <p className="text-xs text-gray-500">{t("stock.goldFormHint")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label">{t("stock.fieldType")}</label>
          <select
            className="field"
            value={type}
            onChange={(e) => setType(e.target.value)}
            required
          >
            <option value="">{t("stock.selectType")}</option>
            {GOLD_TYPES.map((tp) => (
              <option key={tp.key} value={tp.key}>
                {tp[lang]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">{t("stock.fieldQty")}</label>
          <input
            className="field text-lg font-semibold"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            inputMode="numeric"
            placeholder="0"
            required
          />
        </div>
      </div>

      <div className="mt-4">
        <label className="label">
          {t("common.note")}{" "}
          <span className="font-normal text-gray-400">({t("common.optional")})</span>
        </label>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      {feedback && (
        <div className="mt-4">
          <Feedback ok={feedback.ok} message={feedback.message} />
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <button type="submit" className="btn-primary" disabled={saving}>
          <PlusIcon width={16} height={16} />
          {saving ? t("stock.saving") : t("stock.addGold")}
        </button>
      </div>
    </form>
  );
}

function SilverForm({
  t,
  boxWeights,
  onSaved,
}: {
  t: T;
  boxWeights: Record<number, number>;
  onSaved: () => void;
}) {
  const [box, setBox] = useState("");
  const [weight, setWeight] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const currentBoxWeight = box ? boxWeights[Number(box)] ?? 0 : null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const boxNum = Math.trunc(Number(box));
    const w = Number(weight);
    if (!Number.isFinite(boxNum) || boxNum < 1 || boxNum > 100) {
      return setFeedback({ ok: false, message: t("stock.errBox") });
    }
    if (!Number.isFinite(w) || w <= 0) {
      return setFeedback({ ok: false, message: t("stock.errWeight") });
    }

    setSaving(true);
    const res = await stockUpSilver({
      boxNumber: boxNum,
      weight: w,
      note: note.trim() || undefined,
    });
    setSaving(false);

    if (res.ok) {
      setFeedback({ ok: true, message: t("stock.silverSuccess", { box: boxNum }) });
      setBox("");
      setWeight("");
      setNote("");
      onSaved();
    } else {
      setFeedback({
        ok: false,
        message: res.error.startsWith("stock.") ? t(res.error) : t("stock.errGeneric"),
      });
    }
  }

  return (
    <form onSubmit={onSubmit} className="card p-5">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
          <ScaleIcon width={18} height={18} />
        </span>
        <div>
          <h2 className="text-base font-bold">{t("stock.silverFormTitle")}</h2>
          <p className="text-xs text-gray-500">{t("stock.silverFormHint")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="label">{t("stock.fieldWeight")}</label>
          <input
            className="field text-lg font-semibold"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            inputMode="decimal"
            placeholder="0.000"
            required
          />
        </div>
        <div>
          <label className="label">{t("stock.fieldBox")}</label>
          <select
            className="field"
            value={box}
            onChange={(e) => setBox(e.target.value)}
            required
          >
            <option value="">{t("stock.selectBox")}</option>
            {BOX_NUMBERS.map((n) => (
              <option key={n} value={n}>
                {t("stock.box")} {n}
              </option>
            ))}
          </select>
          {currentBoxWeight !== null && (
            <p className="mt-1 text-xs text-gray-400">
              {t("common.total")}: {formatWeight(currentBoxWeight)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4">
        <label className="label">
          {t("common.note")}{" "}
          <span className="font-normal text-gray-400">({t("common.optional")})</span>
        </label>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      {feedback && (
        <div className="mt-4">
          <Feedback ok={feedback.ok} message={feedback.message} />
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <button type="submit" className="btn-primary" disabled={saving}>
          <PlusIcon width={16} height={16} />
          {saving ? t("stock.saving") : t("stock.addSilver")}
        </button>
      </div>
    </form>
  );
}
