import type { SessionPayload } from "@/lib/auth";

/**
 * True for a shop-employee login (as opposed to the owner). Employees are
 * read-only: they can show a customer's hisaab and capture a purchase proof
 * (signature + photo). Everything else is owner-only.
 */
export function isStaff(session: Pick<SessionPayload, "role"> | null | undefined): boolean {
  return session?.role === "staff";
}
