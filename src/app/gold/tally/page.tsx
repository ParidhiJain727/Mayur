import { getGoldTallySummary } from "@/server/inventoryQueries";
import TallyDashboardView from "@/components/gold/TallyDashboardView";

export const dynamic = "force-dynamic";

export default async function GoldTallyIndexPage() {
  const tally = await getGoldTallySummary();
  return <TallyDashboardView tally={tally} />;
}
