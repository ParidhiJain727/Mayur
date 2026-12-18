import {
  getMortgageSummary,
  listCustomers,
  listUdhariCustomers,
  type CustomerKind,
  type SummaryRange,
} from "@/server/queries";
import CustomersView, { type SummaryFilter } from "@/components/customers/CustomersView";

export const dynamic = "force-dynamic";

/** `m=yyyy-mm` → that month, `d=yyyy-mm-dd` → that day (local time). */
function parsePeriod(m?: string, d?: string): { range?: SummaryRange; filter: SummaryFilter } {
  const day = d?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (day) {
    const [y, mo, da] = day.slice(1).map(Number);
    if (mo >= 1 && mo <= 12 && da >= 1 && da <= 31) {
      return { range: { from: new Date(y, mo - 1, da), to: new Date(y, mo - 1, da + 1) }, filter: { mode: "day", value: d! } };
    }
  }
  const month = m?.match(/^(\d{4})-(\d{2})$/);
  if (month) {
    const [y, mo] = month.slice(1).map(Number);
    if (mo >= 1 && mo <= 12) {
      return { range: { from: new Date(y, mo - 1, 1), to: new Date(y, mo, 1) }, filter: { mode: "month", value: m! } };
    }
  }
  return { filter: { mode: "all", value: "" } };
}

export default async function CustomersPage({
  searchParams,
}: {
  // `q` filters the mortgage column, `uq` the udhari column — the two lists have
  // their own search boxes and never share a query. `m` / `d` pick the month or
  // day the mortgage summary covers.
  // `k` = customers | vyaparis narrows the mortgage list and summary.
  searchParams: Promise<{ q?: string; uq?: string; m?: string; d?: string; k?: string }>;
}) {
  const { q, uq, m, d, k } = await searchParams;
  const { range, filter } = parsePeriod(m, d);
  const kind: CustomerKind = k === "customers" || k === "vyaparis" ? k : "all";
  const [customers, udhariCustomers, summary] = await Promise.all([
    listCustomers(q, kind),
    listUdhariCustomers(uq),
    getMortgageSummary(range, kind),
  ]);
  return (
    <CustomersView
      customers={customers}
      udhariCustomers={udhariCustomers}
      summary={summary}
      summaryFilter={filter}
      kind={kind}
      initialQuery={q ?? ""}
      initialUdhariQuery={uq ?? ""}
    />
  );
}
