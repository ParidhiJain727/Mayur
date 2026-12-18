"use client";

import type { RefObject } from "react";
import { useI18n } from "@/i18n/provider";
import CameraCapture from "@/components/CameraCapture";
import SignaturePad, { type SignaturePadHandle } from "@/components/SignaturePad";

/**
 * A person's ID-proof photo, their photo and their signature — used for old
 * gold bought from a seller and for a loan's customer at Money Out. Each photo
 * can be taken live or uploaded; the signature uses the settlement pad.
 */
export default function ProofCaptureFields({
  idProof,
  onIdProof,
  photo,
  onPhoto,
  padRef,
  onSignatureChange,
  labels,
}: {
  idProof: string | null;
  onIdProof: (v: string | null) => void;
  photo: string | null;
  onPhoto: (v: string | null) => void;
  padRef: RefObject<SignaturePadHandle | null>;
  onSignatureChange?: (empty: boolean) => void;
  labels: { idProof: string; photo: string; signature: string; signatureHint: string };
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <p className="label">{labels.idProof}</p>
          <CameraCapture
            value={idProof}
            onChange={onIdProof}
            facing="environment"
            allowUpload
            alt={labels.idProof}
          />
        </div>
        <div>
          <p className="label">{labels.photo}</p>
          <CameraCapture value={photo} onChange={onPhoto} facing="user" allowUpload alt={labels.photo} />
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <p className="label mb-0">{labels.signature}</p>
          <button
            type="button"
            className="text-xs font-semibold text-gray-500 hover:text-gray-800"
            onClick={() => padRef.current?.clear()}
          >
            {t("settle.clear")}
          </button>
        </div>
        <SignaturePad ref={padRef} onChange={onSignatureChange} height={160} />
        <p className="mt-1.5 text-xs text-gray-400">{labels.signatureHint}</p>
      </div>
    </div>
  );
}
