"use client";

import { useEffect, useRef, useState } from "react";

interface Pos {
  x: number;
  y: number;
  below: boolean;
}

/**
 * Small dark hover tooltip listing the pieces of a set and their HUIDs
 * ("Bangle 1: AB12CD"). Rendered `position: fixed` so the table's horizontal
 * scroll container can't clip it. Clicks pass through to the cell, which opens
 * its in-place editor (listing every HUID).
 */
export default function HuidTooltip({
  lines,
  children,
}: {
  lines: { label: string; huid: string; note?: string }[];
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);

  function show() {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = r.top < 140; // not enough room above → open downwards
    const half = 110;
    const x = Math.min(
      Math.max(r.left + r.width / 2, half + 8),
      window.innerWidth - half - 8
    );
    setPos({ x, y: below ? r.bottom + 8 : r.top - 8, below });
  }

  const hide = () => setPos(null);

  // Any scroll moves the anchor away from the fixed tooltip — just close it.
  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [pos]);

  return (
    <span
      ref={ref}
      tabIndex={0}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      className="cursor-help underline decoration-gray-300 decoration-dotted underline-offset-4 outline-none"
    >
      {children}
      {pos && (
        <span
          role="tooltip"
          style={{
            position: "fixed",
            left: pos.x,
            top: pos.y,
            transform: pos.below ? "translateX(-50%)" : "translate(-50%, -100%)",
          }}
          className="pointer-events-none z-[60] block min-w-[140px] whitespace-nowrap rounded-lg bg-gray-900 px-3 py-2 text-left text-xs font-normal text-white no-underline shadow-xl"
        >
          {lines.map((l, i) => (
            <span key={i} className="block leading-5">
              <span className="text-gray-400">{l.label}:</span>{" "}
              <span className="font-mono font-semibold tracking-wide">{l.huid || "—"}</span>
              {l.note && <span className="text-gray-400"> · {l.note}</span>}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

export interface TipLine {
  label: string;
  huid?: string; // value shown after the label; omit for a heading-only line
  note?: string;
  heading?: boolean; // a bold title line (no value)
  rule?: boolean; // a thin divider above this line
}

/**
 * Hover details for whole table rows (the tally tables): the same dark
 * tooltip, following the pointer. Spread `bind(lines)` on a <tr>; render `tip`
 * once anywhere. A tap shows it on touch screens; scrolling hides it.
 * `large`: bigger, higher-contrast text (logs that are read, not glanced at).
 */
export function useRowHover({ large = false }: { large?: boolean } = {}) {
  const [tip, setTip] = useState<{ lines: TipLine[]; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [tip]);

  const bind = (lines: TipLine[]) => ({
    onMouseMove: (e: React.MouseEvent) => setTip({ lines, x: e.clientX, y: e.clientY }),
    onMouseLeave: () => setTip(null),
    onClick: (e: React.MouseEvent) => setTip({ lines, x: e.clientX, y: e.clientY }),
  });

  let el: React.ReactNode = null;
  if (tip && tip.lines.length > 0 && typeof window !== "undefined") {
    const width = large ? 480 : 340;
    const nearBottom = tip.y > window.innerHeight - (large ? 320 : 220);
    el = (
      <span
        role="tooltip"
        style={{
          position: "fixed",
          left: Math.max(8, Math.min(tip.x + 14, window.innerWidth - width)),
          top: nearBottom ? tip.y - 12 : tip.y + 18,
          transform: nearBottom ? "translateY(-100%)" : undefined,
        }}
        className={`pointer-events-none z-[60] block rounded-lg bg-gray-900 text-left font-normal text-white shadow-xl ${
          large ? "max-w-[470px] px-4 py-3 text-sm ring-1 ring-white/10" : "max-w-[330px] px-3 py-2 text-xs"
        }`}
      >
        {tip.lines.map((l, i) => (
          <span
            key={i}
            className={`block ${large ? "leading-7" : "leading-5"} ${
              l.heading ? `mb-1 font-semibold text-white ${large ? "text-base" : ""}` : ""
            } ${l.rule ? "mt-1.5 border-t border-white/15 pt-1.5" : ""}`}
          >
            {l.heading ? (
              l.label
            ) : l.huid === undefined ? (
              <span className={large ? "text-gray-200" : "text-gray-300"}>{l.label}</span>
            ) : (
              <>
                <span className={large ? "text-gray-200" : "text-gray-400"}>{l.label}:</span>{" "}
                <span className={`font-mono font-semibold tracking-wide ${large ? "text-[15px] text-amber-300" : ""}`}>
                  {l.huid || "—"}
                </span>
                {l.note && <span className={large ? "text-gray-300" : "text-gray-400"}> · {l.note}</span>}
              </>
            )}
          </span>
        ))}
      </span>
    );
  }
  return { bind, tip: el, hide: () => setTip(null) };
}
