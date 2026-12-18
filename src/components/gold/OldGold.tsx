"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";
import { formatDateIN } from "@/lib/format";
import ProofCaptureFields from "@/components/ProofCaptureFields";
import type { SignaturePadHandle } from "@/components/SignaturePad";
import { getOldGoldProof, type OldGoldInput } from "@/server/inventoryActions";

/**
 * "Old gold": gold bought back from a person. Turning the switch on in an add
 * dialog adds three required fields — a photo of the seller's ID proof, a
 * photo of the seller, and the seller's signature (same pad as settlement).
 */

/** Form state for the three old-gold fields. */
export function useOldGoldForm(initiallyOn = false) {
  const [on, setOn] = useState(initiallyOn);
  const [idProof, setIdProof] = useState<string | null>(null);
  const [sellerPhoto, setSellerPhoto] = useState<string | null>(null);
  const [sigEmpty, setSigEmpty] = useState(true);
  const padRef = useRef<SignaturePadHandle>(null);

  /** null when the switch is off; an error key when something is missing. */
  function collect(): OldGoldInput | null | { error: string } {
    if (!on) return null;
    if (!idProof) return { error: "inv.errOldGoldIdProof" };
    if (!sellerPhoto) return { error: "inv.errOldGoldPhoto" };
    if (!padRef.current || padRef.current.isEmpty()) return { error: "inv.errOldGoldSignature" };
    return { idProofPhoto: idProof, sellerPhoto, signature: padRef.current.toDataURL() };
  }

  return { on, setOn, idProof, setIdProof, sellerPhoto, setSellerPhoto, sigEmpty, setSigEmpty, padRef, collect };
}

export type OldGoldForm = ReturnType<typeof useOldGoldForm>;

export function OldGoldSwitch({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  const { t } = useI18n();
  return (
    <label
      className={`flex shrink-0 select-none items-center gap-2 ${
        disabled ? "cursor-default opacity-80" : "cursor-pointer"
      }`}
      title={t("inv.oldGoldHint")}
    >
      <span className="text-sm font-semibold text-gray-700">{t("inv.oldGold")}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={t("inv.oldGold")}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
          checked ? "bg-amber-500" : "bg-gray-300"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </label>
  );
}

/** The three capture fields, shown while the switch is on. */
export function OldGoldFields({ form }: { form: OldGoldForm }) {
  const { t } = useI18n();
  return (
    <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
      <p className="text-xs text-amber-800">{t("inv.oldGoldHint")}</p>
      <ProofCaptureFields
        idProof={form.idProof}
        onIdProof={form.setIdProof}
        photo={form.sellerPhoto}
        onPhoto={form.setSellerPhoto}
        padRef={form.padRef}
        onSignatureChange={form.setSigEmpty}
        labels={{
          idProof: t("inv.sellerIdProof"),
          photo: t("inv.sellerPhoto"),
          signature: t("inv.sellerSignature"),
          signatureHint: t("inv.sellerSignatureHint"),
        }}
      />
    </div>
  );
}

/** Saved proofs of an old-gold row, loaded on demand. */
export function OldGoldProofView({
  target,
}: {
  target: { itemId: string };
}) {
  const { t } = useI18n();
  const [proof, setProof] = useState<(OldGoldInput & { createdAt: string }) | null>(null);
  const [failed, setFailed] = useState(false);
  const key = target.itemId;

  useEffect(() => {
    let alive = true;
    getOldGoldProof(target).then((res) => {
      if (!alive) return;
      if (res.ok) setProof(res.proof);
      else setFailed(true);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const img = (src: string, alt: string, contain = false) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={`w-full rounded-lg border border-[var(--border)] bg-white ${
        contain ? "h-28 object-contain" : "aspect-[4/3] object-cover"
      }`}
    />
  );

  return (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
      <p className="text-xs font-medium text-amber-800">
        {t("inv.oldGoldOnFile")}
        {proof && ` · ${formatDateIN(proof.createdAt)}`}
      </p>
      {failed ? (
        <p className="text-sm text-red-600">{t("inv.errGeneric")}</p>
      ) : !proof ? (
        <p className="text-sm text-gray-400">{t("common.loading")}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <figure>
              <figcaption className="mb-1 text-xs font-semibold text-gray-600">
                {t("inv.sellerIdProof")}
              </figcaption>
              {img(proof.idProofPhoto, t("inv.sellerIdProof"))}
            </figure>
            <figure>
              <figcaption className="mb-1 text-xs font-semibold text-gray-600">
                {t("inv.sellerPhoto")}
              </figcaption>
              {img(proof.sellerPhoto, t("inv.sellerPhoto"))}
            </figure>
          </div>
          <figure>
            <figcaption className="mb-1 text-xs font-semibold text-gray-600">
              {t("inv.sellerSignature")}
            </figcaption>
            {img(proof.signature, t("inv.sellerSignature"), true)}
          </figure>
        </>
      )}
    </div>
  );
}

/** Small table badge marking an old-gold row. */
export function OldGoldBadge({ onClick }: { onClick?: () => void }) {
  const { t } = useI18n();
  const cls = "chip bg-amber-100 text-[10px] uppercase tracking-wide text-amber-800";
  return onClick ? (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`${cls} hover:bg-amber-200`}
      title={t("inv.viewOldGold")}
    >
      {t("inv.oldGold")}
    </button>
  ) : (
    <span className={cls}>{t("inv.oldGold")}</span>
  );
}

/**
 * Two small thumbnails (seller's ID proof and photo) shown next to the party
 * name; tapping one opens it full size. Images come from the proof image
 * route, lazily, so the table never inlines them.
 */
export function ProofThumbs({ proofId }: { proofId: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<"id" | "seller" | null>(null);
  const shots = [
    { kind: "id" as const, label: t("inv.sellerIdProof") },
    { kind: "seller" as const, label: t("inv.sellerPhoto") },
  ];
  const src = (kind: string) => `/api/gold/proof/${proofId}/${kind}`;

  return (
    <>
      <span className="inline-flex shrink-0 items-center gap-1.5 align-middle">
        {shots.map((s) => (
          <button
            key={s.kind}
            type="button"
            onClick={(e) => {
              e.stopPropagation(); // don't start editing the party-name cell
              setOpen(s.kind);
            }}
            title={s.label}
            aria-label={s.label}
            className="h-9 w-9 overflow-hidden rounded-md border border-[var(--border)] bg-gray-100 transition hover:ring-2 hover:ring-amber-300"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src(s.kind)}
              alt={s.label}
              loading="lazy"
              className="h-full w-full object-cover"
              onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")}
            />
          </button>
        ))}
      </span>
      {open && (
        <ProofLightbox
          shots={shots.map((s) => ({ label: s.label, src: src(s.kind), kind: s.kind }))}
          current={open}
          onChange={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function ProofLightbox<K extends string>({
  shots,
  current,
  onChange,
  onClose,
}: {
  shots: { kind: K; label: string; src: string }[];
  current: K;
  onChange: (k: K) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const shot = shots.find((s) => s.kind === current) ?? shots[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={shot.label}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-gray-950/85 p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <p className="text-sm font-semibold text-white">{shot.label}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={shot.src}
        alt={shot.label}
        className="max-h-[78vh] max-w-[92vw] rounded-xl bg-white object-contain shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      />
      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
        {shots.map((s) => (
          <button
            key={s.kind}
            type="button"
            onClick={() => onChange(s.kind)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              s.kind === current ? "bg-white text-gray-900" : "bg-white/15 text-white hover:bg-white/25"
            }`}
          >
            {s.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
        >
          {t("common.close")}
        </button>
      </div>
    </div>
  );
}
