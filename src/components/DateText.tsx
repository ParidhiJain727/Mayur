import { formatDateIN } from "@/lib/format";

/**
 * Renders an Indian-formatted date a touch bolder and larger than the
 * surrounding text. Uses em-based sizing so it stays proportional in every
 * context (text-xs labels, text-lg headings, etc.).
 */
export function DateText({
  value,
  className = "",
}: {
  value: Date | string | null | undefined;
  className?: string;
}) {
  return (
    <span className={`font-semibold text-[1.08em] ${className}`}>
      {formatDateIN(value)}
    </span>
  );
}
