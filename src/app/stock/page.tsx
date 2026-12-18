import { getStockSnapshot } from "@/server/stockQueries";
import StockDashboardView from "@/components/stock/StockDashboardView";

// Always reflect the latest stock — this page aggregates the live ledgers.
export const dynamic = "force-dynamic";

export default async function StockDashboardPage() {
  const snapshot = await getStockSnapshot();
  return <StockDashboardView snapshot={snapshot} />;
}
