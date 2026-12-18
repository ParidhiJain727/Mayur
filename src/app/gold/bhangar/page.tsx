import { bhangarTally, getOldGoldPurchases } from "@/server/inventoryQueries";
import BhangarView from "@/components/gold/BhangarView";

export const dynamic = "force-dynamic";

export default async function BhangarTallyPage() {
  const purchases = await getOldGoldPurchases();
  return <BhangarView purchases={purchases} days={bhangarTally(purchases)} />;
}
