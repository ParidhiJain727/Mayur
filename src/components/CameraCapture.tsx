"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/provider";

/** Longest side of the saved photo, in px. Keeps the JPEG small (~50–100 KB). */
const MAX_SIDE = 720;
const JPEG_QUALITY = 0.8;

/** Draw a video frame / image onto a canvas, downscaled, and return a JPEG data URL. */
function toJpeg(source: CanvasImageSource, w: number, h: number, mirror: boolean): string {
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  if (mirror) {
    // Front camera preview is mirrored; save the photo the same way the customer saw it.
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

/**
 * Live camera capture. Opens the device camera (front-facing by default) with
 * a preview and a "Take photo" button, and hands back a JPEG data URL.
 *
 * Browsers only allow live camera access on https:// or http://localhost. When
 * that isn't available (e.g. the app opened over plain http on a LAN IP), it
 * falls back to a file input with `capture`, which on phones/tablets still
 * opens the camera directly.
 *
 * `facing` picks the starting camera ("environment" = back camera, e.g. for a
 * document). `allowUpload` adds an "upload a photo" option for an existing
 * picture; the settlement flow leaves it off so the photo is always live.
 */
export default function CameraCapture({
  value,
  onChange,
  facing: initialFacing = "user",
  allowUpload = false,
  alt,
}: {
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  facing?: "user" | "environment";
  allowUpload?: boolean;
  alt?: string;
}) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [live, setLive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [facing, setFacing] = useState<"user" | "environment">(initialFacing);

  // Checked after mount: the server can't know, and deciding it during render
  // made server and browser HTML differ (a hydration error) on pages that
  // render this directly, like Money Out and Old Gold.
  const [liveSupported, setLiveSupported] = useState(false);
  useEffect(() => {
    setLiveSupported(!!navigator.mediaDevices?.getUserMedia && window.isSecureContext);
  }, []);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setLive(false);
  }, []);

  // Always release the camera when the component goes away.
  useEffect(() => stop, [stop]);

  async function start(mode: "user" | "environment" = facing) {
    setError(null);
    setStarting(true);
    stop();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setFacing(mode);
      setLive(true);
      // The <video> mounts once `live` is true; attach on the next frame.
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      setError(
        name === "NotAllowedError" || name === "SecurityError"
          ? t("camera.denied")
          : name === "NotFoundError" || name === "OverconstrainedError"
            ? t("camera.notFound")
            : t("camera.failed")
      );
    } finally {
      setStarting(false);
    }
  }

  function capture() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    onChange(toJpeg(v, v.videoWidth, v.videoHeight, facing === "user"));
    stop();
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      onChange(toJpeg(img, img.naturalWidth, img.naturalHeight, false));
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      setError(t("camera.failed"));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  const frame =
    "relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-gray-900";

  // Captured: show the photo with a retake option.
  if (value) {
    return (
      <div className="space-y-2">
        <div className={frame}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt={alt ?? t("camera.photoAlt")} className="h-full w-full object-cover" />
        </div>
        <button
          type="button"
          className="btn-ghost w-full"
          onClick={() => {
            onChange(null);
            if (liveSupported) start();
          }}
        >
          {t("camera.retake")}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className={frame}>
        {live ? (
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover ${facing === "user" ? "-scale-x-100" : ""}`}
          />
        ) : (
          <div className="px-6 text-center text-sm text-gray-300">
            {liveSupported ? t("camera.idle") : t("camera.fallbackHint")}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
          {error}
          {liveSupported && (
            <label className="mt-1 block cursor-pointer font-semibold text-violet-700 hover:underline">
              {t("camera.useDeviceCamera")}
              <input
                type="file"
                accept="image/*"
                capture={initialFacing}
                className="hidden"
                onChange={onFile}
              />
            </label>
          )}
        </div>
      )}

      {liveSupported ? (
        live ? (
          <div className="flex gap-2">
            <button type="button" className="btn-primary flex-1" onClick={capture}>
              {t("camera.take")}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => start(facing === "user" ? "environment" : "user")}
              title={t("camera.switch")}
            >
              {t("camera.switch")}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn-dark w-full"
            onClick={() => start()}
            disabled={starting}
          >
            {starting ? t("camera.starting") : t("camera.open")}
          </button>
        )
      ) : (
        <label className="btn-dark w-full cursor-pointer justify-center">
          {t("camera.open")}
          <input
            type="file"
            accept="image/*"
            capture={initialFacing}
            className="hidden"
            onChange={onFile}
          />
        </label>
      )}

      {allowUpload && (
        <label className="block cursor-pointer text-center text-xs font-semibold text-blue-600 hover:underline">
          {t("camera.upload")}
          <input type="file" accept="image/*" className="hidden" onChange={onFile} />
        </label>
      )}
    </div>
  );
}
