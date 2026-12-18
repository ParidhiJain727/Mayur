import { getGoldInventorySummary } from "@/server/inventoryQueries";
import GoldDashboardView from "@/components/gold/GoldDashboardView";

export const dynamic = "force-dynamic";

export default async function GoldInventoryPage() {
  const summary = await getGoldInventorySummary();
  return <GoldDashboardView summary={summary} />;
}
