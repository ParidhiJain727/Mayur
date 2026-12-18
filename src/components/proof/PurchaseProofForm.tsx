"use client";

import { useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { savePurchaseProof } from "@/server/proofActions";
import SignaturePad, { type SignaturePadHandle } from "@/components/SignaturePad";
import CameraCapture from "@/components/CameraCapture";

/**
 * What an employee does when a customer buys: the customer signs and a live
 * photo is taken. Nothing else is recorded and nothing is shown back.
 */
export default function PurchaseProofForm() {
  const { t } = useI18n();
  const padRef = useRef<SignaturePadHandle>(null);
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [sigEmpty, setSigEmpty] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  function reset() {
    setName("");
    setNote("");
    setPhoto(null);
    setError(null);
    setSaved(false);
    padRef.current?.clear();
  }

  async function submit() {
    setError(null);
    if (!name.trim()) return setError(t("proof.errName"));
    if (!photo) return setError(t("proof.errPhoto"));
    if (!padRef.current || padRef.current.isEmpty()) return setError(t("proof.errSign"));

    setSubmitting(true);
    const res = await savePurchaseProof({
      customerName: name,
      signature: padRef.current.toDataURL(),
      photo,
      note,
    });
    setSubmitting(false);
    if (res.ok) setSaved(true);
    else setError(t("proof.errSave"));
  }

  if (saved) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="card space-y-4 p-6 text-center">
          <p className="text-base font-semibold text-emerald-700">{t("proof.saved")}</p>
          <button className="btn-primary" onClick={reset}>
            {t("proof.another")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("proof.title")}</h1>
        <p className="mt-1 text-sm text-gray-500">{t("proof.subtitle")}</p>
      </div>

      <div className="card space-y-5 p-5">
        <div>
          <label className="label">{t("proof.name")}</label>
          <input
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            autoComplete="off"
          />
        </div>

        <div>
          <p className="label">{t("proof.photo")}</p>
          <CameraCapture value={photo} onChange={setPhoto} facing="user" alt={t("proof.photo")} />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <p className="label mb-0">{t("proof.signature")}</p>
            <button
              type="button"
              className="text-xs font-semibold text-gray-500 hover:text-gray-800"
              onClick={() => padRef.current?.clear()}
            >
              {t("settle.clear")}
            </button>
          </div>
          <SignaturePad ref={padRef} onChange={(empty) => setSigEmpty(empty)} />
          <p className="mt-1.5 text-xs text-gray-400">{t("settle.signatureHint")}</p>
        </div>

        <div>
          <label className="label">{t("proof.note")}</label>
          <input
            className="field"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
          />
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
            {error}
          </div>
        )}

        <button
          className="btn-success w-full"
          onClick={submit}
          disabled={submitting || sigEmpty || !photo || !name.trim()}
        >
          {submitting ? t("proof.saving") : t("proof.save")}
        </button>
      </div>
    </div>
  );
}
