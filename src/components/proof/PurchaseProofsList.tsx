"use client";

import { useI18n } from "@/i18n/provider";
import { DateText } from "@/components/DateText";

interface ProofRow {
  id: string;
  customerName: string;
  signature: string;
  photo: string;
  note: string | null;
  createdBy: string;
  createdAt: string;
}

export default function PurchaseProofsList({ proofs }: { proofs: ProofRow[] }) {
  const { t, lang } = useI18n();
  const timeOf = (iso: string) =>
    new Date(iso).toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{t("proofs.title")}</h1>
        <p className="mt-1 text-sm text-gray-500">{t("proofs.subtitle")}</p>
      </div>

      {proofs.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-400">{t("proofs.empty")}</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {proofs.map((p) => (
            <div key={p.id} className="card p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold">{p.customerName}</p>
                  <p className="text-xs text-gray-500">
                    <DateText value={p.createdAt} /> · {timeOf(p.createdAt)} · {t("proofs.by")}{" "}
                    {p.createdBy}
                  </p>
                  {p.note && <p className="mt-1 text-sm text-gray-600">{p.note}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.photo}
                  alt={p.customerName}
                  className="h-36 w-full rounded-lg border border-[var(--border)] object-cover"
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.signature}
                  alt={t("proof.signature")}
                  className="h-36 w-full rounded-lg border border-[var(--border)] bg-white object-contain"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
