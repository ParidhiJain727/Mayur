"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useI18n } from "@/i18n/provider";
import { formatINR } from "@/lib/format";
import { settleUdhari } from "@/server/stockActions";
import SignaturePad, { type SignaturePadHandle } from "@/components/SignaturePad";
import { CheckCircle, LockIcon } from "@/components/Icons";

export default function UdhariSettleModal({
  udhariSaleId,
  identifier,
  customerName,
  pending,
  onClose,
}: {
  udhariSaleId: string;
  identifier: string;
  customerName: string;
  pending: number;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const padRef = useRef<SignaturePadHandle>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [sigEmpty, setSigEmpty] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmSettle() {
    setError(null);
    if (!padRef.current || padRef.current.isEmpty()) {
      setError(t("settle.needSignature"));
      return;
    }
    const signatureData = padRef.current.toDataURL();
    setSubmitting(true);
    const res = await settleUdhari({ udhariSaleId, signatureData });
    if (res.ok) {
      onClose();
      router.refresh();
    } else {
      setSubmitting(false);
      const known =
        res.error?.startsWith("settle.") || res.error?.startsWith("udhari.");
      setError(known ? t(res.error) : t("settle.needSignature"));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm"
        onClick={submitting ? undefined : onClose}
      />
      <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <LockIcon />
          </span>
          <div>
            <h2 className="text-lg font-bold">{t("udhari.settleTitle")}</h2>
            <p className="text-xs text-gray-500">
              {step === 1 ? t("settle.step1Title") : t("settle.step2Title")}
            </p>
          </div>
        </div>

        {step === 1 && (
          <>
            <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {t("udhari.settleBody", {
                id: identifier.toUpperCase(),
                name: customerName,
                amount: formatINR(pending),
              })}
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-ghost" onClick={onClose}>
                {t("common.cancel")}
              </button>
              <button className="btn-primary" onClick={() => setStep(2)}>
                {t("settle.continue")}
              </button>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <p className="mb-4 text-sm text-gray-600">{t("settle.step2Body")}</p>
            <div className="mb-1 flex items-center justify-between">
              <label className="label mb-0">{t("settle.signature")}</label>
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

            {error && (
              <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
                {error}
              </div>
            )}

            <div className="mt-6 flex justify-between gap-2">
              <button
                className="btn-ghost"
                onClick={() => setStep(1)}
                disabled={submitting}
              >
                {t("common.back")}
              </button>
              <button
                className="btn-success"
                onClick={confirmSettle}
                disabled={submitting || sigEmpty}
              >
                <CheckCircle width={16} height={16} />
                {submitting ? t("settle.settling") : t("settle.confirmButton")}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
